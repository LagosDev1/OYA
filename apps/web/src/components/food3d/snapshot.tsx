"use client";
import { useLayoutEffect } from "react";
import * as THREE from "three";
import { advance, createRoot, extend, useThree } from "@react-three/fiber";
import type { FoodModel as Kind } from "@oya/shared";
import { FoodScene, framing } from "./scene";

// Outside <Canvas>, R3F needs the THREE classes registered by hand.
extend(THREE as unknown as Parameters<typeof extend>[0]);

/**
 * Renders a dish once in a single hidden WebGL canvas and returns it as a
 * transparent PNG. Every card on the page then shows a plain <img>, so a menu
 * with 50 dishes costs one GPU context instead of 50.
 */
const SIZE = 420;
let root: ReturnType<typeof createRoot> | null = null;
let canvas: HTMLCanvasElement | null = null;
let queue: Promise<unknown> = Promise.resolve();

/** Thumbnails are framed closer than the live views so dishes fill their cards. */
export const THUMB_ZOOM = 1.12;
const tick = () => new Promise<void>((res) => setTimeout(res, 0));

async function render(kind: Kind, color: string): Promise<string> {
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.width = canvas.height = SIZE;
    root = createRoot(canvas);
    // frameloop "never": we draw on demand with advance(), so rendering does not
    // depend on requestAnimationFrame (which browsers pause in background tabs).
    await root.configure({
      size: { width: SIZE, height: SIZE, top: 0, left: 0 },
      dpr: 1,
      frameloop: "never",
      gl: { antialias: true, alpha: true, preserveDrawingBuffer: true } as never,
      camera: { fov: 38 },
      events: undefined,
    });
  }
  const f = framing(kind, THUMB_ZOOM);
  root!.render(
    <>
      <Aim position={f.position} target={f.target} />
      <FoodScene key={kind + color} kind={kind} color={color} shadow={false} />
    </>,
  );
  await tick();
  advance(performance.now());
  await tick();
  advance(performance.now());
  return canvas!.toDataURL("image/png");
}

export function snapshot(kind: Kind, color: string): Promise<string> {
  const job = queue.then(() => render(kind, color));
  queue = job.catch(() => {});
  return job;
}

function Aim({ position, target }: { position: [number, number, number]; target: [number, number, number] }) {
  const camera = useThree((s) => s.camera);
  useLayoutEffect(() => {
    camera.position.set(...position);
    camera.lookAt(...target);
    camera.updateProjectionMatrix();
  }, [camera, position, target]);
  return null;
}
