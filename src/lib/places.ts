/**
 * The mountain: which lifts have books, and at which weights.
 *
 * A place has two names, because a plate has two names: 100 kg and 225 lb are both
 * "two plates a side". Every place here is a loading you can really build in both gyms.
 *
 * `kg` is the stable key of a place. For lifts done with your own body it is the weight
 * added (+) or taken away by a machine or band (-), and 0 means your own body, nothing else.
 */

export type Unit = "kg" | "lbs";

export type LiftId =
  | "squat"
  | "bench"
  | "deadlift"
  | "press"
  | "row"
  | "hip-thrust"
  | "dumbbell-bench"
  | "leg-press"
  | "pull-up"
  | "dip";

export type Place = { kg: number; lb: number };

export type Lift = {
  id: LiftId;
  name: string;
  /** What the number on the log means for this lift. */
  measure: "bar" | "hand" | "sled" | "body";
  places: readonly Place[];
  /** Above this a log is a slipped finger, not a lift (all-time records sit below it). */
  ceilingKg: number;
};

/** Lowest rung of a body-weight lift: help of an unknown or very large amount. */
export const WITH_HELP = -999;

/** Below the first place. Proves nothing, but may after someone corrects how they log dumbbells. */
export const NOWHERE = -9999;

const PLATES: readonly (readonly [kg: number, lb: number])[] = [
  [20, 45],
  [15, 35],
  [10, 25],
  [5, 10],
  [2.5, 5],
];

/** The pound plates a lifter would grab for the same stack of kilo plates. */
export function samePlatesInPounds(stackKg: number): number {
  let left = stackKg;
  let lb = 0;
  for (const [kg, inLb] of PLATES) {
    while (left >= kg) {
      left -= kg;
      lb += inLb;
    }
  }
  if (left !== 0) throw new Error(`${stackKg} kg cannot be built from plates`);
  return lb;
}

const range = (from: number, to: number, step: number) =>
  Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);

/** Closer together where people start, because the first kilos are the biggest steps. */
const bar = (top: number): Place[] =>
  [...range(20, 60, 5), ...range(70, top, 10)].map((kg) => ({
    kg,
    lb: 45 + 2 * samePlatesInPounds((kg - 20) / 2),
  }));

const sled = (top: number): Place[] =>
  range(40, top, 20).map((kg) => ({ kg, lb: 2 * samePlatesInPounds(kg / 2) }));

const DUMBBELLS: readonly Place[] = [
  [5, 10], [10, 20], [15, 35], [20, 45], [25, 55], [30, 65], [35, 75],
  [40, 90], [45, 100], [50, 110], [60, 130], [70, 155],
].map(([kg, lb]) => ({ kg: kg!, lb: lb! }));

const BODY: readonly Place[] = [
  { kg: WITH_HELP, lb: WITH_HELP },
  ...[60, 40, 20, 10].map((kg) => ({ kg: -kg, lb: -samePlatesInPounds(kg) })),
  { kg: 0, lb: 0 },
  ...[10, 20, 30, 40, 50, 60, 80, 100].map((kg) => ({ kg, lb: samePlatesInPounds(kg) })),
];

export const LIFTS: readonly Lift[] = [
  { id: "squat", name: "Squat", measure: "bar", places: bar(350), ceilingKg: 650 },
  { id: "bench", name: "Bench press", measure: "bar", places: bar(260), ceilingKg: 650 },
  { id: "deadlift", name: "Deadlift", measure: "bar", places: bar(380), ceilingKg: 600 },
  { id: "press", name: "Overhead press", measure: "bar", places: bar(150), ceilingKg: 300 },
  { id: "row", name: "Barbell row", measure: "bar", places: bar(200), ceilingKg: 400 },
  { id: "hip-thrust", name: "Hip thrust", measure: "bar", places: bar(300), ceilingKg: 700 },
  { id: "dumbbell-bench", name: "Dumbbell bench", measure: "hand", places: DUMBBELLS, ceilingKg: 125 },
  { id: "leg-press", name: "Leg press", measure: "sled", places: sled(400), ceilingKg: 1200 },
  { id: "pull-up", name: "Pull-up", measure: "body", places: BODY, ceilingKg: 220 },
  { id: "dip", name: "Dip", measure: "body", places: BODY, ceilingKg: 250 },
];

const BY_ID = new Map(LIFTS.map((l) => [l.id as string, l]));

export const findLift = (id: string): Lift | undefined => BY_ID.get(id);

export function findPlace(liftId: string, kg: number): { lift: Lift; place: Place } | undefined {
  const lift = findLift(liftId);
  const place = lift?.places.find((p) => p.kg === kg);
  return lift && place ? { lift, place } : undefined;
}

/** "100 kg", "225 lb", "Bodyweight", "+20 kg", "20 kg of help". */
export function placeName(lift: Lift, place: Place, unit: Unit): string {
  const n = unit === "kg" ? place.kg : place.lb;
  const u = unit === "kg" ? "kg" : "lb";
  if (lift.measure !== "body") return `${n} ${u}`;
  if (place.kg === WITH_HELP) return "With help";
  if (n === 0) return "Bodyweight";
  return n > 0 ? `+${n} ${u}` : `${-n} ${u} of help`;
}

const PLATE_NAMES: Record<number, string> = {
  20: "The empty bar",
  60: "One plate a side",
  100: "Two plates a side",
  140: "Three plates a side",
  180: "Four plates a side",
  220: "Five plates a side",
  260: "Six plates a side",
  300: "Seven plates a side",
  340: "Eight plates a side",
  380: "Nine plates a side",
};

/** What lifters call it, when they call it something. */
export function nickname(lift: Lift, place: Place): string | undefined {
  if (lift.measure === "bar") return PLATE_NAMES[place.kg];
  if (lift.measure === "hand") return "In each hand";
  if (lift.measure === "body" && place.kg === 0) return "Just you";
  return undefined;
}

/** Address of a place: /squat/100, /pull-up/bodyweight, /pull-up/minus-20 */
export function placeSlug(kg: number): string {
  if (kg === WITH_HELP) return "with-help";
  if (kg === 0) return "bodyweight";
  return kg < 0 ? `minus-${-kg}` : String(kg);
}

export function placeFromSlug(liftId: string, slug: string) {
  const lift = findLift(liftId);
  const place = lift?.places.find((p) => placeSlug(p.kg) === slug);
  return lift && place ? { lift, place } : undefined;
}
