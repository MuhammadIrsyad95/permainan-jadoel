/** The drawing both maps share: north up, in world metres. */
import { memo } from "react";
import { BRIDGE, CLIFF, RIVER, ROADS } from "@/config/guguak";
import { FIELD, HOMES, MOSQUE, PLAZA, SCHOOL } from "@/shared/kampung/places";
import { corners } from "@/shared/kampung/shapes";
import { PONDS, SAWAH } from "@/shared/kampung/world";

export const line = (points: readonly (readonly [number, number])[]) => `M${points.map((p) => p.join(" ")).join("L")}`;
const HOUSES = [...HOMES.map((h) => h.rect), ...SCHOOL].map((r) => line(corners(r)) + "Z").join("");

export const MapArt = memo(function MapArt() {
  return (
    <>
      {SAWAH.map((p, i) => (
        <rect key={i} x={p.x - p.w / 2} y={p.z - p.d / 2} width={p.w} height={p.d} fill="#b7cc6a" />
      ))}
      {PONDS.map((p, i) => (
        <rect key={i} x={p.x - p.w / 2} y={p.z - p.d / 2} width={p.w} height={p.d} fill="#5b9fc4" />
      ))}
      <rect x={FIELD.x - FIELD.w / 2} y={FIELD.z - FIELD.d / 2} width={FIELD.w} height={FIELD.d} fill="#8fc258" stroke="white" />
      <rect x={PLAZA.x - PLAZA.w / 2} y={PLAZA.z - PLAZA.d / 2} width={PLAZA.w} height={PLAZA.d} fill="#d9cfb4" />
      {RIVER.map((points, i) => (
        <path key={i} d={line(points)} fill="none" stroke="#5b9fc4" strokeWidth={16} strokeLinejoin="round" />
      ))}
      <path d={line(CLIFF)} fill="none" stroke="#8a6d52" strokeWidth={5} strokeDasharray="9 6" />
      <path d={HOUSES} fill="#b9896b" />
      {ROADS.map(([width, points], i) => (
        <path key={i} d={line(points)} fill="none" stroke="white" strokeWidth={width * 1.7} strokeLinecap="round" strokeLinejoin="round" />
      ))}
      <path d={line(BRIDGE)} fill="none" stroke="#c94a3a" strokeWidth={5} strokeDasharray="6 2" />
      <circle cx={MOSQUE[0]} cy={MOSQUE[1]} r={13} fill="#d3dade" stroke="#1b5e20" strokeWidth={3} />
    </>
  );
});
