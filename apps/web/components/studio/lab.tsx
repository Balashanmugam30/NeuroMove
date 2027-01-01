"use client";
import {
  createContext,
  useContext,
  useRef,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useQuery } from "@tanstack/react-query";
export const core = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";
export const scenes = {
  arena: "Open Test Arena",
  corridor: "Corridor",
  indoor: "Indoor Environment",
  safety: "Safety Testing Arena",
};
export type Scene = keyof typeof scenes;
export type Config = {
  scene: Scene;
  mode: "synthetic" | "replay";
  seed: number;
  noise_m: number;
  delay_ms: number;
  range_m: number;
};
export type Pose = {
  x: number;
  y: number;
  yaw: number;
  v: number;
  omega: number;
  left_rad: number;
  right_rad: number;
};
export type Rect = [number, number, number, number];
export type Decision = {
  reason: string;
  state: string;
  authorized: string | null;
  requested: string | null;
  expires_ms: number | null;
  trace: string;
  time_ms: number;
};
export type Quality = {
  issues: string[];
  peak_uv: number | null;
  line_fraction: number | null;
};
export type Inference = {
  quality: Quality;
  model: string | null;
  version: string;
  provenance: string;
  window: string;
  confidence: number | null;
  predicted: string | null;
  calibrated: boolean;
  reason: string;
  raw_score: number | null;
  proposed: string | null;
  abstain: boolean;
};
export type Sample = {
  session: string;
  sequence: number;
  time_ms: number;
  type: string;
  provenance: string;
  payload: Record<string, unknown>;
};
export type Snapshot = {
  session: string;
  sequence: number;
  phase: string;
  time_ms: number;
  config: Config;
  pose: Pose;
  world: {
    bounds: Rect;
    obstacles: Rect[];
    radius_m: number;
    axle_m: number;
    wheel_radius_m: number;
  };
  controller: {
    connected: boolean;
    heartbeat_ms: number;
    last_sequence: number;
    acknowledged: boolean;
    command: { movement: string; source: string } | null;
  };
  decision: Decision | null;
  inference: Inference | null;
  latched: boolean;
  collision: boolean;
  faults: string[];
  sensors: {
    distance_m: number | null;
    valid: boolean;
    yaw_rad: number;
    provenance: string;
  };
  physical_enabled: false;
};
export type Row = Pick<Snapshot, "session" | "phase" | "config"> & {
  seq: number;
  active: boolean;
  created_at: string;
  clock_ms: number;
};
export type Calibration = {
  state: string;
  counts?: number[];
  rejected?: number;
  slope?: number;
  intercept?: number;
  brier?: number;
};
export type Model = {
  model: string | null;
  available: boolean;
  calibration: Calibration;
};
type Safety = {
  current_state: string;
  operator_hold: boolean;
  lockout: boolean;
  emergency_stop: boolean;
  primary_reason: string;
};
export async function request<T>(
  path: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(
    core + "/api/" + (path.startsWith("safety/") ? path : "lab/" + path),
    {
      cache: "no-store",
      signal: signal ?? AbortSignal.timeout(30000),
      ...(body === undefined
        ? {}
        : {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }),
    },
  );
  if (!response.ok) {
    const message = (await response.json().catch(() => ({}))).detail;
    throw Error(
      typeof message === "string"
        ? message
        : "Request declined (" + response.status + ")",
    );
  }
  return response.json();
}
export function useData<T>(path: string, ms?: number) {
  return useQuery({
    queryKey: ["studio", path],
    queryFn: ({ signal }) => request<T>(path, undefined, signal),
    enabled: !!path,
    refetchInterval: ms,
    retry: false,
    gcTime: 60000,
  });
}
const defaults = {
  contrast: false,
  reduced: false,
  economy: false,
  map: false,
  seconds: 4,
};
type Prefs = typeof defaults;
export function newer(a: Snapshot | undefined, b: Snapshot) {
  return (
    b.physical_enabled === false &&
    (!a || (a.session === b.session && b.sequence > a.sequence))
  );
}
export function append<T>(items: T[], item: T, limit: number) {
  return limit <= 0
    ? []
    : [...items.slice(Math.max(0, items.length - limit + 1)), item];
}
function useController() {
  const [prefs, setPrefs] = useState(defaults);
  const health = useData<Safety>("safety/state", 5000);
  const [state, setState] = useState<Snapshot>(),
    current = useRef<Snapshot>(undefined);
  const [events, setEvents] = useState<Sample[]>([]),
    [history, setHistory] = useState<Snapshot[]>([]);
  const [connection, setConnection] = useState("Idle"),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [revision, reload] = useState(0),
    epoch = useRef(0),
    pending = useRef(false);
  const session = state?.session;
  const accept = useCallback((s: Snapshot, fresh = false) => {
    if (!newer(fresh ? undefined : current.current, s)) return;
    if (fresh) {
      setEvents([]);
      sessionStorage.setItem("nm.session", s.session);
      setConnection("Connecting");
    }
    current.current = s;
    setState(s);
    setHistory((prev) =>
      fresh || s.phase === "created" ? [s] : append(prev, s, 256),
    );
  }, []);
  const recover = useCallback(
    async (id: string) => {
      const s = await request<Snapshot>("sessions/" + id);
      if (!current.current || current.current.session === id)
        accept(s, !current.current);
    },
    [accept],
  );
  useEffect(() => {
    try {
      setPrefs({
        ...defaults,
        ...JSON.parse(localStorage.getItem("nm.prefs") || "{}"),
      });
    } catch {}
    const id = sessionStorage.getItem("nm.session");
    if (id && /^[a-f0-9]{32}$/.test(id))
      void recover(id).catch(() => {
        setError(
          "Could not resume. Check the local core or open saved history.",
        );
      });
  }, [recover]);
  useEffect(() => {
    if (!session) return;
    let disposed = false,
      socket: WebSocket,
      retry: number,
      cursor = 0,
      last = Date.now();
    let lostCommand = false;
    function open() {
      if (disposed) return;
      socket = new WebSocket(
        core.replace(/^http/, "ws") +
          "/api/lab/sessions/" +
          session +
          "/events?after=" +
          cursor,
      );
      socket.onopen = () => {
        last = Date.now();
        const connected = socket;
        const sync = lostCommand
          ? request<Snapshot>("sessions/" + session, { op: "disconnect" }).then(
              (next) => {
                accept(next);
                lostCommand = false;
              },
            )
          : recover(session!);
        void sync
          .then(() => {
            if (!disposed && connected === socket && connected.readyState === 1)
              setConnection("Streaming");
          })
          .catch(() => connected.close());
      };
      socket.onmessage = ({ data }) => {
        if (disposed) return;
        last = Date.now();
        const e: Sample = JSON.parse(data);
        if (e.type === "pong" || e.session !== session || e.sequence <= cursor)
          return;
        if (e.sequence !== cursor + 1 && e.type !== "snapshot") {
          socket.close();
          return;
        }
        cursor = e.sequence;
        if (e.type === "snapshot") {
          accept(e.payload as unknown as Snapshot);
          setEvents([e]);
          return;
        }
        if (e.type === "state") {
          accept(e.payload.snapshot as Snapshot);
          return;
        }
        setEvents((prev) => append(prev, e, 128));
      };
      socket.onclose = () => {
        if (disposed) return;
        lostCommand = !!current.current?.controller.command || pending.current;
        epoch.current++;
        pending.current = false;
        setBusy(false);
        setConnection("Reconnecting");
        retry = window.setTimeout(open, 1800);
      };
    }
    open();
    const timer = window.setInterval(() => {
      if (socket.readyState === 1) {
        if (Date.now() - last > 6500) socket.close();
        else socket.send("ping");
      }
    }, 2000);
    return () => {
      disposed = true;
      clearInterval(timer);
      clearTimeout(retry);
      socket.close();
    };
  }, [session, recover, accept, revision]);
  const act = useCallback(
    async (op: string, extra: Record<string, unknown> = {}) => {
      const urgent = ["estop", "stop", "pause", "disconnect"].includes(op);
      if (pending.current && !urgent) return;
      const token = ++epoch.current;
      pending.current = true;
      setBusy(true);
      setError("");
      const s = current.current;
      try {
        if (op === "create" || op === "attach") {
          const next = await request<Snapshot>(
            op === "create" ? "sessions" : "sessions/" + extra.id,
            op === "create" ? extra : undefined,
          );
          if (epoch.current === token) accept(next, true);
          return next;
        }
        if (!s) return;
        const path = "sessions/" + s.session;
        const execute = async (body: unknown) => {
          const next = await request<Snapshot>(path, body);
          accept(next);
          return next;
        };
        const cmd =
          op === "command"
            ? {
                command: {
                  source: "manual",
                  power: 0.8,
                  ttl_ms: 400,
                  movement: extra.movement,
                  session: s.session,
                  mode: s.config.mode,
                  created_ms: s.time_ms,
                  sequence: s.controller.last_sequence + 1,
                },
              }
            : extra;
        let next = await execute({ op, ...cmd });
        // Finite pulses. Every advance is confirmed by the core before continuing.
        if (op === "command" || op === "signal") {
          for (let i = 0; i < 10 && next.controller.command; i++) {
            await new Promise((r) => setTimeout(r, 40));
            if (
              epoch.current !== token ||
              current.current?.sequence !== next.sequence ||
              next.latched ||
              document.hidden
            )
              break;
            next = await execute({ op: "step", ticks: 2 });
          }
        }
        return next;
      } catch (e) {
        setError(
          (op === "estop" ? "Stop unconfirmed. " : "") +
            (e instanceof Error ? e.message : "Core unavailable"),
        );
        if (s) void recover(s.session).catch(() => {});
      } finally {
        if (epoch.current === token) {
          pending.current = false;
          setBusy(false);
        }
      }
    },
    [accept, recover],
  );
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        e.key === "Escape" &&
        !e.repeat &&
        current.current &&
        !document.querySelector("dialog[open]")
      )
        void act("estop");
    };
    const hide = () => {
      if (document.hidden && current.current?.controller.command)
        void act("pause");
    };
    window.addEventListener("keydown", key);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("keydown", key);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [act]);
  const global = health.data;
  const blocked =
    !global ||
    health.isError ||
    global.lockout ||
    global.operator_hold ||
    global.emergency_stop ||
    ["EMERGENCY_STOP", "LOCKED_OUT", "RESET_PENDING"].includes(
      global.current_state,
    );
  return {
    prefs,
    update: (patch: Partial<Prefs>) => {
      const p = { ...prefs, ...patch };
      setPrefs(p);
      localStorage.setItem("nm.prefs", JSON.stringify(p));
    },
    state,
    act,
    events,
    history,
    connection,
    busy,
    error,
    setError,
    global,
    blocked,
    online: !!global && !health.isError,
    refresh: () => reload((i) => i + 1),
  };
}
const Context = createContext<ReturnType<typeof useController> | null>(null);
export function LabProvider({ children }: { children: ReactNode }) {
  return (
    <Context.Provider value={useController()}>{children}</Context.Provider>
  );
}
export function useLab() {
  const lab = useContext(Context);
  if (!lab) throw Error("No lab provider");
  return lab;
}
