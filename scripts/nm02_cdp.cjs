// Dedicated loopback instance, using a synthetic run and local-only exports.
const { chromium } = require("../apps/web/node_modules/@playwright/test");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const root = "reports/NM-02/performance/";
const host = process.env.PLAYWRIGHT_TEST_BASE_URL;
assert.equal(host, "http://127.0.0.1:3102");
async function run() {
  const browser = await chromium.launch({
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1360, height: 850 },
    });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Performance.enable");
    await cdp.send("Network.enable");
    const result = {
      browser: browser.version(),
      errors: [],
      requests: [],
      wsErrors: [],
      warnings: [],
      samples: [],
    };
    page.on("pageerror", (e) => result.errors.push(e.message.slice(0, 180)));
    page.on("console", (m) => {
      if (m.type() === "error") result.errors.push(m.text().slice(0, 140));
      if (m.type() === "warning" && result.warnings.length < 5)
        result.warnings.push(m.text().slice(0, 130));
    });
    page.on("response", (r) => {
      if (r.status() >= 400)
        result.requests.push([new URL(r.url()).pathname, r.status()]);
    });
    cdp.on("Network.webSocketFrameError", (e) =>
      result.wsErrors.push(e.errorMessage),
    );
    await page.addInitScript(() => {
      window.probe = { raf: 0, draw: 0, blocks: 0, worstMs: 0, layout: 0 };
      let prior = -1;
      const count = () => {
        window.probe.raf++;
        requestAnimationFrame(count);
      };
      count();
      const target = WebGL2RenderingContext.prototype,
        draw = target.drawElements;
      target.drawElements = function (...args) {
        if (prior !== window.probe.raf) {
          window.probe.draw++;
          prior = window.probe.raf;
        }
        return draw.apply(this, args);
      };
      new PerformanceObserver((l) =>
        l.getEntries().forEach((e) => {
          window.probe.blocks++;
          window.probe.worstMs = Math.max(window.probe.worstMs, e.duration);
        }),
      ).observe({ type: "longtask", buffered: true });
      new PerformanceObserver((l) =>
        l.getEntries().forEach((e) => {
          if (!e.hadRecentInput) window.probe.layout += e.value;
        }),
      ).observe({ type: "layout-shift", buffered: true });
    });
    async function sample(stage) {
      const m = Object.fromEntries(
        (await cdp.send("Performance.getMetrics")).metrics.map((i) => [
          i.name,
          i.value,
        ]),
      );
      const {
        JSHeapUsedSize,
        Documents,
        Nodes,
        TaskDuration,
        LayoutCount,
        RecalcStyleCount,
      } = m;
      const snapshot = await page.evaluate(() => ({
        ...window.probe,
        now: performance.now(),
        width: innerWidth,
        overflow:
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
        canvas: document.querySelectorAll(".viewport canvas").length,
        media: document.querySelectorAll("video,audio").length,
      }));
      result.samples.push({
        stage,
        JSHeapUsedSize,
        Documents,
        Nodes,
        TaskDuration,
        LayoutCount,
        RecalcStyleCount,
        ...snapshot,
      });
      return snapshot;
    }
    const btn = (name) =>
      page.getByRole("button", { name, exact: true }).first();
    await page.goto(host + "/overview");
    await page.waitForTimeout(1500);
    await sample("cold overview");
    for (const dy of [75, 80, 1300, -60, -90, -1300]) {
      await page.mouse.wheel(0, dy);
      await page.waitForTimeout(120);
    }
    await page.reload();
    await page.waitForTimeout(1200);
    await sample("warm overview");
    await page.goto(host + "/robot");
    await btn("Create session").click();
    await btn("Start").click();
    const view = page.locator(".viewport canvas");
    await page
      .getByText(/Rapier · footprint clear/)
      .waitFor({ timeout: 40000 });
    await view.scrollIntoViewIfNeeded();
    const rect = await view.boundingBox();
    result.gpu = await view.evaluate((el) => {
      const gl = el.getContext("webgl2"),
        ext = gl.getExtension("WEBGL_debug_renderer_info");
      return ext &&
        /swiftshader/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL))
        ? "SwiftShader"
        : "unclassified";
    });
    const a = await sample("before orbit");
    const x = rect.x + rect.width * 0.5,
      y = rect.y + rect.height * 0.5;
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (let i = 0; i < 44; i++)
      await page.mouse.move(
        x + Math.sin(i * 0.19) * 105,
        y + Math.sin(i * 0.31) * 55,
      );
    await page.mouse.up();
    const b = await sample("orbit");
    result.activeDrawsPerSecond = (1000 * (b.draw - a.draw)) / (b.now - a.now);
    assert(b.draw > a.draw);
    for (const [width, height] of [
      [390, 844],
      [844, 390],
      [1360, 850],
    ]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(600);
      await sample("resize " + width);
    }
    await cdp.send("Page.setWebLifecycleState", { state: "frozen" });
    await page.waitForTimeout(1200);
    await cdp.send("Page.setWebLifecycleState", { state: "active" });
    await btn("Forward").click();
    await page.getByText("0.122, 0.000", { exact: true }).waitFor();
    await sample("thaw and motion");
    await btn("Emergency stop").click();
    await page.getByText("Emergency stop latched").waitFor();
    await btn("End session").click();
    await page.getByText("Create a virtual session", { exact: true }).waitFor();
    await btn("2D map").click();
    await page.waitForTimeout(900);
    assert.equal((await sample("map")).canvas, 0);
    await page
      .getByRole("link", { name: "Overview", exact: true })
      .first()
      .click();
    await page.waitForTimeout(1500);
    await cdp.send("HeapProfiler.collectGarbage");
    await sample("route change and GC");
    fs.mkdirSync(root, { recursive: true });
    fs.writeFileSync(root + "cdp.json", JSON.stringify(result, null, 2));
    console.log(
      result.gpu,
      result.activeDrawsPerSecond,
      result.samples.map((s) => s.overflow),
      result.errors,
    );
    assert(
      !result.errors.length &&
        !result.requests.length &&
        !result.wsErrors.length,
    );
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
