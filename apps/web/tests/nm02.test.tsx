import { it, expect, describe, vi } from "vitest";
import { append, newer, type Snapshot } from "../components/studio/lab";
import { simulation, save, num, pct } from "../components/studio/ui";
import { splitOf, type Result } from "../components/studio/evidence";
describe("Virtual evidence", () => {
  const s = { session: "a", sequence: 12, physical_enabled: false } as Snapshot;
  it("refuses duplicates, rewinds, physical and cross-session frames", () => {
    expect(newer(s, s)).toBe(false);
    expect(newer(s, { ...s, sequence: 1 })).toBe(false);
    expect(newer(s, { ...s, sequence: 13, session: "b" })).toBe(false);
    expect(
      newer(s, {
        ...s,
        sequence: 13,
        physical_enabled: true,
      } as unknown as Snapshot),
    ).toBe(false);
    expect(newer(s, { ...s, sequence: 13 })).toBe(true);
  });
  it("bounds history through sustained appends", () => {
    let list: number[] = [];
    for (let i = 0; i < 5000; i++) list = append(list, i, 128);
    expect(list.length).toBe(128);
    expect(list[0]).toBe(4872);
  });
  it("keeps an unavailable rate distinct from zero", () => {
    expect(pct(null)).toBe("Unavailable");
    expect(pct(0)).toBe("0.0%");
    expect(num(null)).toBe("—");
  });
  it("uses participant and protocol together", () => {
    expect(
      splitOf({ participant: "held-B03", protocol: "cross_subject" } as Result),
    ).toBe("cross_subject-held-B03");
  });
  it("writes metadata and guards CSV cells", async () => {
    const capture = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:virtual");
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});
    try {
      save(
        simulation("Research", "run", 1),
        [{ field: "=1+2", value: -1 }],
        "csv",
      );
      const blob = capture.mock.calls[0][0] as Blob;
      const file = await blob.text();
      expect(file).toContain("Simulated telemetry");
      expect(file).toContain("'=1+2");
      expect(file).toContain('"-1"');
      expect(click).toHaveBeenCalledOnce();
    } finally {
      vi.restoreAllMocks();
    }
  });
});
