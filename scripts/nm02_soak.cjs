// Use a dedicated disposable loopback database with no other operators.
const { chromium } = require("../apps/web/node_modules/@playwright/test");
const fs = require("node:fs"),
  assert = require("node:assert/strict");
const root =
    process.env.NM_PROBE === "stop"
      ? "reports/NM-02/simulation/stop-check/"
      : "reports/NM-02/simulation/",
  wait = (ms) => new Promise((r) => setTimeout(r, ms));
const api = "http://127.0.0.1:8102/api/lab/sessions",
  duration = Number(process.argv[2] || 1800);
async function run() {
  const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
  try {
    const p = await b.newPage({ viewport: { width: 1080, height: 810 } });
    let errors = [],
      frames = 0,
      cursor = 0,
      gaps = 0,
      connections = 0;
    p.on("pageerror", (e) => errors.push(e.message.slice(0, 128)));
    p.on("websocket", (ws) => {
      if (!ws.url().includes("/api/lab")) return;
      connections++;
      ws.on("framereceived", ({ payload }) => {
        const e = JSON.parse(payload);
        if (e.type === "pong" || e.sequence <= cursor) return;
        if (cursor + 1 !== e.sequence) gaps++;
        cursor = e.sequence;
        frames++;
      });
    });
    await p.addInitScript(() => {
      if (location.protocol !== "http:") return;
      localStorage.setItem("nm.prefs", JSON.stringify({ economy: true }));
      window.vitals = { draws: 0, raf: 0, long: 0, cls: 0 };
      let firstShift = -Infinity,
        lastShift = -Infinity,
        sessionShift = 0;
      new PerformanceObserver(
        (l) => (window.vitals.long += l.getEntries().length),
      ).observe({ type: "longtask", buffered: true });
      new PerformanceObserver((l) =>
        l.getEntries().forEach((e) => {
          if (e.hadRecentInput) return;
          if (
            e.startTime - lastShift >= 1000 ||
            e.startTime - firstShift >= 5000
          ) {
            sessionShift = 0;
            firstShift = e.startTime;
          }
          lastShift = e.startTime;
          sessionShift += e.value;
          window.vitals.cls = Math.max(window.vitals.cls, sessionShift);
        }),
      ).observe({ type: "layout-shift", buffered: true });
      const gl = WebGL2RenderingContext.prototype,
        render = gl.drawElements;
      let last = -1;
      gl.drawElements = function (...args) {
        if (last !== window.vitals.raf) {
          window.vitals.draws++;
          last = window.vitals.raf;
        }
        return render.apply(this, args);
      };
      const frame = () => {
        window.vitals.raf++;
        requestAnimationFrame(frame);
      };
      frame();
      const Web = window.WebSocket;
      window.WebSocket = class extends Web {
        constructor(...args) {
          super(...args);
          window.stream = this;
        }
      };
    });
    const cdp = await p.context().newCDPSession(p);
    await cdp.send("Performance.enable");
    const host =
      process.env.PLAYWRIGHT_TEST_BASE_URL || "http://127.0.0.1:3102";
    assert(/^http:\/\/127\.0\.0\.1:\d+$/.test(host));
    await p.goto(host + "/robot");
    await p.getByRole("button", { name: "Create session" }).click();
    await p.getByRole("button", { name: "Start", exact: true }).click();
    await p.getByText(/Rapier · footprint clear/).waitFor({ timeout: 60000 });
    const path =
      api +
      "/" +
      (await p.evaluate(() => sessionStorage.getItem("nm.session")));
    let s = await (await fetch(path)).json(),
      ticks = 0,
      latched = false,
      reconnect = false,
      prev = 0,
      prevDraw = 0;
    const act = async (op, extra = {}) => {
      const res = await fetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op, ...extra }),
      });
      assert.equal(res.status, 200);
      s = await res.json();
      assert.equal(s.physical_enabled, false);
    };
    const start = performance.now(),
      elapsed = () => (performance.now() - start) / 1000;
    const samples = [];
    fs.mkdirSync(root, { recursive: true });
    fs.writeFileSync(root + "renderer.jsonl", "");
    async function measure() {
      const ms = Object.fromEntries(
        (await cdp.send("Performance.getMetrics")).metrics.map((v) => [
          v.name,
          v.value,
        ]),
      );
      const data = await p.evaluate(() => ({
        ...window.vitals,
        buffered: window.stream.bufferedAmount,
        canvases: document.querySelectorAll(".viewport canvas").length,
      }));
      const t = elapsed();
      const sample = {
        seconds: +t.toFixed(2),
        heap: ms.JSHeapUsedSize,
        nodes: ms.Nodes,
        frames,
        cursor,
        server: s.sequence,
        connections,
        gaps,
        errors: errors.length,
        ...data,
        renderHz: prev
          ? +((data.draws - prevDraw) / (t - prev)).toFixed(2)
          : null,
      };
      samples.push(sample);
      fs.appendFileSync(root + "renderer.jsonl", JSON.stringify(sample) + "\n");
      prev = t;
      prevDraw = data.draws;
    }
    await measure();
    while (elapsed() < duration) {
      const then = performance.now();
      if (ticks % 12 === 0) {
        await act("command", {
          command: {
            source: "manual",
            session: s.session,
            mode: "synthetic",
            movement: ticks % 24 ? "left" : "right",
            power: 0.6,
            sequence: s.controller.last_sequence + 1,
            created_ms: s.time_ms,
            ttl_ms: 400,
          },
        });
      }
      await act("step", { ticks: 10 });
      ticks++;
      if (!latched && elapsed() > duration / 3) {
        await act("estop");
        await act("step");
        assert(s.latched && !s.pose.v && !s.pose.omega);
        await act("release");
        latched = true;
      }
      if (!reconnect && elapsed() > duration / 2) {
        await p.evaluate(() => window.stream.close());
        reconnect = true;
      }
      if (elapsed() - prev >= Math.min(30, duration / 3)) await measure();
      await wait(Math.max(0, 200 - (performance.now() - then)));
    }
    await act("stop");
    await wait(1800);
    await measure();
    const elapsedSeconds = elapsed();
    const final = await (await fetch(path + "/replay")).json();
    assert.deepEqual(final, s);
    await p.goto("about:blank");
    await cdp.send("HeapProfiler.collectGarbage");
    const after = (await cdp.send("Runtime.getHeapUsage")).usedSize;
    const out = {
      elapsedSeconds,
      ticks,
      frames,
      gaps,
      connections,
      latched,
      errors,
      server: s.sequence,
      cursor,
      exactReplay: true,
      heapAfterNavigation: after,
      first: samples[0],
      last: samples.at(-1),
    };
    fs.writeFileSync(root + "renderer.json", JSON.stringify(out, null, 2));
    console.log(out);
  } finally {
    await b.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
