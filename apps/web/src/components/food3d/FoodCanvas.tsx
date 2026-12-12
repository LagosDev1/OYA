"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { FoodModel as Kind } from "@oya/shared";
import { FoodScene, framing } from "./scene";

/**
 * A live 3D food scene that only mounts while on screen (saves GPU, battery and
 * WebGL contexts on low-end Android phones).
 */
export default function FoodCanvas({
  kind,
  color,
  interactive = false,
  float = true,
  spin = 0.35,
  zoom = 1,
  className = "",
  onReady,
}: {
  kind: Kind;
  color: string;
  interactive?: boolean;
  float?: boolean;
  spin?: number;
  zoom?: number;
  className?: string;
  onReady?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e!.isIntersecting), { rootMargin: "120px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const f = framing(kind, zoom);
  return (
    <div ref={ref} className={className}>
      {visible && (
        <Canvas
          dpr={[1, 1.75]}
          camera={{ position: f.position, fov: f.fov }}
          gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
          onCreated={({ camera }) => {
            camera.lookAt(...f.target);
            requestAnimationFrame(() => onReady?.());
          }}
        >
          <Suspense fallback={null}>
            <FoodScene kind={kind} color={color} spin={interactive ? 0 : spin} float={float} />
          </Suspense>
          {interactive && (
            <OrbitControls
              enablePan={false}
              minDistance={2.2}
              maxDistance={6}
              autoRotate
              autoRotateSpeed={1.2}
              maxPolarAngle={Math.PI / 2.1}
              target={[0, kind === "drink" ? 0.6 : 0.2, 0]}
            />
          )}
        </Canvas>
      )}
    </div>
  );
}
