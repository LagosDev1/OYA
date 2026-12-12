"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { Float, OrbitControls } from "@react-three/drei";
import type { FoodModel as Kind } from "@oya/shared";
import { FoodModel } from "./FoodModel";

/**
 * A 3D food scene that only mounts while on screen (saves GPU, battery and
 * WebGL contexts on low-end Android phones) and pauses when scrolled away.
 */
export default function FoodCanvas({
  kind,
  color,
  interactive = false,
  float = true,
  spin = 0.35,
  zoom = 1,
  className = "",
}: {
  kind: Kind;
  color: string;
  interactive?: boolean;
  float?: boolean;
  spin?: number;
  zoom?: number;
  className?: string;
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

  const camY = kind === "drink" ? 2.2 : 2.6;
  return (
    <div ref={ref} className={className}>
      {visible && (
        <Canvas
          dpr={[1, 1.75]}
          camera={{ position: [0, camY, 3.6 / zoom], fov: 38 }}
          gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
          onCreated={({ camera }) => camera.lookAt(0, kind === "drink" ? 0.7 : 0.25, 0)}
        >
          <ambientLight intensity={0.55} />
          <hemisphereLight args={["#FFF7E6", "#1F4D3A", 0.6]} />
          <directionalLight position={[3, 5, 2]} intensity={1.6} />
          <directionalLight position={[-3, 2, -2]} intensity={0.4} color="#F59E0B" />
          <Suspense fallback={null}>
            <group rotation={[0, 0, 0]} position={[0, kind === "drink" ? -0.3 : 0, 0]}>
              {float ? (
                <Float speed={2} rotationIntensity={0.25} floatIntensity={0.5}>
                  <FoodModel kind={kind} color={color} spin={interactive ? 0 : spin} />
                </Float>
              ) : (
                <FoodModel kind={kind} color={color} spin={interactive ? 0 : spin} />
              )}
            </group>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
              <circleGeometry args={[1.5, 48]} />
              <meshBasicMaterial color="#000" transparent opacity={0.08} />
            </mesh>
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
