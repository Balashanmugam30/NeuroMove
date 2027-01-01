"use client";
import { useState, useEffect } from "react";
import {
  Head,
  Panel,
  Jump,
  Pending,
  Pick,
  Flag,
  Stats,
  Subject,
  words,
} from "@/components/studio/ui";
import { useData } from "@/components/studio/lab";
import {
  Scope,
  QualityView,
  signalMeta,
  type Signal,
} from "@/components/studio/Scope";
import { Chart } from "@/components/studio/charts";
import { Trace } from "@/components/studio/Trace";
export default function Live() {
  const [source, set] = useState("synthetic"),
    [subject, who] = useState("B01"),
    [trial, index] = useState(0),
    [offset, seek] = useState(0);
  const [band, filter] = useState("8-30"),
    [channel, pick] = useState("C3"),
    [recording, file] = useState("04");
  useEffect(() => {
    const p = new URLSearchParams(location.search);
    const src = p.get("source"),
      id = p.get("subject");
    if (src === "public" || src === "graz") set(src);
    if (id && /^B0[123]$/.test(id)) who(id);
    const t = Number(p.get("trial"));
    if (Number.isInteger(t) && t >= 0 && t < 160) index(t);
  }, []);
  const [lo, hi] = band.split("-");
  const path =
    "signals/" +
    source +
    "?subject=" +
    subject +
    "&trial=" +
    trial +
    "&offset=" +
    offset +
    "&low=" +
    lo +
    "&high=" +
    hi +
    "&recording=rec_eegbci_S001_R" +
    recording;
  const q = useData<Signal>(path),
    d = q.data,
    i = d?.channels.indexOf(channel) ?? 0;
  const meta = d && signalMeta(d);
  return (
    <>
      <Head
        title="Live Studio"
        sub="Inspect recorded or diagnostic signals. Live physical acquisition is unavailable."
      >
        <Jump href="/robot" primary>
          Simulation Lab
        </Jump>
      </Head>
      <Panel
        title="Signal overview"
        aside={
          <Flag tone={source === "synthetic" ? "warn" : "iris"}>
            {source === "synthetic"
              ? "Synthetic diagnostics"
              : "Public EEG replay"}
          </Flag>
        }
      >
        <div className="tools">
          <Pick
            label="Signal source"
            value={source}
            options={{
              synthetic: "Diagnostic oscillator",
              public: "PhysioNet · S001",
              graz: "Graz · session 4",
            }}
            onChange={(v) => {
              set(v);
              seek(0);
            }}
          />
          {source === "graz" && (
            <>
              <Subject value={subject} onChange={who} />
              <label>
                Trial (0–159)
                <input
                  type="number"
                  min={0}
                  max={159}
                  value={trial}
                  onChange={(e) => index(Number(e.target.value))}
                />
              </label>
            </>
          )}
          {source === "public" && (
            <>
              <Pick
                label="Recording"
                value={recording}
                options={["04", "08", "12"]}
                onChange={(r) => {
                  file(r);
                  seek(0);
                }}
              />
              <button disabled={!offset} onClick={() => seek(offset - 24)}>
                Previous slice
              </button>
              <button
                disabled={!d || offset + 26 > d.total}
                onClick={() => seek(offset + 24)}
              >
                Next slice
              </button>
            </>
          )}
          <Pick
            label="Bandpass (Hz)"
            value={band}
            options={["8-30", "8-13", "13-30", "1-40"]}
            onChange={filter}
          />
          <Jump href="/research/datasets">Public datasets</Jump>
        </div>
        {d ? (
          <Stats
            rows={{
              Recording: d.id,
              Origin: words(d.origin),
              Dataset: d.version,
              "Sampling rate": d.rate + " Hz",
              "Samples / channel": d.samples,
              "Slice length": d.samples / d.rate + " s",
            }}
          />
        ) : (
          <>
            <Pending error={q.error} />
            {q.isError && (
              <div className="tools">
                <button onClick={() => q.refetch()}>Retry</button>
                <button onClick={() => set("synthetic")}>
                  Use synthetic diagnostics
                </button>
              </div>
            )}
          </>
        )}
      </Panel>
      {d && meta && (
        <>
          <Panel
            title="EEG Waveform Studio"
            aside={
              <Flag>
                {d.units} · {d.rate} Hz
              </Flag>
            }
          >
            <Scope key={path} d={d} />
          </Panel>
          <div className="cols">
            <Panel title="Signal quality">
              <QualityView d={d} />
            </Panel>
            <Panel title="Preprocessing inspector">
              <p>{d.method}</p>
              <p>
                Source → C3, Cz, C4 in µV → causal bandpass. Compare traces
                above. The model independently resets every two seconds.
                Changing this inspection filter cannot change inference.
              </p>
              <p>
                Power spectra use one-second Welch segments on original samples.
                Spectrograms show squared STFT magnitude in dB relative to 1
                µV², with a −120 dB floor.
              </p>
              <Pick
                label="Spectrum channel"
                value={channel}
                options={d.channels}
                onChange={pick}
              />
              <Jump href="/eeg/preprocessing">Preprocessing experiments</Jump>
            </Panel>
          </div>
          <div className="cols">
            <Panel title={channel + " · raw spectrum"}>
              <Chart
                kind="line"
                x="Frequency (Hz)"
                y="µV² / Hz"
                meta={{
                  ...meta,
                  title: channel + " power spectrum",
                  method: "Welch 1 s",
                  units: "Hz, µV²/Hz",
                }}
                points={d.frequency.map((f, j) => [f, d.psd[i][j]])}
              />
            </Panel>
            <Panel title="Frequency bands">
              <Chart
                x="Band (upper bound excluded)"
                y="µV²"
                meta={{
                  ...meta,
                  title: channel + " band power",
                  method: "Welch 1 Hz bin sum",
                  units: "µV²",
                }}
                points={d.bands.map((b) => [b.range, b.power[i]])}
              />
            </Panel>
          </div>
          <Panel title="Time and frequency">
            <Chart
              x="Time (s)"
              y="Frequency (Hz)"
              kind="heatmap"
              categories={d.times.map((t) => String(t))}
              labels={d.frequency.map(String)}
              unit="dB"
              meta={{
                ...meta,
                title: channel + " spectrogram",
                method: "STFT 1 s, 75% overlap",
                units: "Hz, s, dB re 1 µV²",
              }}
              points={d.spectrum[i].flatMap((row, f) =>
                row.map((v, t) => [t, f, v] as [number, number, number]),
              )}
            />
          </Panel>
        </>
      )}
      <Trace />
    </>
  );
}
