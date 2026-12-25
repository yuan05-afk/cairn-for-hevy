/** A loaded barbell. The plates are the same renders, stood on their edge. */
import { shape, type Shape } from "./Plate";

const DISCS: Record<number, Shape> = { 20: shape("block", 1), 10: shape("rubber", 4), 5: shape("iron", 6) };
export const loading = (kg: number): number[] => { let side = (kg - 20) / 2; const on: number[] = []; for (const p of [20, 10, 5]) while (side >= p) { side -= p; on.push(p); } return on; };

export function Bar({ kg, still = false }: { kg: number; still?: boolean }) {
  const on = loading(kg);
  const disc = (p: number, i: number, side: "left" | "right", z: number) => {
    const s = DISCS[p]!;
    return <i key={`${side}${i}-${p}`} className="disc" data-side={side} data-still={still || undefined} style={{ "--h": s.h, "--i": i, zIndex: z } as React.CSSProperties}><img src={`/art/${s.kind}-${s.size}.webp`} width={1120} height={440} alt="" draggable={false} /></i>;
  };
  // We stand a little to the right, so whatever is further right is nearer and drawn later.
  return (
    <div className="bar" aria-hidden="true">
      <i className="sleeve" style={{ zIndex: 1 }} />
      {[...on].reverse().map((p, k) => disc(p, on.length - 1 - k, "left", 2 + k))}
      <i className="collar" style={{ zIndex: 10 }} /><i className="shaft" style={{ zIndex: 9 }} /><i className="collar" style={{ zIndex: 11 }} />
      {on.map((p, k) => disc(p, k, "right", 12 + k))}
      <i className="sleeve near" style={{ zIndex: 20 }} />
    </div>
  );
}
