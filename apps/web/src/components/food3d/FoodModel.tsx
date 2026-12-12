"use client";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, type ThreeElements } from "@react-three/fiber";
import type { FoodModel as Kind } from "@oya/shared";

/**
 * Procedural 3D food. Everything is built from primitives at runtime,
 * so there are zero model files to download — important on 3G.
 */

const rand = (seed: number) => {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
};

function Plate({ rim = "#1F4D3A", radius = 1.35 }: { rim?: string; radius?: number }) {
  const geo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(radius * 0.7, 0),
      new THREE.Vector2(radius * 0.78, 0.04),
      new THREE.Vector2(radius, 0.14),
      new THREE.Vector2(radius * 1.02, 0.18),
      new THREE.Vector2(radius * 0.98, 0.19),
      new THREE.Vector2(radius * 0.74, 0.08),
      new THREE.Vector2(0, 0.06),
    ];
    return new THREE.LatheGeometry(pts, 64);
  }, [radius]);
  return (
    <group>
      <mesh geometry={geo} castShadow receiveShadow>
        <meshStandardMaterial color="#FFFBF2" roughness={0.25} metalness={0.05} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.185, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[radius * 0.93, radius * 0.99, 64]} />
        <meshStandardMaterial color={rim} roughness={0.4} />
      </mesh>
    </group>
  );
}

function Bowl({ color = "#FFFBF2", radius = 0.9, depth = 0.6 }: { color?: string; radius?: number; depth?: number }) {
  const geo = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      pts.push(new THREE.Vector2(Math.sin(t * Math.PI * 0.5) * radius, (1 - Math.cos(t * Math.PI * 0.5)) * depth));
    }
    pts.push(new THREE.Vector2(radius * 0.94, depth));
    for (let i = 16; i >= 0; i--) {
      const t = i / 16;
      pts.push(new THREE.Vector2(Math.sin(t * Math.PI * 0.5) * radius * 0.92, (1 - Math.cos(t * Math.PI * 0.5)) * depth + 0.05));
    }
    return new THREE.LatheGeometry(pts, 64);
  }, [radius, depth]);
  return (
    <mesh geometry={geo} castShadow>
      <meshStandardMaterial color={color} roughness={0.3} side={THREE.DoubleSide} />
    </mesh>
  );
}

function Grains({ color, count = 900, radius = 0.85, height = 0.55, y = 0.15 }: { color: string; count?: number; radius?: number; height?: number; y?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const { matrices, colors } = useMemo(() => {
    const r = rand(7);
    const m: THREE.Matrix4[] = [];
    const base = new THREE.Color(color);
    const cols = new Float32Array(count * 3);
    const o = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      // dome distribution
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * radius;
      const h = height * Math.sqrt(Math.max(0, 1 - (d / radius) ** 2)) * (0.85 + r() * 0.15);
      o.position.set(Math.cos(a) * d, y + h * r() ** 0.3, Math.sin(a) * d);
      o.rotation.set(r() * Math.PI, r() * Math.PI, r() * Math.PI);
      o.updateMatrix();
      m.push(o.matrix.clone());
      const c = base.clone().offsetHSL((r() - 0.5) * 0.04, (r() - 0.5) * 0.1, (r() - 0.5) * 0.12);
      c.toArray(cols, i * 3);
    }
    return { matrices: m, colors: cols };
  }, [color, count, radius, height, y]);
  return (
    <instancedMesh
      ref={(mesh) => {
        if (!mesh) return;
        (ref as React.MutableRefObject<THREE.InstancedMesh>).current = mesh;
        matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
        mesh.instanceColor = new THREE.InstancedBufferAttribute(colors, 3);
        mesh.instanceMatrix.needsUpdate = true;
      }}
      args={[undefined, undefined, count]}
      castShadow
    >
      <capsuleGeometry args={[0.022, 0.06, 2, 6]} />
      <meshStandardMaterial roughness={0.55} />
    </instancedMesh>
  );
}

function Drumstick(props: ThreeElements["group"]) {
  return (
    <group {...props}>
      <mesh castShadow scale={[1, 0.8, 0.8]}>
        <sphereGeometry args={[0.32, 24, 24]} />
        <meshStandardMaterial color="#8A3B12" roughness={0.6} />
      </mesh>
      <mesh position={[0.42, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.06, 0.09, 0.4, 12]} />
        <meshStandardMaterial color="#F3E4C8" roughness={0.5} />
      </mesh>
      <mesh position={[0.64, 0, 0]} castShadow>
        <sphereGeometry args={[0.08, 12, 12]} />
        <meshStandardMaterial color="#F3E4C8" roughness={0.5} />
      </mesh>
    </group>
  );
}

function PlantainSlice({ color = "#F59E0B", ...p }: { color?: string } & ThreeElements["group"]) {
  return (
    <group {...p}>
      <mesh castShadow scale={[1.6, 1, 1]}>
        <cylinderGeometry args={[0.18, 0.18, 0.08, 24]} />
        <meshStandardMaterial color={color} roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.042, 0]} scale={[1.6, 1, 1]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.14, 0.18, 24]} />
        <meshStandardMaterial color="#9A3412" roughness={0.6} />
      </mesh>
    </group>
  );
}

function Rice({ color }: { color: string }) {
  return (
    <group>
      <Plate />
      <Grains color={color} />
      <Drumstick position={[0.35, 0.55, 0.3]} rotation={[0.3, -0.6, 0.4]} />
      <PlantainSlice position={[-0.75, 0.32, 0.55]} rotation={[0.3, 0.4, 0.1]} />
      <PlantainSlice position={[-0.4, 0.3, 0.85]} rotation={[0.25, -0.4, -0.1]} />
      <PlantainSlice position={[-0.95, 0.27, 0.15]} rotation={[0.2, 1, 0.15]} />
      {/* coleslaw */}
      <mesh position={[0.85, 0.3, -0.55]} castShadow>
        <sphereGeometry args={[0.25, 16, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#EEF2C9" roughness={0.8} />
      </mesh>
    </group>
  );
}

function Soup({ color }: { color: string }) {
  return (
    <group>
      <Plate rim="#E8A33D" radius={1.45} />
      <group position={[0.45, 0.15, 0]}>
        <Bowl color="#2B2B2B" radius={0.7} depth={0.45} />
        <mesh position={[0, 0.38, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.62, 48]} />
          <meshStandardMaterial color={color} roughness={0.35} />
        </mesh>
        {[...Array(5)].map((_, i) => (
          <mesh key={i} position={[Math.cos(i * 1.3) * 0.32, 0.42, Math.sin(i * 1.3) * 0.32]} castShadow>
            <dodecahedronGeometry args={[0.09, 0]} />
            <meshStandardMaterial color="#6B2E14" roughness={0.7} />
          </mesh>
        ))}
      </group>
      <mesh position={[-0.6, 0.48, 0.15]} scale={[1, 0.82, 1]} castShadow>
        <sphereGeometry args={[0.42, 32, 32]} />
        <meshStandardMaterial color="#E9DCC2" roughness={0.85} />
      </mesh>
    </group>
  );
}

function Skewers({ color }: { color: string }) {
  const r = useMemo(() => rand(3), []);
  const chunks = useMemo(() => [...Array(3)].map(() => [...Array(5)].map(() => [r(), r(), r()])), [r]);
  return (
    <group>
      <Plate rim="#B45309" />
      {chunks.map((row, s) => (
        <group key={s} position={[0, 0.35, (s - 1) * 0.42]} rotation={[0, 0.25 - s * 0.15, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.02, 0.02, 2.3, 6]} />
            <meshStandardMaterial color="#D6B98C" />
          </mesh>
          {row.map(([a, b, c], i) => (
            <mesh key={i} position={[(i - 2) * 0.34, 0, 0]} rotation={[a * 3, b * 3, c * 3]} castShadow>
              <dodecahedronGeometry args={[0.15 + a * 0.04, 0]} />
              <meshStandardMaterial color={new THREE.Color(color).offsetHSL(0, 0, (b - 0.5) * 0.08)} roughness={0.85} />
            </mesh>
          ))}
        </group>
      ))}
      {[...Array(4)].map((_, i) => (
        <mesh key={i} position={[-0.9 + i * 0.55, 0.22, 0.9 - (i % 2) * 0.2]} rotation={[Math.PI / 2 - 0.2, 0, i]}>
          <torusGeometry args={[0.12, 0.025, 8, 24]} />
          <meshStandardMaterial color="#E9D5FF" roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
}

function Drink({ color }: { color: string }) {
  const geo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.42, 0),
      new THREE.Vector2(0.45, 0.05),
      new THREE.Vector2(0.52, 1.6),
      new THREE.Vector2(0.5, 1.6),
      new THREE.Vector2(0.42, 0.07),
      new THREE.Vector2(0, 0.07),
    ];
    return new THREE.LatheGeometry(pts, 48);
  }, []);
  return (
    <group position={[0, 0, 0]}>
      <mesh geometry={geo}>
        <meshPhysicalMaterial color="#ffffff" transmission={0.9} roughness={0.05} thickness={0.1} transparent opacity={0.35} />
      </mesh>
      <mesh position={[0, 0.65, 0]}>
        <cylinderGeometry args={[0.47, 0.42, 1.2, 48]} />
        <meshStandardMaterial color={color} roughness={0.15} transparent opacity={0.92} />
      </mesh>
      {[...Array(4)].map((_, i) => (
        <mesh key={i} position={[Math.cos(i * 1.7) * 0.2, 1.15 + (i % 2) * 0.08, Math.sin(i * 1.7) * 0.2]} rotation={[i, i * 2, 0]}>
          <boxGeometry args={[0.18, 0.18, 0.18]} />
          <meshPhysicalMaterial color="#E0F2FE" transmission={0.6} roughness={0.1} transparent opacity={0.7} />
        </mesh>
      ))}
      <mesh position={[0.15, 1.45, 0]} rotation={[0, 0, -0.2]}>
        <cylinderGeometry args={[0.035, 0.035, 1.3, 10]} />
        <meshStandardMaterial color="#1F4D3A" />
      </mesh>
      <mesh position={[-0.42, 1.55, 0]} rotation={[0, 0, Math.PI / 2.4]}>
        <cylinderGeometry args={[0.22, 0.22, 0.04, 24]} />
        <meshStandardMaterial color="#84CC16" />
      </mesh>
    </group>
  );
}

function Pastry({ color }: { color: string }) {
  const pie = (key: string, p: [number, number, number], rot: number) => (
    <group key={key} position={p} rotation={[0, rot, 0]}>
      <mesh castShadow scale={[1, 0.45, 1]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.55, 0.55, 0.5, 40, 1, false, 0, Math.PI]} />
        <meshStandardMaterial color={color} roughness={0.6} />
      </mesh>
      {[...Array(9)].map((_, i) => {
        const a = (i / 8) * Math.PI;
        return (
          <mesh key={i} position={[Math.cos(a) * 0.55, 0.0, Math.sin(a) * 0.55 * 0 + 0]} rotation={[0, 0, 0]}>
            <sphereGeometry args={[0.05, 8, 8]} />
            <meshStandardMaterial color={new THREE.Color(color).offsetHSL(0, 0, -0.08)} />
          </mesh>
        );
      })}
    </group>
  );
  return (
    <group>
      <Plate rim="#1F4D3A" />
      {pie("a", [-0.25, 0.32, -0.1], 0.3)}
      {pie("b", [0.25, 0.42, 0.25], -0.5)}
      {[...Array(4)].map((_, i) => (
        <mesh key={i} position={[0.75 - i * 0.12, 0.33 + (i === 3 ? 0.2 : 0), -0.55 + i * 0.12]} castShadow>
          <sphereGeometry args={[0.17, 20, 20]} />
          <meshStandardMaterial color="#C2780F" roughness={0.7} />
        </mesh>
      ))}
    </group>
  );
}

function PlantainBowl({ color }: { color: string }) {
  const r = useMemo(() => rand(11), []);
  const slices = useMemo(
    () => [...Array(14)].map(() => [(r() - 0.5) * 1.4, 0.28 + r() * 0.25, (r() - 0.5) * 1.4, r() * 6, r() - 0.5] as const),
    [r],
  );
  return (
    <group>
      <Plate rim="#D97706" />
      {slices.map(([x, y, z, ry, rx], i) => (
        <PlantainSlice key={i} color={color} position={[x, y, z]} rotation={[rx * 0.6, ry, rx * 0.4]} />
      ))}
      <mesh position={[0.2, 0.3, 0.1]} scale={[1, 0.3, 1]}>
        <sphereGeometry args={[0.45, 24, 24]} />
        <meshStandardMaterial color="#DC2626" roughness={0.5} />
      </mesh>
    </group>
  );
}

function Burger() {
  return (
    <group>
      <Plate />
      <group position={[0, 0.2, 0]}>
        <mesh position={[0, 0.08, 0]} castShadow>
          <cylinderGeometry args={[0.7, 0.68, 0.16, 40]} />
          <meshStandardMaterial color="#D9A15B" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.25, 0]} castShadow>
          <cylinderGeometry args={[0.74, 0.74, 0.2, 40]} />
          <meshStandardMaterial color="#4A2511" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.37, 0]} rotation={[0, 0.4, 0]}>
          <boxGeometry args={[1.15, 0.04, 1.15]} />
          <meshStandardMaterial color="#FACC15" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.43, 0]} scale={[1, 0.15, 1]}>
          <torusGeometry args={[0.62, 0.15, 10, 32]} />
          <meshStandardMaterial color="#65A30D" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.48, 0]} castShadow>
          <sphereGeometry args={[0.74, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#D9A15B" roughness={0.55} />
        </mesh>
        {[...Array(10)].map((_, i) => (
          <mesh key={i} position={[Math.cos(i * 2.4) * 0.4, 0.95 + Math.sin(i) * 0.05 - (i % 3) * 0.06, Math.sin(i * 2.4) * 0.4]} scale={[1, 0.5, 0.6]}>
            <sphereGeometry args={[0.035, 8, 8]} />
            <meshStandardMaterial color="#FEF3C7" />
          </mesh>
        ))}
      </group>
    </group>
  );
}

export function FoodModel({ kind, color, spin = 0.25 }: { kind: Kind; color: string; spin?: number }) {
  const g = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (g.current && spin) g.current.rotation.y += dt * spin;
  });
  return (
    <group ref={g}>
      {kind === "rice" && <Rice color={color} />}
      {kind === "soup" && <Soup color={color} />}
      {kind === "skewer" && <Skewers color={color} />}
      {kind === "drink" && <Drink color={color} />}
      {kind === "pastry" && <Pastry color={color} />}
      {kind === "plantain" && <PlantainBowl color={color} />}
      {kind === "burger" && <Burger />}
    </group>
  );
}
