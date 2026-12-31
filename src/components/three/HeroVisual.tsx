"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import { GeometricStar } from "@/components/landing/GeometricStar";
import { cx } from "@/lib/cx";

const HeroScene = dynamic(() => import("./HeroScene"), { ssr: false });

/** WebGL hero with the SVG star as an instant placeholder and a no-WebGL fallback. */
export function HeroVisual() {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <div className="absolute inset-0" aria-hidden>
      <div
        className={cx("absolute left-1/2 top-1/2 h-[118vmin] w-[118vmin] text-gold transition-opacity duration-[1500ms]", ready && !failed ? "opacity-0" : "opacity-100")}
        style={{ transform: "translate(calc(-50% + var(--mx) * -24px), calc(-50% + var(--my) * -24px))" }}
      >
        <GeometricStar className="animate-slow-spin h-full w-full opacity-60" />
      </div>
      {!failed && <HeroScene className={cx("absolute inset-0 transition-opacity duration-[2000ms]", ready ? "opacity-100" : "opacity-0")} onReady={() => setReady(true)} onFail={() => setFailed(true)} />}
    </div>
  );
}
