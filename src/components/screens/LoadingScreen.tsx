"use client";

const MARBLES = ["#4fd1ff", "#e53935", "#43a047", "#ffb300"];

export function LoadingScreen({ done }: { done: boolean }) {
  return (
    <div
      aria-hidden={done}
      className={`absolute inset-0 z-50 flex flex-col items-center justify-center gap-5 bg-gradient-to-b from-[#6fb1ee] via-[#ffd9a0] to-[#c2915c] transition-opacity duration-700 ${
        done ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <div className="text-center">
        <p className="logo-small font-display">PERMAINAN</p>
        <p className="logo-big font-display">JADOEL</p>
      </div>
      <div className="flex gap-3">
        {MARBLES.map((color, i) => (
          <span
            key={color}
            className="size-6 animate-bounce rounded-full shadow-[inset_-4px_-5px_8px_rgba(0,0,0,.35)]"
            style={{ background: color, animationDelay: `${i * 0.12}s` }}
          />
        ))}
      </div>
      <p className="font-display text-wood">Menyiapkan lapangan kampung…</p>
    </div>
  );
}
