/**
 * INYIAK HARIMAU's logo and icon. Until the artwork is there (config/inyiakArt), both are plain stand-ins drawn
 * here: not the game's final identity.
 */
/* eslint-disable @next/next/no-img-element -- small, already compressed files */
import { INYIAK_ART } from "@/config/inyiakArt";

export function InyiakMark({ className = "" }: { className?: string }) {
  const { icon } = INYIAK_ART;
  if (icon) return <img src={icon.src} width={icon.width} height={icon.height} alt="" className={`rounded-[22%] ${className}`} />;
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <circle cx="32" cy="32" r="30" fill="#140c06" stroke="#f2761b" strokeWidth="2.5" />
      <path d="M10 33c10-13 34-13 44 0-10 12-34 12-44 0Z" fill="#ffb53d" />
      <ellipse cx="32" cy="33" rx="3.4" ry="9" fill="#140c06" />
      <path d="M20 9c6 14 6 30-2 45M32 7c6 16 6 34-2 50M44 9c6 14 6 30-2 45" fill="none" stroke="#fff3d6" strokeWidth="2.6" strokeLinecap="round" opacity="0.85" />
    </svg>
  );
}

/** The logo, or the stacked title. Size is set by the font size of `className`. */
export function InyiakTitle({ className = "" }: { className?: string }) {
  const { logo } = INYIAK_ART;
  if (logo)
    return (
      <span className={`block ${className}`}>
        <img src={logo.src} width={logo.width} height={logo.height} alt="Inyiak Harimau" className="h-[2.1em] w-auto max-w-full object-contain object-left drop-shadow-[0_4px_18px_rgb(0_0_0/0.8)]" />
      </span>
    );
  return (
    <span className={`font-display block leading-[0.88] tracking-[0.04em] uppercase drop-shadow-[0_4px_18px_rgb(0_0_0/0.8)] ${className}`}>
      <span className="block text-white">Inyiak</span>
      <span className="block bg-gradient-to-b from-[#ffe08a] via-[#ff9d2e] to-[#b8430a] bg-clip-text text-transparent">Harimau</span>
    </span>
  );
}
