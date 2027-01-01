"use client";
import Link from "next/link";
import { ArrowUpRight, Download, Activity } from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";
export const pct = (n?: number | null) =>
  n == null ? "Unavailable" : (n * 100).toFixed(1) + "%";
export const num = (n?: number | null, d = 3) =>
  n == null ? "—" : n.toFixed(d);
export const words = (s: string) => s.replaceAll("_", " ").toLowerCase();
export const subjects = ["B01", "B02", "B03"];
export function Head({
  title,
  sub,
  children,
}: {
  title: string;
  sub: string;
  children?: ReactNode;
}) {
  return (
    <header className="pagehead">
      <div>
        <h1>{title}</h1>
        <p>{sub}</p>
      </div>
      <div className="tools">{children}</div>
    </header>
  );
}
export function Panel({
  title,
  aside,
  children,
  style = "",
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
  style?: string;
}) {
  return (
    <section className={"panel " + style}>
      <header>
        <h2>{title}</h2>
        {aside}
      </header>
      {children}
    </section>
  );
}
export function Jump({
  href,
  children,
  primary = false,
}: {
  href: string;
  children: ReactNode;
  primary?: boolean;
}) {
  return (
    <Link prefetch={false} className={primary ? "btn ink" : "jump"} href={href}>
      {children}
      <ArrowUpRight size={16} />
    </Link>
  );
}
export function Flag({
  children,
  tone = "",
}: {
  children: ReactNode;
  tone?: string;
}) {
  return <span className={"flag " + tone}>{children}</span>;
}
export function Pending({
  error,
  children,
}: {
  error?: Error | null;
  children?: ReactNode;
}) {
  return (
    <div className="empty" role="status">
      <Activity size={27} />
      <strong>
        {error ? error.message : children || "Reading local evidence…"}
      </strong>
      {error && (
        <p>
          Check the local service and recording cache.{" "}
          <Link prefetch={false} href="/docs">
            Troubleshooting
          </Link>
        </p>
      )}
    </div>
  );
}
export function Stats({ rows }: { rows: Record<string, ReactNode> }) {
  return (
    <dl className="stats">
      {Object.entries(rows).map(([label, v]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{v ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}
export function Pick({
  label,
  value,
  options,
  disabled = false,
  onChange,
}: {
  disabled?: boolean;
  label: string;
  value: string;
  options: Record<string, string> | string[];
  onChange: (s: string) => void;
}) {
  return (
    <label>
      {label}
      <select
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {(Array.isArray(options)
          ? options.map((v) => [v, v])
          : Object.entries(options)
        ).map(([k, v]) => (
          <option value={k} key={k}>
            {v}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Subject({
  value,
  onChange,
}: {
  value: string;
  onChange: (s: string) => void;
}) {
  return (
    <Pick
      label="Participant"
      value={value}
      options={subjects}
      onChange={onChange}
    />
  );
}
export type Meta = {
  title: string;
  origin: string;
  version: string;
  method: string;
  identity: string;
  model: string;
  units: string;
  n: number;
  limitations: string;
};
export function simulation(title: string, id: string, n: number): Meta {
  return {
    title,
    origin: "Simulated telemetry",
    version: "NM-01 engine 1",
    method: "20 ms planar simulation",
    identity: id,
    model: "See recorded inference when present",
    units: "s, ms, m, m/s, rad, rad/s",
    n,
    limitations: "Virtual only. No physical validation or raw EEG in journal.",
  };
}
export function save(
  meta: Meta,
  body: unknown,
  format: "json" | "csv" | "svg" = "json",
) {
  const info = { ...meta, date: new Date().toISOString() };
  const quote = (v: unknown) => {
    const f = typeof v === "object" ? JSON.stringify(v) : String(v);
    return (
      '"' +
      (typeof v === "string" && /^\s*[+=@-]/.test(f) ? "'" : "") +
      f.replaceAll('"', '""') +
      '"'
    );
  };
  let data = JSON.stringify({ metadata: info, data: body }, null, 2);
  if (format === "csv" && Array.isArray(body) && body.length) {
    const keys = Object.keys(body[0]);
    data = [
      [...Object.keys(info), ...keys],
      ...body.map((r) => [...Object.values(info), ...keys.map((k) => r[k])]),
    ]
      .map((r) => r.map(quote).join(","))
      .join("\r\n");
  }
  if (format === "svg")
    data = String(body).replace(
      /<svg[^>]*>/,
      (open) =>
        open +
        "<metadata>" +
        JSON.stringify(info).replaceAll("&", "&amp;").replaceAll("<", "&lt;") +
        "</metadata>",
    );
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([data], {
      type: { csv: "text/csv", json: "application/json", svg: "image/svg+xml" }[
        format
      ],
    }),
  );
  a.download =
    "NeuroMove-" +
    meta.title.replace(/[^a-z0-9]+/gi, "-") +
    "-" +
    info.date.slice(0, 10) +
    "." +
    format;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export function Export({
  meta,
  data,
  csv,
}: {
  meta: Meta;
  data: unknown;
  csv?: unknown[];
}) {
  const [last, set] = useState("");
  return (
    <div className="tools exports">
      <button
        onClick={() => {
          save(meta, data);
          set("JSON prepared");
        }}
      >
        <Download size={15} />
        JSON
      </button>
      {csv && csv.length > 0 && (
        <button
          onClick={() => {
            save(meta, csv, "csv");
            set("CSV prepared");
          }}
        >
          CSV
        </button>
      )}
      <small role="status">{last}</small>
    </div>
  );
}
export function Table({
  headers,
  rows,
  label,
}: {
  headers: string[];
  rows: ReactNode[][];
  label: string;
}) {
  const [offset, setOffset] = useState(0);
  const start = offset < rows.length ? offset : 0;
  return (
    <>
      {rows.length > 100 && (
        <div className="tools">
          <button disabled={!start} onClick={() => setOffset(start - 100)}>
            Previous rows
          </button>
          <span>
            {start + 1}–{Math.min(rows.length, start + 100)} of {rows.length}
          </span>
          <button
            disabled={start + 100 >= rows.length}
            onClick={() => setOffset(start + 100)}
          >
            Next rows
          </button>
        </div>
      )}
      <div className="scroll" role="region" tabIndex={0} aria-label={label}>
        <table aria-label={label}>
          <thead>
            <tr>
              {headers.map((h, i) => (
                <th key={i} scope="col">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(start, start + 100).map((r, i) => (
              <tr key={i}>
                {r.map((c, j) =>
                  j ? (
                    <td key={j}>{c ?? "—"}</td>
                  ) : (
                    <th key={j} scope="row">
                      {c}
                    </th>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
