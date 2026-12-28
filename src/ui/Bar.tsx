/** A loaded barbell, from one 3D scene (art/bar.py). The bar never changes size. Plates are pictures that slide along its sleeves. */
const THICK: Record<number, number> = { 20: 0.56, 10: 0.44 }, COLLAR = 2.72, YAW = Math.cos((24 * Math.PI) / 180);
export const loading = (kg: number): number[] => { let side = (kg - 20) / 2; const on: number[] = []; for (const p of [20, 10]) while (side >= p) { side -= p; on.push(p); } return on; };

/** `stops` are all the weights this bar will ever show, so every plate it needs is already waiting beside it. `was` is the weight before this one. */
export function Bar({ kg, was = kg, stops = [kg] }: { kg: number; was?: number; stops?: number[] }) {
  const now = loading(kg), before = loading(was);
  const all = [...new Set(stops.flatMap((s) => loading(s).map((p, slot) => `${slot}-${p}`)))].map((k) => k.split("-").map(Number) as [number, number]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const disc = (slot: number, p: number, side: "left" | "right") => {
    const on = now[slot] === p, inner = COLLAR + slot * THICK[20]!;
    // Where the side of the plate we can see sits along the bar. On the left that is the side against the collar.
    const face = side === "right" ? inner + THICK[p]! : -inner;
    const swap = on && before[slot] !== undefined && before[slot] !== p;
    return (
      <i key={`${side}${slot}-${p}`} className="disc" data-side={side} data-on={on || undefined} data-swap={swap || undefined} style={{ "--face": (face * YAW).toFixed(3), "--slot": slot } as React.CSSProperties}>
        <img className="disc-plate" src={`/art/disc-${p}.webp`} width={396} height={684} alt="" draggable={false} />
        <img className="disc-sleeve" src={side === "right" ? "/art/bar.webp" : "/art/bar-left.webp"} width={1800} height={162} alt="" draggable={false} />
      </i>);
  };
  // We stand a little to the right, so whatever is further right is nearer and drawn later.
  return (
    <div className="bar" aria-hidden="true" data-beat={stops.length > 1 && kg !== was ? (stops.indexOf(kg) % 2 ? "a" : "b") : undefined}>
      <img className="bar-steel" src="/art/bar-left.webp" width={1800} height={162} alt="" draggable={false} />
      {[...all].reverse().map(([slot, p]) => disc(slot, p, "left"))}
      <img className="bar-steel" src="/art/bar.webp" width={1800} height={162} alt="" draggable={false} />
      {all.map(([slot, p]) => disc(slot, p, "right"))}
    </div>
  );
}
