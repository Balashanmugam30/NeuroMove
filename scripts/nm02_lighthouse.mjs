// Use NM_DIAGNOSTICS for a local directory with Lighthouse and puppeteer-core.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("../apps/web/node_modules/@playwright/test");
const diagnostics = process.env.NM_DIAGNOSTICS;
const tool = async (name) =>
  import(pathToFileURL(require.resolve(name, { paths: [diagnostics] })));
const { default: lighthouse } = await tool("lighthouse");
const { default: puppeteer } = await tool("puppeteer-core");
const { default: desktop } = await tool(
  "lighthouse/core/config/desktop-config.js",
);
const base = process.env.PLAYWRIGHT_TEST_BASE_URL;
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(base))
  throw Error("Dedicated local server required");
const dir = "reports/NM-02/performance/";
fs.mkdirSync(dir, { recursive: true });
const count = Number(process.argv[2] || 3);
const routes = process.argv.slice(3);
const prefix = process.env.NM_PROBE === "final" ? "final-" : "lighthouse-";
const file = dir + prefix + routes.join("-") + ".json";
const runs = [];
for (const route of routes) {
  for (const preset of ["desktop", "mobile"]) {
    for (let n = 1; n <= count; n++) {
      const browser = await puppeteer.launch({
        executablePath: chromium.executablePath(),
        headless: true,
        args: ["--disable-extensions", "--no-first-run"],
      });
      try {
        for (const warm of [false, true]) {
          const { lhr } = await lighthouse(
            base + "/" + route,
            {
              port: Number(new URL(browser.wsEndpoint()).port),
              onlyCategories: [
                "performance",
                "accessibility",
                "best-practices",
              ],
              disableStorageReset: warm,
              logLevel: "error",
              output: "json",
            },
            preset === "desktop" ? desktop : undefined,
          );
          const a = lhr.audits,
            c = lhr.categories;
          const metric = (k) => a[k]?.numericValue;
          const result = {
            time: lhr.fetchTime,
            version: lhr.lighthouseVersion,
            route,
            preset,
            n,
            warm,
            performance: c.performance.score,
            accessibility: c.accessibility.score,
            best: c["best-practices"].score,
            lcp: metric("largest-contentful-paint"),
            cls: metric("cumulative-layout-shift"),
            tbt: metric("total-blocking-time"),
            mainMs: metric("mainthread-work-breakdown"),
            bytes: metric("total-byte-weight"),
            requests: a["network-requests"]?.details?.items?.length,
            diagnostics: Object.values(a)
              .filter((r) => r.score !== null && r.score < 0.9)
              .map((r) => r.id),
            warnings: lhr.runWarnings,
          };
          runs.push(result);
          fs.writeFileSync(file, JSON.stringify(runs, null, 2));
          console.log(
            route,
            preset,
            n,
            warm,
            result.performance,
            result.accessibility,
            result.best,
          );
        }
      } finally {
        await browser.close();
      }
    }
  }
}
