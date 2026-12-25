import { nickname, placeName, type Lift, type Place, type Unit } from "@/lib/places";

/** The plates are 3D renders (see art/). Seven widths and three kinds, all from one camera, so any plate sits on any other. */
export type Kind = "iron" | "rubber" | "block";
const RADIUS = [180, 165, 150, 135, 120, 105, 95];
const HEIGHT: Record<Kind, number> = { iron: 44.4, rubber: 44.4, block: 59.9 };
const TILT = 0.2588;

export const isLandmark = (lift: Lift, place: Place) => Boolean(nickname(lift, place));
export const shape = (kind: Kind, size: number, dx = 0) => ({ kind, size, dx, r: RADIUS[size]!, h: HEIGHT[kind] });
/** Wide at the bottom, narrow at the top, and never quite straight. The same place always looks the same. */
export function shapeOf(i: number, count: number, landmark: boolean) {
  const size = Math.max(0, 6 - Math.floor((count - 1 - i) * Math.max(0.55, 6 / Math.max(count - 1, 6))));
  return shape(landmark ? "block" : i % 2 ? "iron" : "rubber", size, i === 0 ? 0 : Math.round(Math.sin(i * 12.9898) * 7));
}
export type Shape = ReturnType<typeof shape>;
export const seat = (s: Shape, i: number) => ({ "--h": s.h, "--r": s.r, "--dx": s.dx, zIndex: i + 1 }) as React.CSSProperties;

/** `mist` keeps a pale copy on top that clears when the place is reached. Leave it out where there never was any. */
export function Plate({ s, label, note, mist, eager = false }: { s: Shape; label?: string; note?: string; mist?: boolean; eager?: boolean }) {
  const arc = `arc-${s.kind}-${s.size}`, big = s.kind === "block", size = big ? 27 : 20, ry = s.r * TILT;
  return (
    <span className="plate" data-mist={mist || undefined}>
      <img src={`/art/${s.kind}-${s.size}.webp`} width={1120} height={440} alt="" draggable={false} decoding="async" loading={eager ? "eager" : "lazy"} />
      {mist !== undefined && <img className="mist" src={`/art/mist-${s.kind}-${s.size}.webp`} width={1120} height={440} alt="" draggable={false} decoding="async" loading="lazy" />}
      {label && <svg viewBox="0 0 373.33 146.67" aria-hidden="true" focusable="false">
        <path id={arc} d={`M${186.67 - s.r} ${73.3 + size * 0.35}A${s.r} ${ry} 0 0 0 ${186.67 + s.r} ${73.3 + size * 0.35}`} fill="none" />
        <text className="plate-name" fontSize={size}><textPath href={`#${arc}`} startOffset="50%" textAnchor="middle">{label}</textPath></text>
        {note && <text className="plate-note" fontSize="17"><textPath href={`#${arc}`} startOffset="74%" textAnchor="middle">{note}</textPath></text>}
      </svg>}
    </span>
  );
}
export const labelOf = (lift: Lift, place: Place, unit: Unit) => placeName(lift, place, unit);
