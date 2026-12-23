"use client";

import type { ButtonHTMLAttributes } from "react";
import { playClick, unlockAudio } from "@/lib/audio";

type Variant = "primary" | "secondary" | "ghost" | "green";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-gradient-to-b from-[#ffb53d] to-[#f2761b] text-white border-[#a84a0a]",
  secondary: "bg-gradient-to-b from-[#fffaf0] to-[#ffe9bd] text-wood border-[#c79550]",
  green: "bg-gradient-to-b from-[#62c96b] to-[#2e9b4e] text-white border-[#1b6b33]",
  ghost: "bg-wood/10 text-wood border-wood/20",
};

export function Button({
  variant = "secondary",
  className = "",
  onClick,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      onClick={(event) => {
        unlockAudio();
        playClick();
        onClick?.(event);
      }}
      className={`game-button font-display ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}

export function IconButton({ label, className = "", onClick, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={(event) => {
        unlockAudio();
        playClick();
        onClick?.(event);
        // Keep Space from re-triggering this button while aiming.
        event.currentTarget.blur();
      }}
      className={`pointer-events-auto grid size-11 place-items-center rounded-2xl border-b-4 border-[#c79550] bg-[#fff6e0]/95 text-wood shadow-lg transition active:translate-y-0.5 active:border-b-2 ${className}`}
      {...props}
    />
  );
}
