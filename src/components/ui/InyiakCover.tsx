/** The game's cover, filling its parent: the portrait picture on an upright screen, the landscape one otherwise. */
import Image from "next/image";
import { INYIAK_ART } from "@/config/inyiakArt";

/** Shown until there is cover art: the village as the game draws it. */
const STAND_IN = "/games/kampung-hero.jpg";

export function InyiakCover({ className = "" }: { className?: string }) {
  const { coverLandscape: wide, coverPortrait: tall } = INYIAK_ART;
  if (!wide && !tall)
    return <Image src={STAND_IN} alt="" fill loading="eager" fetchPriority="high" sizes="(min-width: 1152px) 1104px, 180vw" className={`object-cover brightness-[0.8] contrast-[1.15] saturate-[1.1] ${className}`} />;
  return (
    <picture>
      {tall && <source media="(orientation: portrait)" srcSet={tall.src} />}
      {/* eslint-disable-next-line @next/next/no-img-element -- already sized and compressed; next/image cannot swap crops */}
      <img src={wide?.src ?? STAND_IN} alt="" fetchPriority="high" className={`absolute inset-0 size-full object-cover object-[70%_30%] portrait:object-top ${className}`} />
    </picture>
  );
}
