"use client";

import { useEffect, useRef, type PointerEvent } from "react";
import { controls } from "@/game/controls/controlState";

const RANGE = 44;

/** Virtual thumb stick for walking on touch screens. */
export function Joystick() {
  const knob = useRef<HTMLDivElement>(null);
  const pointer = useRef<number | null>(null);

  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (pointer.current !== event.pointerId) return;
    const rect = event.currentTarget.getBoundingClientRect();
    let x = event.clientX - (rect.left + rect.width / 2);
    let y = event.clientY - (rect.top + rect.height / 2);
    const length = Math.hypot(x, y);
    if (length > RANGE) {
      x *= RANGE / length;
      y *= RANGE / length;
    }
    if (knob.current) knob.current.style.transform = `translate(${x}px, ${y}px)`;
    controls.joystick.x = x / RANGE;
    controls.joystick.y = -y / RANGE;
  };

  const release = () => {
    pointer.current = null;
    controls.joystick.x = 0;
    controls.joystick.y = 0;
    if (knob.current) knob.current.style.transform = "";
  };

  useEffect(() => release, []);

  return (
    <div
      aria-label="Joystick berjalan"
      className="pointer-events-auto grid size-28 touch-none place-items-center rounded-full border-4 border-white/60 bg-black/25 short:size-24"
      onPointerDown={(event) => {
        pointer.current = event.pointerId;
        event.currentTarget.setPointerCapture(event.pointerId);
        move(event);
      }}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    >
      <div ref={knob} className="size-12 rounded-full bg-[#fff6e0] shadow-lg" />
    </div>
  );
}
