"use client";
import { useLab, core } from "@/components/studio/lab";
import { Head, Jump, Panel, Pick, Stats } from "@/components/studio/ui";
export default function Settings() {
  const { prefs, update, online } = useLab();
  return (
    <>
      <Head title="Settings" sub="Preferences stay in this browser." />
      <div className="cols">
        <Panel title="Appearance and performance">
          {(["contrast", "reduced", "economy", "map"] as const).map(
            (key, i) => (
              <label className="check" key={key}>
                <input
                  type="checkbox"
                  checked={prefs[key]}
                  onChange={(e) => update({ [key]: e.target.checked })}
                />
                {
                  [
                    "Stronger contrast",
                    "Reduce motion",
                    "Economy rendering · 1× resolution, no shadows",
                    "Open the overhead 2D map by default",
                  ][i]
                }
              </label>
            ),
          )}
          <Pick
            label="Default EEG window (seconds)"
            value={String(prefs.seconds)}
            options={["1", "2", "4", "8", "12"]}
            onChange={(v) => update({ seconds: +v })}
          />
          <small>
            System reduced motion is always respected. Graph defaults apply when
            the view opens.
          </small>
        </Panel>
        <Panel title="Local connection">
          <Stats
            rows={{
              Core: online ? "Online" : "Unavailable",
              "Physical devices": "Disabled",
            }}
          />
          <code>{core}</code>
          <p>
            The workstation reads verified public recordings under data/cache.
            Simulations are stored in the local SQLite journal. No recordings
            are included in simulation exports.
          </p>
          <Jump href="/research/datasets">Dataset storage</Jump>
          <Jump href="/sessions">Review retention and exports</Jump>
        </Panel>
      </div>
      <Panel title="About NeuroMove 2.0">
        <p>
          Local EEG research and virtual mobility testing. Models are
          experimental. No clinical or physical operation is supported. Exported
          data can contain recording and participant identifiers. Keep files
          private and review them before sharing.
        </p>
        <div className="between">
          <Jump href="/docs">Field guide</Jump>
          <Jump href="/demo">Guided tour</Jump>
        </div>
      </Panel>
    </>
  );
}
