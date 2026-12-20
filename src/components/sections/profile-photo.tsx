"use client";

import Image from "next/image";
import { useRef } from "react";
import type { Profile } from "@/domain/profile/profile.schema";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";

type Photo = NonNullable<Profile["photo"]>;

/**
 * Portrait in a rounded purple frame with a soft glow, a slow float, and a gentle 3D tilt that
 * follows the mouse. The tilt and float are skipped for touch input and for visitors who ask
 * for less motion, and the image always has real alt text.
 */
export function ProfilePhoto({ photo, size = "lg", priority = false }: { photo: Photo; size?: "lg" | "sm"; priority?: boolean }) {
  const reduced = usePrefersReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const frame = useRef(0);

  function onMove(e: React.PointerEvent<HTMLDivElement>) {
    const el = ref.current;
    if (reduced || !el || e.pointerType !== "mouse") return;
    const box = el.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width - 0.5;
    const y = (e.clientY - box.top) / box.height - 0.5;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      el.style.setProperty("--ry", `${(x * 12).toFixed(2)}deg`);
      el.style.setProperty("--rx", `${(-y * 10).toFixed(2)}deg`);
    });
  }
  function onLeave() {
    const el = ref.current;
    if (!el) return;
    cancelAnimationFrame(frame.current);
    el.style.removeProperty("--rx");
    el.style.removeProperty("--ry");
  }

  return (
    <div className={`photo photo-${size}`} ref={ref} onPointerMove={onMove} onPointerLeave={onLeave}>
      <div className="photo-glow" aria-hidden="true" />
      <div className="photo-depth" aria-hidden="true" />
      <div className="photo-frame">
        <Image
          src={photo.src}
          alt={photo.alt}
          width={photo.width}
          height={photo.height}
          priority={priority}
          sizes={size === "lg" ? "(min-width: 1024px) 26rem, 70vw" : "(min-width: 768px) 14rem, 60vw"}
        />
      </div>
    </div>
  );
}
