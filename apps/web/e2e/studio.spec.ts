import { test, expect, type Page } from "@playwright/test";
import { writeFileSync, readFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import type { Snapshot } from "../components/studio/lab";

// These checks require a disposable local instance, never operate a personal journal.
test.skip(
  process.env.NM_DISPOSABLE !== "yes",
  "Run against disposable NM-02 services only",
);
test.use({
  actionTimeout: 12000,
  launchOptions: { args: ["--enable-unsafe-swiftshader"] },
});
test.describe.configure({ mode: "default", timeout: 120000 });
const root = path.resolve("../../reports/NM-02"),
  api = "http://127.0.0.1:8102/api/lab/sessions";
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true }).first();
async function noViolations(page: Page, name: string) {
  await page.addScriptTag({ path: process.env.NM_AXE! });
  const issues = await page.evaluate(async () => {
    const axe = (
      window as unknown as {
        axe: {
          run: () => Promise<{
            violations: {
              id: string;
              impact: string;
              nodes: { target: string[]; failureSummary: string }[];
            }[];
          }>;
        };
      }
    ).axe;
    return (await axe.run()).violations.map((v) => ({
      rule: v.id,
      impact: v.impact,
      n: v.nodes.length,
      example: v.nodes[0].target,
      reason: v.nodes[0].failureSummary,
    }));
  });
  writeFileSync(
    root + "/accessibility/" + name + ".json",
    JSON.stringify(issues, null, 2),
  );
  expect
    .soft(issues.filter((v) => ["critical", "serious"].includes(v.impact)))
    .toEqual([]);
}
for (const scene of ["arena", "corridor", "indoor", "safety"]) {
  test("core and 3D · " + scene, async ({ page, request }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const responses: string[] = [];
    page.on("response", (r) => {
      if (r.url().includes(".glb"))
        responses.push(r.url().split("/").at(-1) + " " + r.status());
    });
    await page.setViewportSize({ width: 1360, height: 930 });
    await page.goto("/robot");
    await expect(button(page, "Create session")).toBeEnabled();
    await page
      .getByRole("combobox", { name: "Environment", exact: true })
      .selectOption(scene);
    if (scene === "arena")
      await page
        .getByRole("combobox", { name: "Mode", exact: true })
        .selectOption("replay");
    await button(page, "Create session").click();
    await button(page, "Start").click();
    const sid = await page.evaluate(() => sessionStorage.getItem("nm.session"));
    const url = api + "/" + sid;
    const state = async (): Promise<Snapshot> =>
      (await request.get(url)).json();
    await expect(page.getByText("Rapier · footprint clear")).toBeVisible({
      timeout: 35000,
    });
    await expect(page.locator(".viewport canvas")).toBeVisible();
    if (scene === "indoor") await expect.poll(() => responses.length).toBe(2);
    await button(page, "Forward").click();
    await expect
      .poll(async () => (await state()).decision?.reason, { timeout: 25000 })
      .toBe("expired");
    const moved = await state();
    expect(moved.pose.x).toBeCloseTo(0.1216, 4);
    expect(moved.pose.v).toBe(0);
    expect(moved.physical_enabled).toBe(false);
    await expect(page.getByText("0.122, 0.000", { exact: true })).toBeVisible();
    for (const camera of ["Follow", "Top", "Cinematic"]) {
      await button(page, camera).click();
      await expect(button(page, camera)).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    }
    await page.waitForTimeout(1800);
    mkdirSync(root + "/3d", { recursive: true });
    await page.locator(".viewport").screenshot({
      path: root + "/3d/" + scene + ".jpg",
      quality: 84,
      type: "jpeg",
    });
    await button(page, "Orbit").click();
    await button(page, "Reset camera").click();
    if (scene === "arena") {
      await button(page, "Run EEG trial").click();
      await expect
        .poll(async () => (await state()).inference?.reason, { timeout: 20000 })
        .toBe("low_confidence");
      const inference = (await state()).inference!;
      expect(inference.abstain).toBe(true);
      expect(inference.provenance).toBe("AUTHENTIC_PUBLIC_DATASET");
      expect((await state()).pose).toEqual(moved.pose);
      await expect(page.getByText(/Abstained · low confidence/i)).toBeVisible();
      await noViolations(page, "active");
      await button(page, "Pause").click();
      await button(page, "Resume").click();
      await button(page, "Step 20 ms").click();
      await expect.poll(async () => (await state()).time_ms).toBe(4420);
      await page
        .getByRole("combobox", { name: "Test condition", exact: true })
        .selectOption("disconnect");
      await button(page, "Inject fault").click();
      await expect
        .poll(async () => (await state()).controller.connected)
        .toBe(false);
      await button(page, "Reconnect").click();
      await expect
        .poll(async () => (await state()).controller.connected)
        .toBe(true);
    }
    if (scene === "safety") {
      await button(page, "Inject fault").click();
      await button(page, "Forward").click();
      await expect
        .poll(async () => (await state()).decision?.reason)
        .toBe("obstacle");
      expect((await state()).pose).toEqual(moved.pose);
      await button(page, "Clear obstacle").click();
      await page
        .getByRole("combobox", { name: "Test condition", exact: true })
        .selectOption("collision");
      await button(page, "Inject fault").click();
      await expect.poll(async () => (await state()).collision).toBe(true);
      await button(page, "Reset pose").click();
      await button(page, "Start").click();
      expect((await state()).pose.x).toBe(0);
      await page.keyboard.press("Escape");
    } else await button(page, "Emergency stop").click();
    await expect.poll(async () => (await state()).latched).toBe(true);
    await expect(button(page, "Forward")).toBeDisabled();
    await button(page, "Reset emergency latch").click();
    await button(page, "Confirm release").click();
    await expect.poll(async () => (await state()).latched).toBe(false);
    expect((await state()).controller.command).toBeNull();
    await button(page, "End session").click();
    await expect.poll(async () => (await state()).phase).toBe("stopped");
    const final = await state();
    const replay = await (await request.get(url + "/timeline")).json();
    expect(replay.verified).toBe(true);
    expect(replay.final.pose).toEqual(final.pose);
    await page
      .getByRole("link", { name: "Replay session", exact: true })
      .click();
    await expect(page.getByText(/Journal verified/)).toBeVisible({
      timeout: 20000,
    });
    await button(page, "Final state").click();
    await expect(page.getByRole("heading", { name: /stop · / })).toBeVisible();
    await expect(page.locator(".viewport canvas")).toBeVisible({
      timeout: 20000,
    });
    await button(page, "2D map").click();
    await expect(
      page.getByRole("img", { name: /Overhead virtual map/ }),
    ).toBeVisible();
    if (scene === "arena") await noViolations(page, "replay");
    expect(errors).toEqual([]);
    writeFileSync(
      root + "/3d/" + scene + ".json",
      JSON.stringify(
        {
          scene,
          moved: moved.pose,
          final: final.pose,
          decision: final.decision?.reason,
          replay: replay.verified,
          events: replay.frames.length,
          errors,
          responses,
          abstention: final.inference?.reason,
        },
        null,
        2,
      ),
    );
  });
}
test("research evidence, inspection and exports", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/eeg?source=public");
  await expect(
    page.getByText("rec_eegbci_S001_R04", { exact: true }),
  ).toBeVisible({ timeout: 20000 });
  await expect(page.getByText("160 Hz", { exact: true })).toBeVisible();
  await page
    .getByRole("combobox", { name: "Signal", exact: true })
    .selectOption("both");
  await page
    .getByRole("combobox", { name: "Window (s)", exact: true })
    .selectOption("2");
  await page.getByLabel("Cz", { exact: true }).uncheck();
  await button(page, "Play replay").click();
  await page.waitForTimeout(600);
  await button(page, "Pause replay").click();
  expect(Number(await page.getByRole("slider").inputValue())).toBeGreaterThan(
    0,
  );
  await page
    .getByRole("combobox", { name: "Bandpass (Hz)", exact: true })
    .selectOption("8-13");
  await expect(page.getByText(/Butterworth order 4.*8–13 Hz/)).toBeVisible();
  await expect(page.locator('[role="img"] svg')).toHaveCount(3, {
    timeout: 15000,
  });
  const download = async (name: string) => {
    const got = page.waitForEvent("download");
    await button(page, name).click();
    return readFileSync(await (await got).path(), "utf8");
  };
  const csv = await download("Export samples CSV");
  expect(csv).toContain("AUTHENTIC_PUBLIC_DATASET");
  expect(csv.split("\n")).toHaveLength(3841);
  await page
    .getByRole("combobox", { name: "Signal source", exact: true })
    .selectOption("graz");
  await expect(
    page.getByText("B01 / session 4 / trial 0", { exact: true }),
  ).toBeVisible();
  await page.goto("/models");
  await expect(
    page.getByRole("heading", { name: "Confusion matrix" }),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Protocol and participant", exact: true })
    .selectOption("across_runs-S001-S005");
  await page
    .getByRole("combobox", { name: "Measure", exact: true })
    .selectOption("coverage");
  await expect(
    page.getByText("Confidence coverage", { exact: true }).last(),
  ).toBeVisible();
  const data = JSON.parse(await download("JSON"));
  expect(data.data.results).toHaveLength(6);
  expect(
    data.data.results.every(
      (r: { protocol: string }) => r.protocol === "across_runs",
    ),
  ).toBe(true);
  expect(await download("Save SVG")).toContain("<metadata>");
  await page.goto("/calibration");
  await expect(
    page.locator(".flag").filter({ hasText: /^ready for replay$/ }),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Mode", exact: true })
    .selectOption("live");
  await expect(page.getByText(/Live calibration is unavailable/)).toBeVisible();
  await page.route("**/api/lab/signals/public?**", (route) =>
    route.fulfill({ status: 409, json: { detail: "Recording unavailable" } }),
  );
  await page.goto("/eeg?source=public");
  await expect(page.getByText("Recording unavailable")).toBeVisible();
  await button(page, "Use synthetic diagnostics").click();
  await expect(
    page.getByText("synthetic test data", { exact: true }),
  ).toBeVisible();
  expect(errors).toEqual([]);
  writeFileSync(
    root + "/tests/research.json",
    JSON.stringify(
      {
        sampleRows: csv.split("\n").length - 1,
        benchmark: data.metadata,
        svgMetadata: true,
        errors,
      },
      null,
      2,
    ),
  );
});
test("keyboard, dialog, reduced motion and genuine WebGL absence", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value: function (id: string, ...rest: unknown[]) {
        return id.includes("webgl")
          ? null
          : Reflect.apply(get, this, [id, ...rest]);
      },
    });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/overview");
  await page.keyboard.press("Tab");
  await expect(page.locator(".skip")).toBeFocused();
  await button(page, "More").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await noViolations(page, "dialog");
  await page.keyboard.press("Escape");
  await expect(button(page, "More")).toBeFocused();
  await page
    .getByRole("link", { name: "Simulation Lab", exact: true })
    .first()
    .click();
  await button(page, "Create session").click();
  await expect(page.getByText(/3D unavailable|WebGL unavailable/)).toBeVisible({
    timeout: 15000,
  });
  await button(page, "2D map").click();
  await expect(page.locator(".viewport svg")).toBeVisible();
  await page.setViewportSize({ width: 844, height: 390 });
  await page.keyboard.press("Escape");
  await expect(page.getByText("Emergency stop latched")).toBeVisible();
  await button(page, "End session").click();
});

test("stale cursors, gaps and retained journals", async ({ page, request }) => {
  const created = await (
    await request.post(api, { data: { scene: "safety", seed: 17 } })
  ).json();
  const url = api + "/" + created.session;
  await request.post(url, { data: { op: "start" } });
  // Exceed the server's 256-event buffer without waiting on rendering.
  for (let i = 0; i < 130; i++) {
    const response = await request.post(url, {
      data: { op: "inject", fault: "stale" },
    });
    expect(response.ok()).toBe(true);
  }
  await request.post(url, { data: { op: "clear", fault: "stale" } });
  let sockets = 0,
    snapshots = 0;
  page.on("websocket", (socket) => {
    if (!socket.url().includes(created.session)) return;
    sockets++;
    socket.on("framereceived", ({ payload }) => {
      if (JSON.parse(String(payload)).type === "snapshot") snapshots++;
    });
  });
  await page.addInitScript((sid) => {
    sessionStorage.setItem("nm.session", sid);
    localStorage.setItem("nm.prefs", JSON.stringify({ map: true }));
    const WS = WebSocket;
    window.WebSocket = class extends WS {
      constructor(url: string | URL, protocols?: string | string[]) {
        super(url, protocols);
        this.addEventListener("message", (event) => {
          if (
            sessionStorage.getItem("drop-one") === "yes" &&
            JSON.parse(event.data).type === "fault"
          ) {
            sessionStorage.removeItem("drop-one");
            event.stopImmediatePropagation();
          }
        });
      }
    };
  }, created.session);
  await page.goto("/robot");
  await expect.poll(() => snapshots).toBe(1);
  await page.evaluate(() => sessionStorage.setItem("drop-one", "yes"));
  const injected = await (
    await request.post(url, { data: { op: "inject", fault: "expired" } })
  ).json();
  await expect
    .poll(() => sockets, { timeout: 15000 })
    .toBeGreaterThanOrEqual(2);
  await expect(page.getByText("Clear expired", { exact: true })).toBeVisible();
  await expect(page.locator(".statusbar")).toContainText("Streaming");
  expect((await (await request.get(url)).json()).sequence).toBe(
    injected.sequence,
  );
  await button(page, "End session").click();
  await expect
    .poll(async () => (await (await request.get(url)).json()).phase)
    .toBe("stopped");
  const clean = await page.context().newPage();
  await clean.goto("/sessions");
  const row = clean
    .getByRole("row")
    .filter({ hasText: created.session.slice(0, 8) });
  const exportStarted = clean.waitForEvent("download");
  await row.getByRole("button", { name: "Journal JSON" }).click();
  const saved = JSON.parse(
    readFileSync(await (await exportStarted).path(), "utf8"),
  );
  expect(saved.data.records).toHaveLength(135);
  await row.getByRole("button", { name: "Review removal" }).click();
  await expect(button(clean, "Permanently remove")).toBeDisabled();
  await clean
    .getByLabel("Type DELETE " + created.session)
    .fill("DELETE " + created.session);
  await button(clean, "Permanently remove").click();
  await expect(row).toHaveCount(0);
  expect((await request.get(url + "/journal")).status()).toBe(404);
  await clean.close();
  writeFileSync(
    root + "/tests/recovery.json",
    JSON.stringify({
      snapshots,
      sockets,
      exportedRows: saved.data.records.length,
      confirmedErase: true,
    }),
  );
});

test("guided research path, preferences and retention on refresh", async ({
  page,
}) => {
  await page.goto("/demo");
  await expect(page.getByText(/Guided tour · 1 \/ 9/)).toBeVisible();
  for (let i = 2; i <= 9; i++) {
    await button(page, "Next").click();
    await expect(
      page.getByText("Guided tour · " + i + " / 9", { exact: true }),
    ).toBeVisible();
  }
  await button(page, "Finish").click();
  await expect(page).toHaveURL(/sessions$/);
  await page.goto("/settings");
  await page.getByLabel("Reduce motion").check();
  await page.getByLabel("Stronger contrast").check();
  await page.reload();
  await expect(page.getByLabel("Reduce motion")).toBeChecked();
  await expect(page.locator(".nm")).toHaveClass(/contrast/);
  await page.goto("/overview");
  await page.getByRole("button", { name: "Toggle sidebar" }).click();
  await expect(page.locator(".nm")).toHaveClass(/slim/);
});
