import type { CSSProperties } from "react";
import { placeName, type Lift, type Place, type Unit } from "@/lib/places";

/** One plate lying flat, seen from a little above. Units are a 360-wide drawing. */
export const isLandmark = (lift: Lift, p: Place) =>
  lift.measure === "body" ? p.kg === 0 : lift.measure === "bar" ? p.kg === 20 || (p.kg - 20) % 40 === 0 : lift.measure === "hand" ? p.kg % 20 === 0 : p.kg % 100 === 0;

/** Wide at the bottom, narrow at the top, and never quite straight: somebody stacked this by hand. */
export function shapeOf(i: number, count: number, landmark: boolean) {
  const t = count > 1 ? i / (count - 1) : 0;
  const wobble = Math.sin(i * 12.9898) * 43758.5453;
  const jitter = (wobble - Math.floor(wobble)) * 2 - 1;
  return { rx: Math.round(166 - 88 * t ** 0.9 + (landmark ? 5 : 0)), dx: Math.round(jitter * 6), h: landmark ? 45 : 33 };
}

export function Plate({ lift, place, unit, index, count, fog = 0, top = false, note }: {
  lift: Lift; place: Place; unit: Unit; index: number; count: number; fog?: number; top?: boolean; note?: string;
}) {
  const landmark = isLandmark(lift, place);
  const { rx, dx, h } = shapeOf(index, count, landmark);
  const ry = Math.round(rx * 0.135);
  const c = 180 + dx;
  const id = `${lift.id}${place.kg}`;
  const side = `M${c - rx} ${ry} A${rx} ${ry} 0 0 0 ${c + rx} ${ry} V${ry + h} A${rx} ${ry} 0 0 1 ${c - rx} ${ry + h} Z`;
  const size = landmark ? 25 : 16;
  const line = ry + h / 2 + size * 0.36;
  const label = placeName(lift, place, unit);
  return (
    <svg className={fog ? "plate unreached" : "plate"} viewBox={`0 0 360 ${h + ry * 2 + 1}`} aria-hidden="true" focusable="false" style={{ "--fog": fog, "--ry": ry } as CSSProperties}>
      <path className="plate-fog" d={side} />
      <ellipse className="plate-fog-top" cx={c} cy={ry} rx={rx} ry={ry} />
      <g className="plate-iron">
        <path d={side} fill="url(#iron-side)" />
        <path d={side} fill="url(#grain)" />
        <path d={`M${c - rx + 1} ${ry + h - 1.5} A${rx} ${ry} 0 0 0 ${c + rx - 1} ${ry + h - 1.5}`} fill="none" stroke="#000" strokeOpacity=".45" strokeWidth="2.4" />
        <ellipse cx={c} cy={ry} rx={rx} ry={ry} fill="url(#iron-top)" />
        <path d={`M${c - rx + 1} ${ry + 0.8} A${rx} ${ry} 0 0 0 ${c + rx - 1} ${ry + 0.8}`} fill="none" stroke="url(#iron-edge)" strokeWidth="1.8" />
        {top && <>
          <ellipse cx={c} cy={ry} rx={rx * 0.8} ry={ry * 0.8} fill="none" stroke="#0c0f11" strokeOpacity=".5" strokeWidth="1.6" />
          <ellipse cx={c} cy={ry + 1} rx={rx * 0.8} ry={ry * 0.8} fill="none" stroke="#fff" strokeOpacity=".16" strokeWidth="1" />
          <ellipse cx={c} cy={ry} rx={rx * 0.32} ry={ry * 0.32} fill="#3a4349" />
          <ellipse cx={c} cy={ry} rx={rx * 0.15} ry={ry * 0.17} fill="#07090a" />
        </>}
      </g>
      <path id={id} d={`M${c - rx} ${line} A${rx} ${ry} 0 0 0 ${c + rx} ${line}`} fill="none" />
      <text className={landmark ? "plate-name big" : "plate-name"} fontSize={size}><textPath href={`#${id}`} startOffset="50%" textAnchor="middle">{label}</textPath></text>
      {note && rx > 78 && <text className="plate-chalk" fontSize={landmark ? 19 : 16}><textPath href={`#${id}`} startOffset="80%" textAnchor="middle">{note}</textPath></text>}
    </svg>
  );
}

/** Paint shared by every drawing on the page. */
export const Paint = () => (
  <svg width="0" height="0" className="paint" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="iron-side" x1="0" x2="1">
        <stop offset="0" stopColor="#14181b" /><stop offset=".12" stopColor="#2a3136" /><stop offset=".27" stopColor="#566169" />
        <stop offset=".42" stopColor="#3a434a" /><stop offset=".75" stopColor="#1f2529" /><stop offset="1" stopColor="#0d1012" />
      </linearGradient>
      <linearGradient id="iron-top" x1="0" x2="1" y1="0" y2="1">
        <stop offset="0" stopColor="#87939a" /><stop offset=".45" stopColor="#59646b" /><stop offset="1" stopColor="#30383d" />
      </linearGradient>
      <linearGradient id="iron-edge" x1="0" x2="1">
        <stop offset="0" stopColor="#8d989e" stopOpacity=".2" /><stop offset=".27" stopColor="#e6ecee" stopOpacity=".95" /><stop offset=".7" stopColor="#8d989e" stopOpacity=".35" /><stop offset="1" stopColor="#8d989e" stopOpacity=".05" />
      </linearGradient>
      <pattern id="grain" width="160" height="160" patternUnits="userSpaceOnUse"><image href="/grain.png" width="160" height="160" /></pattern>
      <radialGradient id="stone" cx=".36" cy=".3" r=".85">
        <stop offset="0" stopColor="#d9d6cd" /><stop offset=".5" stopColor="#b3afa4" /><stop offset="1" stopColor="#77746b" />
      </radialGradient>
    </defs>
  </svg>
);
