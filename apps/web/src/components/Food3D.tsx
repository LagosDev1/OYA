"use client";
import dynamic from "next/dynamic";

/** Three.js is loaded only on the client, only when a 3D view is on the page. */
export const Food3D = dynamic(() => import("./food3d/FoodCanvas"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full w-full place-items-center">
      <div className="size-16 animate-pulse rounded-full bg-marigold/30" />
    </div>
  ),
});
