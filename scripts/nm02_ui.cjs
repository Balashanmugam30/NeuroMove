// Requires NM_AXE pointing to the local axe-core distribution.
const {
  chromium,
  firefox,
  webkit,
} = require("../apps/web/node_modules/@playwright/test");
const fs = require("node:fs");
const base = process.env.PLAYWRIGHT_TEST_BASE_URL;
const root = "reports/NM-02/";
const mode = process.argv[2] || "matrix";
const work = [
  "overview",
  "live",
  "calibration",
  "models",
  "safety",
  "devices",
  "sessions",
  "settings",
];
const legacy = [
  "live/scenarios",
  "eeg/analysis",
  "eeg/features",
  "eeg/live",
  "eeg/preprocessing",
  "adaptation",
  "calibration/practice",
  "confidence",
  "demo/examples",
  "docs/reference",
  "hardware",
  "intent",
  "models/registry",
  "models/classical",
  "models/lab",
  "research",
  "research/datasets",
  "resilience",
  "safety/policies",
  "sensors",
  "sessions/archive",
  "system",
  "transport",
];
const results = [];
const routeList =
  mode === "legacy" ? legacy : [...work, "robot", "docs", "demo"];
for (const f of ["screenshots", "accessibility", "tests"])
  fs.mkdirSync(root + f, { recursive: true });
async function audit(engine) {
  const browser = await engine.launch(
    engine === chromium ? { args: ["--enable-unsafe-swiftshader"] } : {},
  );
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 960 },
      reducedMotion: "reduce",
    });
    let errors = [],
      requests = [];
    page.on("pageerror", (e) => errors.push(e.message.slice(0, 140)));
    page.on("response", (r) => {
      if (r.status() >= 400)
        requests.push([new URL(r.url()).pathname, r.status()]);
    });
    for (const path of routeList) {
      errors = [];
      requests = [];
      await page.setViewportSize({ width: 1440, height: 960 });
      const status = (
        await page.goto(base + "/" + path, { waitUntil: "domcontentloaded" })
      ).status();
      await page.waitForTimeout(mode === "legacy" ? 1150 : 700);
      if (path === "models" || path === "live")
        await page
          .locator('[role="img"] svg')
          .first()
          .waitFor({ timeout: 15000 })
          .catch(() => {});
      const record = {
        engine: engine.name(),
        path,
        status,
        errors,
        requests,
        widths: [],
        axe: {},
      };
      for (const width of mode === "matrix"
        ? [1440, 360, 390, 430, 768, 1024, 1280, 1920, 844]
        : [1440, 390]) {
        const height = width === 844 ? 390 : width < 600 ? 844 : 960;
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(engine === chromium ? 250 : 600);
        const state = await page.evaluate(() => ({
          overflow:
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
          heading: document
            .querySelector("main h1")
            ?.textContent?.trim()
            ?.slice(0, 65),
          plots: document.querySelectorAll('[role="img"] svg').length,
          err:
            !!document.querySelector("nextjs-portal") ||
            document.body.textContent.includes("Application error:"),
        }));
        record.widths.push({ width, height, ...state });
        if (
          mode === "matrix" &&
          [1440, 390].includes(width) &&
          engine === chromium &&
          [...work, "robot"].includes(path)
        )
          await page.screenshot({
            path: root + "screenshots/" + path + "-" + width + ".jpg",
            type: "jpeg",
            quality: 74,
          });
        if ([1440, 390].includes(width) && engine === chromium) {
          if (width === 1440)
            await page.addScriptTag({ path: process.env.NM_AXE });
          record.axe[width] = await page.evaluate(async () => {
            const r = await window.axe.run(document);
            return r.violations.map((v) => ({
              id: v.id,
              impact: v.impact,
              count: v.nodes.length,
              examples: v.nodes
                .slice(0, 4)
                .map((n) => [n.target, n.failureSummary.slice(0, 200)]),
            }));
          });
        }
      }
      results.push(record);
      fs.writeFileSync(
        root + "accessibility/" + mode + ".json",
        JSON.stringify(results, null, 2),
      );
      console.log(
        engine.name(),
        path,
        record.widths.filter((w) => w.overflow || w.err).length,
        errors.length,
        requests.length,
        [
          ...new Set(
            Object.values(record.axe)
              .flat()
              .map((v) => v.id),
          ),
        ],
      );
    }
  } finally {
    await browser.close();
  }
}
(async () => {
  for (const engine of mode === "cross" ? [firefox, webkit] : [chromium])
    await audit(engine);
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
