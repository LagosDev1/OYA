"use client";
import { Float } from "@react-three/drei";
import type { FoodModel as Kind } from "@oya/shared";
import { FoodModel } from "./FoodModel";

/** Camera framing shared by live 3D views and the photo thumbnails, so they line up exactly. */
export function framing(kind: Kind, zoom = 1) {
  const drink = kind === "drink";
  return {
    position: [0, drink ? 2.2 : 2.6, 3.6 / zoom] as [number, number, number],
    fov: 38,
    target: [0, drink ? 0.7 : 0.25, 0] as [number, number, number],
  };
}

export function FoodScene({ kind, color, spin = 0, float = false, shadow = true }: { kind: Kind; color: string; spin?: number; float?: boolean; shadow?: boolean }) {
  const model = <FoodModel kind={kind} color={color} spin={spin} />;
  return (
    <>
      <ambientLight intensity={0.6} />
      <hemisphereLight args={["#FFFFFF", "#5c5c5c", 0.55]} />
      <directionalLight position={[3, 5, 2]} intensity={1.7} />
      <directionalLight position={[-3, 2, -2]} intensity={0.45} color="#FFD8A8" />
      <group position={[0, kind === "drink" ? -0.3 : 0, 0]}>
        {float ? (
          <Float speed={2} rotationIntensity={0.2} floatIntensity={0.45}>
            {model}
          </Float>
        ) : (
          model
        )}
      </group>
      {shadow && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
          <circleGeometry args={[1.45, 48]} />
          <meshBasicMaterial color="#000" transparent opacity={0.1} />
        </mesh>
      )}
    </>
  );
}
