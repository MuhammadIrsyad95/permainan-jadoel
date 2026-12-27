/**
 * INYIAK HARIMAU's name and mark. The mark is a stand-in drawn here (three claw strokes over a tiger's eye),
 * until there is proper logo and cover art.
 */
export function InyiakMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <circle cx="32" cy="32" r="30" fill="#140c06" stroke="#f2761b" strokeWidth="2.5" />
      <path d="M10 33c10-13 34-13 44 0-10 12-34 12-44 0Z" fill="#ffb53d" />
      <ellipse cx="32" cy="33" rx="3.4" ry="9" fill="#140c06" />
      <path d="M20 9c6 14 6 30-2 45M32 7c6 16 6 34-2 50M44 9c6 14 6 30-2 45" fill="none" stroke="#fff3d6" strokeWidth="2.6" strokeLinecap="round" opacity="0.85" />
    </svg>
  );
}

/** The title, stacked, for covers and menus. Size is set by the font size of `className`. */
export function InyiakTitle({ className = "" }: { className?: string }) {
  return (
    <span className={`font-display block leading-[0.88] tracking-[0.04em] uppercase drop-shadow-[0_4px_18px_rgb(0_0_0/0.8)] ${className}`}>
      <span className="block text-white">Inyiak</span>
      <span className="block bg-gradient-to-b from-[#ffe08a] via-[#ff9d2e] to-[#b8430a] bg-clip-text text-transparent">Harimau</span>
    </span>
  );
}
