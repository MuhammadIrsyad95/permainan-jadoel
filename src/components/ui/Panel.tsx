"use client";

import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { IconButton } from "./Button";

export function Panel({
  title,
  onBack,
  children,
  side = false,
  footer,
}: {
  /** Pinned below the scrolling content, so the main action is always reachable. */
  footer?: ReactNode;
  title: string;
  onBack: () => void;
  children: ReactNode;
  /** Dock to the right (or bottom in portrait) so the 3D character stays visible. */
  side?: boolean;
}) {
  return (
    <div
      className={`safe-area absolute inset-0 flex p-3 sm:p-6 ${
        side ? "items-end justify-center landscape:items-center landscape:justify-end" : "items-center justify-center bg-black/20"
      }`}
    >
      <section
        className={`animate-rise flex w-full flex-col overflow-hidden rounded-3xl border-4 border-[#c79550] bg-cream shadow-2xl ${
          side ? "max-h-[55%] max-w-md landscape:max-h-full landscape:max-w-[min(26rem,55vw)]" : "max-h-full max-w-3xl"
        }`}
      >
        <header className="flex items-center gap-3 bg-gradient-to-b from-[#8a5a34] to-[#6d4124] px-4 py-2 sm:py-3">
          <IconButton label="Kembali" onClick={onBack}>
            <ArrowLeft className="size-5" />
          </IconButton>
          <h2 className="font-display text-xl tracking-wide text-[#fff3d6] sm:text-2xl">{title}</h2>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">{children}</div>
        {footer && <footer className="border-t-2 border-[#e0c28c] bg-[#fff0cc] px-4 py-2 sm:px-5 sm:py-3">{footer}</footer>}
      </section>
    </div>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={`flex-1 rounded-xl border-2 px-3 py-2 text-sm font-extrabold whitespace-nowrap transition ${
            option.value === value
              ? "border-[#a84a0a] bg-[#f58a21] text-white shadow"
              : "border-[#e0c28c] bg-white/70 text-wood hover:bg-white"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
