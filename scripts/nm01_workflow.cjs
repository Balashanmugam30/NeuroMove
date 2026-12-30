// Launch against the NM-01 isolated local preview and its public cache.
const fs = require("node:fs");
const {
  chromium,
  expect,
} = require("../apps/web/node_modules/@playwright/test");

(async () => {
  const report = {
    checks: [],
    exceptions: [],
    failed: [],
    longTasks: [],
    snapshots: [],
  };
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
    });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Performance.enable");
    await page.addInitScript(() => {
      window.tasks = [];
      new PerformanceObserver((list) => {
        window.tasks.push(
          ...list.getEntries().map((e) => Math.round(e.duration)),
        );
      }).observe({ entryTypes: ["longtask"] });
    });
    page.on("pageerror", (e) =>
      report.exceptions.push(e.message.slice(0, 120)),
    );
    page.on("response", (r) => {
      if (r.status() >= 400)
        report.failed.push([new URL(r.url()).pathname, r.status()]);
    });
    const visit = (path) =>
      page.goto("http://127.0.0.1:3101" + path, {
        waitUntil: "domcontentloaded",
      });
    const button = (name) =>
      page.getByRole("button", { name, exact: true }).first();
    const see = async (pattern) =>
      page.getByText(pattern).first().waitFor({ timeout: 25000 });
    async function check(name, fn) {
      try {
        await fn();
        report.checks.push({ name, pass: true });
      } catch (e) {
        report.checks.push({
          name,
          pass: false,
          error: e.message.slice(0, 240),
        });
        process.exitCode = 1;
      }
      report.longTasks.push([
        name,
        await page.evaluate(() => window.tasks?.slice(0, 20)),
      ]);
      const metrics = (await cdp.send("Performance.getMetrics")).metrics;
      report.snapshots.push(
        Object.fromEntries(
          metrics
            .filter((m) =>
              ["JSHeapUsedSize", "Nodes", "TaskDuration"].includes(m.name),
            )
            .map((m) => [m.name, m.value]),
        ),
      );
    }
    await check(
      "session, movement, latch, release, replay, termination",
      async () => {
        await visit("/robot");
        await button("Start simulation").click();
        await see(/started_idle/);
        await button("forward").click();
        await see(/400 ms .*x 0\.1/);
        await button("Emergency stop").click();
        await expect(button("forward")).toBeDisabled();
        await button("Reset emergency stop").click();
        await see(/reset_no_resume/);
        await button("Verify replay").click();
        await see(/Replay pose and clock match/);
        await button("End simulation").click();
        await see(/stopped .*400 ms/);
      },
    );
    await check(
      "public EEG replay, classification, repeatability",
      async () => {
        await visit("/robot");
        await page
          .getByLabel("Signal source", { exact: true })
          .selectOption("replay");
        await button("Start simulation").click();
        await button("Inspect EEG").click();
        await see(/low_confidence/);
        await button("Verify replay").click();
        await see(/Replay pose and clock match/);
        await button("End simulation").click();
      },
    );
    await check(
      "registry and filtered model comparison after refresh",
      async () => {
        await visit("/results");
        await page.reload();
        await expect(page.locator("tbody tr")).toHaveCount(18, {
          timeout: 12000,
        });
        await page
          .getByLabel("Evaluation", { exact: true })
          .selectOption("across_runs");
        await expect(page.locator("tbody tr")).toHaveCount(6);
        await see("eegnet");
        const status = await page.request.get(
          "http://127.0.0.1:8101/api/lab/models/B01",
        );
        const body = await status.json();
        expect(body.calibration.state).toBe("READY_FOR_REPLAY");
        expect(body.deployment).toBe(false);
      },
    );
    await check("benchmark unavailable", async () => {
      await page.route("**/api/lab/evidence", (r) =>
        r.fulfill({ json: { results: [] } }),
      );
      await visit("/results");
      await see(/Benchmark unavailable/);
      await page.unroute("**/api/lab/evidence");
    });
    await check("persisted session list and safe replay", async () => {
      await visit("/sessions");
      const url = await page
        .getByText("Replay JSON", { exact: true })
        .first()
        .getAttribute("href");
      const response = await page.request.get(url);
      expect(response.status()).toBe(200);
      const state = await response.json();
      expect(state.phase).toBe("stopped");
      expect(state.physical_enabled).toBe(false);
    });
    await check("empty calibration", async () => {
      await visit("/calibration");
      await see(/Not started/i);
    });
    await check(
      "verified dataset, navigation, recorded signal, pause",
      async () => {
        await visit("/research/datasets");
        await see(/VERIFIED .*PUBLIC EEG/i);
        const req = page.waitForResponse((r) => r.url().includes("/signal?"), {
          timeout: 30000,
        });
        await page.locator('a[href*="mode=REPLAY"]').first().click();
        const r = await req;
        expect(r.status()).toBe(200);
        const record = await r.json();
        expect(record.provenance).toBe("AUTHENTIC_PUBLIC_DATASET");
        expect(record.sampling_rate_hz).toBe(160);
        await button("Pause").click();
        await button("Play").waitFor();
        report.recording = {
          channels: Object.keys(record.signals),
          events: record.events.length,
        };
      },
    );
  } finally {
    await browser.close();
    fs.writeFileSync("workflow.json", JSON.stringify(report, null, 2) + "\n");
    console.log(report.checks);
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
