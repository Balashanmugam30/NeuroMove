"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, Line, RoundedBox, useGLTF } from "@react-three/drei";
import { Physics, useRapier } from "@react-three/rapier";
import { memo, useMemo, useRef, useState, useEffect, Suspense } from "react";
import { Box3, Vector3, Group, MathUtils, DoubleSide } from "three";
import type { View } from "./Viewer";
import type { Rect, Snapshot } from "./lab";
type XYZ = [number, number, number];
const ink = "#1d2823",
  volt = "#c3ef50",
  blue = "#3159df";
function Block({ at, size, color }: { at: XYZ; size: XYZ; color: string }) {
  return (
    <mesh position={at} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}
function Wheel({
  z,
  angle,
  radius,
}: {
  z: number;
  angle: number;
  radius: number;
}) {
  const group = useRef<Group>(null);
  useFrame(() => {
    if (group.current) group.current.rotation.z = -angle;
  });
  return (
    <group position={[0, radius, z]} ref={group}>
      <mesh rotation-x={Math.PI / 2} castShadow>
        <cylinderGeometry args={[radius, radius, 0.021, 32]} />
        <meshStandardMaterial color="#19201f" />
      </mesh>
      {Array.from({ length: 16 }, (_, i) => (
        <group key={i} rotation-z={(i * Math.PI) / 8}>
          <Block
            at={[0, radius, 0]}
            size={[0.006, 0.002, 0.022]}
            color="#37413e"
          />
        </group>
      ))}
      <mesh rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.023, 0.023, 0.023, 24]} />
        <meshStandardMaterial color="#a8b7b0" metalness={0.48} />
      </mesh>
      <Block at={[0.007, 0, 0]} size={[0.023, 0.007, 0.025]} color={ink} />
    </group>
  );
}
function Rover({ s, reduced, disabled, review }: View) {
  const g = useRef<Group>(null),
    invalidate = useThree((st) => st.invalidate);
  const { pose: p, world: w } = s;
  const smooth =
    !reduced &&
    !review &&
    !disabled &&
    !s.latched &&
    !s.collision &&
    s.phase === "running" &&
    !!s.controller.command &&
    s.controller.connected;
  const first = useRef(true);
  useFrame((_, dt) => {
    const obj = g.current!;
    const k =
      smooth && !first.current
        ? MathUtils.damp(0, 1, 45, Math.min(dt, 0.03))
        : 1;
    first.current = false;
    obj.position.lerp(new Vector3(p.x, 0, -p.y), k);
    obj.rotation.y = MathUtils.lerp(obj.rotation.y, p.yaw, k);
    if (
      Math.abs(obj.position.x - p.x) +
        Math.abs(obj.position.z + p.y) +
        Math.abs(obj.rotation.y - p.yaw) >
      0.00001
    )
      invalidate();
    else {
      obj.position.set(p.x, 0, -p.y);
      obj.rotation.y = p.yaw;
    }
  });
  const color = s.latched || s.collision ? "#df3528" : volt;
  return (
    <group ref={g}>
      <Wheel z={-w.axle_m / 2} radius={w.wheel_radius_m} angle={p.left_rad} />
      <Wheel z={w.axle_m / 2} radius={w.wheel_radius_m} angle={p.right_rad} />
      <RoundedBox
        args={[0.154, 0.032, 0.127]}
        radius={0.014}
        smoothness={2}
        position={[0, 0.043, 0]}
        castShadow
      >
        <meshStandardMaterial color={ink} />
      </RoundedBox>
      <RoundedBox
        args={[0.163, 0.028, 0.129]}
        radius={0.013}
        smoothness={2}
        position={[0, 0.067, 0]}
        castShadow
      >
        <meshStandardMaterial color="#fbfcf3" roughness={0.32} />
      </RoundedBox>
      <Block at={[0.017, 0.081, 0]} size={[0.064, 0.004, 0.088]} color={ink} />
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh
            position={[0.082, 0.062, 0.029 * side]}
            rotation-z={Math.PI / 2}
          >
            <cylinderGeometry args={[0.016, 0.016, 0.023, 24]} />
            <meshStandardMaterial color="#62746e" metalness={0.35} />
          </mesh>
          <mesh
            position={[0.095, 0.062, 0.029 * side]}
            rotation-z={Math.PI / 2}
          >
            <cylinderGeometry args={[0.012, 0.012, 0.003, 24]} />
            <meshStandardMaterial color="#101513" />
          </mesh>
          <mesh
            rotation-y={side * 0.68}
            position={[0.019, 0.085, 0.011 * side]}
          >
            <boxGeometry args={[0.038, 0.004, 0.008]} />
            <meshBasicMaterial color={color} />
          </mesh>
        </group>
      ))}
      {[0, 1, 2, 3].map((i) => (
        <Block
          key={i}
          at={[-0.057 + i * 0.009, 0.081, 0]}
          size={[0.004, 0.002, 0.07]}
          color="#546159"
        />
      ))}
      <mesh position={[-0.06, 0.014, 0]}>
        <sphereGeometry args={[0.014, 16, 12]} />
        <meshStandardMaterial color="#535f57" />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.002}>
        <ringGeometry args={[w.radius_m - 0.003, w.radius_m, 72]} />
        <meshBasicMaterial
          color={s.latched ? "#ac0f21" : "#48642b"}
          side={DoubleSide}
        />
      </mesh>
      {s.sensors.valid && (
        <Line
          points={[
            [0.1, 0.057, 0],
            [0.1 + (s.sensors.distance_m ?? 0), 0.057, 0],
          ]}
          color="#ce500e"
          dashed
          dashSize={0.04}
          gapSize={0.015}
          lineWidth={2}
        />
      )}
    </group>
  );
}
function Furniture({
  name,
  rect,
  index,
}: {
  name: string;
  rect: Rect;
  index: number;
}) {
  const { scene } = useGLTF("/lab/" + name + ".glb");
  const obj = useMemo(() => {
    const clone = scene.clone();
    const [a, b, c, d] = rect,
      box = new Box3();
    if (d - b > c - a) clone.rotation.y = -Math.PI / 2;
    box.setFromObject(clone);
    const size = box.getSize(new Vector3());
    clone.scale.multiplyScalar(
      0.95 * Math.min((c - a) / size.x, (d - b) / size.z),
    );
    box.setFromObject(clone);
    const center = box.getCenter(new Vector3());
    clone.position.set(
      (a + c) / 2 - center.x,
      0.02 - box.min.y,
      -(b + d) / 2 - center.z,
    );
    clone.traverse((o) => {
      o.castShadow = true;
      o.receiveShadow = true;
    });
    return clone;
  }, [scene, rect]);
  return <primitive object={obj} name={"furniture" + index} dispose={null} />;
}
// Furnish the exact server rectangles. All props sit inside a solid plinth.
function FurnishedZone({ rect, index }: { rect: Rect; index: number }) {
  const [a, b, c, d] = rect;
  const long = d - b > c - a;
  const count = long ? 3 : 2;
  const zones = useMemo(
    () =>
      Array.from({ length: count }, (_, i): Rect =>
        long
          ? [a, b + ((d - b) * i) / count, c, b + ((d - b) * (i + 1)) / count]
          : [a + ((c - a) * i) / count, b, a + ((c - a) * (i + 1)) / count, d],
      ),
    [a, b, c, d, long, count],
  );
  return (
    <>
      {zones.map((cell, i) => (
        <Furniture
          key={i}
          rect={cell}
          index={index * 10 + i}
          name={long ? "SheenChair" : "GlamVelvetSofa"}
        />
      ))}
    </>
  );
}
const Floor = memo(
  function Floor({ s }: { s: Snapshot }) {
    const {
        bounds: [a, b, c, d],
        obstacles,
      } = s.world,
      scene = s.config.scene;
    const x = (a + c) / 2,
      z = -(d + b) / 2,
      w = c - a,
      h = d - b;
    const safety = scene === "safety",
      inside = scene === "indoor",
      hall = scene === "corridor";
    const accent = safety ? "#f29b38" : volt;
    return (
      <>
        <Block
          at={[x, -0.048, z]}
          size={[w, 0.09, h]}
          color={inside ? "#ead8b8" : "#f4f6ee"}
        />
        {Array.from({ length: Math.ceil(w * 4) }, (_, i) => (
          <Block
            key={i}
            at={[a + i * 0.25, -0.002, z]}
            size={[0.002, 0.001, h]}
            color="#acb9ad"
          />
        ))}
        {Array.from({ length: Math.ceil(h * 4) }, (_, i) => (
          <Block
            key={i}
            at={[x, -0.002, -d + i * 0.25]}
            size={[w, 0.001, 0.002]}
            color="#acb9ad"
          />
        ))}
        {[-1, 1].map((side) => {
          const height =
            side === 1 ? 0.055 : hall ? 0.32 : inside ? 0.24 : 0.09;
          return (
            <group key={side}>
              <Block
                at={[x, height / 2, z + side * (h / 2 + 0.025)]}
                size={[w + 0.1, height, 0.05]}
                color="#bac7bd"
              />
              <Block
                at={[x, height, z + side * (h / 2 + 0.025)]}
                size={[w + 0.1, 0.008, 0.05]}
                color={accent}
              />
              <Block
                at={[x + side * (w / 2 + 0.025), 0.045, z]}
                size={[0.05, 0.09, h]}
                color={ink}
              />
              <Block
                at={[x, 0.001, z + side * (h / 2 - 0.045)]}
                size={[w, 0.002, 0.024]}
                color={safety ? "#bf580b" : "#6d9253"}
              />
              {hall && (
                <Block
                  at={[x, 0.002, z + side * 0.24]}
                  size={[w, 0.003, 0.014]}
                  color={blue}
                />
              )}
            </group>
          );
        })}
        {obstacles.map((r, i) => {
          const [l, t, u, v] = r,
            px = (l + u) / 2,
            pz = -(v + t) / 2;
          return (
            <group key={i}>
              <Block
                at={[px, inside ? 0.01 : 0.11, pz]}
                size={[u - l, inside ? 0.02 : 0.22, v - t]}
                color={inside ? "#81755f" : ink}
              />
              {inside ? (
                <FurnishedZone rect={r} index={i} />
              ) : (
                Array.from({ length: 6 }, (_, j) => (
                  <Block
                    key={j}
                    at={[px, 0.222, -v + ((v - t) * (j + 0.5)) / 6]}
                    size={[u - l, 0.005, (v - t) / 12]}
                    color={accent}
                  />
                ))
              )}
            </group>
          );
        })}
      </>
    );
  },
  (prev, next) => prev.s.session === next.s.session,
);
function Rig({ s, camera, reset, reduced }: View) {
  const cam = useThree((st) => st.camera),
    invalidate = useThree((st) => st.invalidate);
  const [a, b, c, d] = s.world.bounds,
    wide = Math.max(c - a, d - b);
  const engine = useRef<React.ComponentRef<typeof OrbitControls>>(null);
  const goal = useRef(new Vector3()),
    target = useRef(new Vector3()),
    animate = useRef(false),
    initial = useRef(true);
  const x = camera === "Follow" ? s.pose.x : 0,
    y = camera === "Follow" ? s.pose.y : 0,
    yaw = camera === "Follow" ? s.pose.yaw : 0;
  useEffect(() => {
    target.current.set((c + a) / 2, 0, -(b + d) / 2);
    const k = wide * ("aspect" in cam && Number(cam.aspect) < 1 ? 1.65 : 1);
    if (camera === "Orbit") {
      target.current.set(0.055, 0.04, 0);
      goal.current.set(0.35, 0.43, 0.58);
    }
    if (camera === "Top")
      goal.current.copy(target.current).add(new Vector3(0, 1.39 * k, 0.001));
    if (camera === "Cinematic")
      goal.current
        .copy(target.current)
        .add(new Vector3(k * 0.44, k * 0.87, k * 0.92));
    if (camera === "Follow") {
      target.current.set(x, 0.03, -y);
      goal.current.set(
        x - 0.55 * Math.cos(yaw),
        0.32,
        -y + 0.55 * Math.sin(yaw),
      );
    }
    if (reduced || initial.current) {
      cam.position.copy(goal.current);
      engine.current?.target.copy(target.current);
    }
    initial.current = false;
    animate.current = true;
    invalidate();
  }, [a, b, c, d, wide, cam, camera, reset, reduced, x, y, yaw, invalidate]);
  useFrame((_, dt) => {
    if (!animate.current || !engine.current) return;
    const k = MathUtils.damp(0, 1, 11, Math.min(dt, 0.06));
    cam.position.lerp(goal.current, k);
    engine.current.target.lerp(target.current, k);
    engine.current.update();
    if (cam.position.distanceTo(goal.current) > 0.0001) invalidate();
    else animate.current = false;
  });
  return (
    <OrbitControls
      ref={engine}
      makeDefault
      enableDamping={!reduced}
      minDistance={0.33}
      maxDistance={20}
      maxPolarAngle={Math.PI / 2 - 0.035}
      onStart={() => {
        animate.current = false;
      }}
    />
  );
}
function Compare({ s, report }: { s: Snapshot; report: (m: string) => void }) {
  const { rapier } = useRapier();
  useEffect(() => {
    const [a, b, c, d] = s.world.bounds,
      w = s.world.radius_m,
      ball = new rapier.Ball(w),
      q = { x: 0, y: 0, z: 0, w: 1 };
    const pos = { x: s.pose.x, y: 0, z: -s.pose.y };
    const walls: Rect[] = [
      [a - 1, b - 1, a, d + 1],
      [c, b - 1, c + 1, d + 1],
      [a, b - 1, c, b],
      [a, d, c, d + 1],
    ];
    const overlap = [...walls, ...s.world.obstacles].some(([l, t, u, v]) =>
      ball.intersectsShape(
        pos,
        q,
        new rapier.Cuboid((u - l) / 2, 1, (v - t) / 2),
        { x: (l + u) / 2, y: 0, z: -(t + v) / 2 },
        q,
      ),
    );
    report(
      overlap
        ? "Rapier overlap · core pose retained"
        : "Rapier · footprint clear",
    );
  }, [rapier, s, report]);
  return null;
}
export default function Space(v: View) {
  const [message, report] = useState("Checking footprint…");
  const [lost, lose] = useState(false);
  if (lost) throw Error("WebGL context lost");
  return (
    <>
      <Canvas
        shadows={v.economy ? false : "percentage"}
        frameloop="demand"
        dpr={v.economy ? 1 : [1, 1.5]}
        camera={{ position: [0.45, 0.6, 0.79], near: 0.008, far: 40, fov: 44 }}
        gl={{ antialias: !v.economy, alpha: false }}
        onCreated={({ gl }) =>
          gl.domElement.addEventListener("webglcontextlost", () => lose(true), {
            once: true,
          })
        }
        fallback={<span>WebGL unavailable. Select 2D map.</span>}
      >
        <color attach="background" args={["#e1e8df"]} />
        <hemisphereLight
          intensity={1.95}
          color="#ffffff"
          groundColor="#c9d2bf"
        />
        <directionalLight
          position={[-2, 4, 1]}
          intensity={2.35}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-bias={-0.00015}
          shadow-normalBias={0.002}
        />
        <Suspense fallback={null}>
          <Floor s={v.s} />
          <Rover {...v} />
          <Rig {...v} />
          {v.trail.length > 1 && (
            <Line
              points={v.trail.map((p) => [p.x, 0.004, -p.y] as XYZ)}
              color={blue}
              lineWidth={2.2}
            />
          )}
        </Suspense>
        <Suspense fallback={null}>
          <Physics paused gravity={[0, 0, 0]}>
            <Compare s={v.s} report={report} />
          </Physics>
        </Suspense>
      </Canvas>
      <small
        style={{
          position: "absolute",
          bottom: 10,
          left: 10,
          background: "#ffffffef",
          padding: 5,
          borderRadius: 6,
          pointerEvents: "none",
        }}
      >
        {message}
      </small>
    </>
  );
}
