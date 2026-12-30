const fs = require("node:fs");
const {
  chromium,
  firefox,
  webkit,
} = require("../apps/web/node_modules/@playwright/test");
const axe = require.resolve("axe-core/axe.min.js", {
  paths: [process.cwd() + "/diagnostics/node_modules"],
});
const stage = process.argv[2];
const base = "http://127.0.0.1:3101";
const report = [];
async function inspect(engine, width, routes) {
  const browser = await engine.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width, height: 880 } });
    let row;
    page.on("pageerror", (e) => row.errors.push(e.message.slice(0, 130)));
    page.on("console", (m) => {
      if (m.type() === "error") row.errors.push(m.text().slice(0, 130));
    });
    page.on("response", (r) => {
      if (r.status() >= 400)
        row.http.push([new URL(r.url()).pathname, r.status()]);
    });
    page.on("requestfailed", (r) =>
      row.failed.push([new URL(r.url()).pathname, r.failure()?.errorText]),
    );
    page.on("websocket", (ws) => row.sockets.push(new URL(ws.url()).pathname));
    const cdp =
      engine === chromium ? await page.context().newCDPSession(page) : null;
    if (cdp) await cdp.send("Performance.enable");
    for (const path of routes) {
      row = {
        path,
        width,
        browser: engine.name(),
        errors: [],
        http: [],
        failed: [],
        sockets: [],
      };
      report.push(row);
      try {
        row.code = (
          await page.goto(base + path, {
            waitUntil: "domcontentloaded",
            timeout: 45000,
          })
        ).status();
        await page.waitForTimeout(1300);
        row.heading = (
          await page
            .locator("h1,h2")
            .first()
            .textContent({ timeout: 3000 })
            .catch(() => "")
        )?.slice(0, 70);
        row.overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        );
        if (cdp)
          row.metrics = Object.fromEntries(
            (await cdp.send("Performance.getMetrics")).metrics
              .filter((m) =>
                [
                  "JSHeapUsedSize",
                  "TaskDuration",
                  "LayoutCount",
                  "Nodes",
                ].includes(m.name),
              )
              .map((m) => [m.name, m.value]),
          );
        if (
          width === 1440 &&
          ["/overview", "/research/datasets", "/results", "/robot"].includes(
            path,
          )
        ) {
          await page.addScriptTag({ path: axe });
          row.axe = await page.evaluate(async () =>
            (await axe.run()).violations.map((v) => [
              v.id,
              v.impact,
              v.nodes.length,
            ]),
          );
        }
        if (
          path === "/results" ||
          path === "/research/datasets" ||
          path === "/robot"
        )
          row.labels = await page.evaluate(() =>
            document.body.innerText
              .match(
                /.{0,12}(?:benchmark|available|verified|calibrat|simulation|authentic|abstain|experimental|provenance|synthetic).{0,25}/gi,
              )
              ?.slice(-7),
          );
        if (path === "/live") {
          await page.reload();
          await page.waitForTimeout(800);
        }
      } catch (e) {
        row.exception = e.message.slice(0, 160);
      }
      fs.writeFileSync(
        stage + "-browser.json",
        JSON.stringify(report, null, 1),
      );
    }
  } finally {
    await browser.close();
  }
}
(async () => {
  const routes = [
    "/",
    "/overview",
    "/live",
    "/eeg",
    "/research/datasets",
    "/models",
    "/calibration",
    "/safety",
    "/hardware",
    "/sessions",
    "/results",
    "/robot",
    "/eeg/live",
  ];
  await inspect(chromium, 1440, routes);
  if (stage !== "baseline") {
    for (const w of [360, 390, 768, 1024])
      await inspect(chromium, w, [
        "/overview",
        "/research/datasets",
        "/results",
        "/robot",
      ]);
    for (const b of [firefox, webkit])
      try {
        await inspect(b, 1024, ["/overview", "/results", "/robot"]);
      } catch (e) {
        console.log(e.message.slice(0, 220));
      }
  }
  console.log(
    report.length,
    "visits",
    report.filter((r) => r.errors.length || r.exception).length,
    "with errors",
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
