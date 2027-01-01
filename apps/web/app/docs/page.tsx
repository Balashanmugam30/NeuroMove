import { Head, Panel, Jump } from "@/components/studio/ui";
export default function Guide() {
  return (
    <>
      <Head
        title="Field guide"
        sub="NeuroMove 2.0 · local research workstation"
      >
        <Jump href="/demo" primary>
          Guided tour
        </Jump>
      </Head>
      <Panel title="Install and start">
        <p>
          From the repository root use Node 22, pnpm 10.20, Python 3.11 and uv.
          Install dependencies, then run the last two commands in separate
          terminals.
        </p>
        <pre>{`pnpm install --frozen-lockfile
uv sync --frozen --extra dev
pnpm dev:core
pnpm dev:web`}</pre>
        <p>
          Open http://localhost:3000 with the core on port 8000. If offline,
          check both processes and the loopback address in Settings.
        </p>
      </Panel>
      <div className="cols">
        <Panel title="Inspect EEG">
          <p>
            Choose the oscillator for a seeded diagnostic. For recorded signals,
            verify PhysioNet EEGMMIDB 1.0.0 S001 run 04 in Public datasets. Graz
            trials require verified BNCI 004-2014 evaluation files. The source
            remains unavailable when a file or its hash is missing.
          </p>
          <Jump href="/live">Live Studio</Jump>
        </Panel>
        <Panel title="Read a model result">
          <p>
            Choose one split in Model Arena. Compare to the dummy baseline.
            Inspect test counts, calibration and coverage together. A zero
            coverage model has no accepted accuracy. Replay requires the
            matching local portable projection from the NM-01 benchmark. Never
            load arbitrary model binaries.
          </p>
          <Jump href="/models">Model Arena</Jump>
        </Panel>
        <Panel title="Test movement safely">
          <p>
            Create and start a scene. The controller responds to short manual
            requests or eligible replay proposals. Try an obstacle fault and
            review its safety trace. Escape latches the attached session outside
            dialogs. Release deliberately in Simulation Lab. A blocked state
            never grants a new command.
          </p>
          <Jump href="/robot">Simulation Lab</Jump>
        </Panel>
        <Panel title="Replay and export">
          <p>
            End the session, then open its journal. Select a marker or the final
            state. JSON preserves structured evidence. CSV repeats metadata per
            row. Chart SVG embeds metadata. If verification fails, preserve the
            journal and restore matching datasets and model versions.
          </p>
          <Jump href="/sessions">Replay Studio</Jump>
        </Panel>
        <Panel title="Troubleshooting">
          <p>
            If WebGL fails, select the 2D map. For interrupted sessions
            reconnect and inspect the current state before moving. If the
            service restarted, use replay. Reset a collision at the spawn point.
            Release global holds in Safety before resetting a local latch.
          </p>
          <Jump href="/settings">Preferences</Jump>
        </Panel>
        <Panel title="Physical devices">
          <p>
            NPG Lite and ESP32 operation is unavailable. A future review must
            address device timing, loss of connection, isolation and stop
            validation before physical integration.
          </p>
          <Jump href="/devices">Device readiness</Jump>
        </Panel>
      </div>
      <Panel title="3D credits">
        <p id="credits">
          Adapted{" "}
          <a href="https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/GlamVelvetSofa">
            GlamVelvetSofa
          </a>{" "}
          by Eric Chadwick, Wayfair LLC (2021),{" "}
          <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>,
          and{" "}
          <a href="https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/SheenChair">
            Sheen Chair
          </a>{" "}
          by Eric Chadwick, Wayfair LLC (2020), CC0. Repacked geometry, removed
          textures, replaced materials and scaled to virtual footprints.
        </p>
      </Panel>
    </>
  );
}
