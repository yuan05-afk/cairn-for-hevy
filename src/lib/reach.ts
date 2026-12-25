/**
 * "You reached this weight": the one rule everything else depends on.
 *
 *  1. The set has at least one finished rep. A logged set with 0 reps is a miss.
 *  2. The number on the log is at least the weight of the place. Standing on 100 means
 *     you have been past 60.
 *  3. Every kind of set counts: warm-up, working, drop set, and "failure", which in Hevy
 *     means the set was taken to failure, not that the lift failed. If the weight moved,
 *     you were there.
 *  4. Exercises are recognised by Hevy's id, never by name: names change with the
 *     person's language, and anyone can name a custom exercise "Squat (Barbell)".
 *  5. When the log is unclear we claim less, never more.
 */
import { findLift, LIFTS, NOWHERE, WITH_HELP, type Lift, type LiftId, type Unit } from "./places";

/** The parts of Hevy's workout format this rule reads. */
export type HevySet = { type?: string | null; weight_kg?: number | null; reps?: number | null };
export type HevyExercise = { exercise_template_id?: string | null; sets?: HevySet[] | null };
export type HevyWorkout = {
  id: string;
  start_time?: string | null;
  updated_at?: string | null;
  exercises?: HevyExercise[] | null;
};

export type Prefs = {
  unit: Unit;
  /** Hevy stores one number for a pair of dumbbells and does not say which it is. */
  dumbbells: "each" | "both";
};

export type Mark = { lift: LiftId; place: number; loadKg: number };

/** How to read the weight column of an exercise. */
type Reading =
  | "load" // the weight lifted
  | "added" // weight hung from the body
  | "body" // no weight column at all
  | "assist" // weight taken away by a machine
  | "help"; // helped by a band, amount unknown

const EXERCISES: Record<string, { lift: LiftId; read: Reading }> = {
  D04AC939: { lift: "squat", read: "load" }, // Squat (Barbell)
  CE1054CE: { lift: "squat", read: "load" }, // Pause Squat (Barbell)

  "79D0BB3A": { lift: "bench", read: "load" }, // Bench Press (Barbell)
  "35B51B87": { lift: "bench", read: "load" }, // Bench Press - Close Grip (Barbell)
  E644F828: { lift: "bench", read: "load" }, // Bench Press - Wide Grip (Barbell)
  "867AC3B6": { lift: "bench", read: "load" }, // Feet Up Bench Press (Barbell)

  C6272009: { lift: "deadlift", read: "load" }, // Deadlift (Barbell)
  D20D7BBE: { lift: "deadlift", read: "load" }, // Sumo Deadlift

  "7B8D84E8": { lift: "press", read: "load" }, // Overhead Press (Barbell)
  "073032BB": { lift: "press", read: "load" }, // Standing Military Press (Barbell)

  "55E6546F": { lift: "row", read: "load" }, // Bent Over Row (Barbell)
  "018ADC12": { lift: "row", read: "load" }, // Pendlay Row (Barbell)

  D57C2EC7: { lift: "hip-thrust", read: "load" }, // Hip Thrust (Barbell)
  "3601968B": { lift: "dumbbell-bench", read: "load" }, // Bench Press (Dumbbell)

  C7973E0E: { lift: "leg-press", read: "load" }, // Leg Press (Machine)
  "0EB695C9": { lift: "leg-press", read: "load" }, // Leg Press Horizontal (Machine)

  "1B2B1E7C": { lift: "pull-up", read: "body" }, // Pull Up
  "29083183": { lift: "pull-up", read: "body" }, // Chin Up
  "7C50F118": { lift: "pull-up", read: "body" }, // Wide Pull Up
  "729237D1": { lift: "pull-up", read: "added" }, // Pull Up (Weighted)
  "023943F1": { lift: "pull-up", read: "added" }, // Chin Up (Weighted)
  "2C37EC5E": { lift: "pull-up", read: "assist" }, // Pull Up (Assisted)
  D23C609B: { lift: "pull-up", read: "assist" }, // Chin Up (Assisted)
  "56808FD2": { lift: "pull-up", read: "help" }, // Pull Up (Band)

  "6FCD7755": { lift: "dip", read: "body" }, // Chest Dip
  "28BB4A95": { lift: "dip", read: "body" }, // Triceps Dip
  "29472BE1": { lift: "dip", read: "added" }, // Chest Dip (Weighted)
  "10347BAC": { lift: "dip", read: "added" }, // Triceps Dip (Weighted)
  E9E4089F: { lift: "dip", read: "assist" }, // Chest Dip (Assisted)
  "4B4BF8C2": { lift: "dip", read: "assist" }, // Triceps Dip (Assisted)
};

const KG_PER_LB = 0.45359237;
/** Room for rounding in lb to kg conversion. Smaller than half of the smallest plate. */
const ROUNDING_KG = 0.25;
/** The same loading typed in kilos by someone whose app is set to pounds. */
const EXACT_KG = 0.05;

const isNumber = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

/** The load of one set as the log states it, or undefined if nothing was lifted. */
export function loadOf(read: Reading, set: HevySet): number | undefined {
  if (!isNumber(set.reps) || set.reps < 1) return undefined;
  const w = set.weight_kg;
  if (isNumber(w) && w < 0) return undefined;
  switch (read) {
    case "load":
      return isNumber(w) && w > 0 ? w : undefined;
    case "added":
      return isNumber(w) ? w : 0;
    case "body":
      return 0;
    case "assist":
      // No number means some help of unknown size, not zero help.
      return isNumber(w) && w > 0 ? -w : WITH_HELP;
    case "help":
      return WITH_HELP;
  }
}

/** The highest place a load reaches, or undefined if it is below the first one. */
export function placeReached(lift: Lift, loadKg: number, prefs: Prefs): number | undefined {
  if (loadKg === WITH_HELP) return lift.measure === "body" ? WITH_HELP : undefined;
  if (loadKg > lift.ceilingKg) return undefined;
  const load = lift.measure === "hand" && prefs.dumbbells === "both" ? loadKg / 2 : loadKg;

  let best: number | undefined;
  for (const place of lift.places) {
    const needed = prefs.unit === "kg" ? place.kg : place.lb * KG_PER_LB;
    const reached =
      place.kg === WITH_HELP ||
      load >= needed - ROUNDING_KG ||
      Math.abs(load - place.kg) <= EXACT_KG;
    if (reached) best = place.kg;
  }
  return best;
}

/** The highest place per lift that one workout proves. */
export function marksOf(workout: HevyWorkout, prefs: Prefs): Mark[] {
  const best = new Map<LiftId, Mark>();
  for (const exercise of workout.exercises ?? []) {
    const known = EXERCISES[(exercise?.exercise_template_id ?? "").toUpperCase()];
    if (!known) continue;
    const lift = findLift(known.lift)!;
    for (const set of exercise.sets ?? []) {
      const loadKg = set ? loadOf(known.read, set) : undefined;
      if (loadKg === undefined) continue;
      const place = placeReached(lift, loadKg, prefs) ?? (lift.measure === "hand" ? NOWHERE : undefined);
      if (place === undefined) continue;
      const have = best.get(lift.id);
      if (!have || place > have.place || (place === have.place && loadKg > have.loadKg)) {
        best.set(lift.id, { lift: lift.id, place, loadKg });
      }
    }
  }
  return [...best.values()];
}

/** How many places someone standing at `highest` has been to on this lift. */
export const placesUpTo = (lift: Lift, highest: number | undefined): number =>
  highest === undefined ? 0 : lift.places.filter((p) => p.kg <= highest).length;

export const totalPlaces = (highest: Partial<Record<LiftId, number>>): number =>
  LIFTS.reduce((n, lift) => n + placesUpTo(lift, highest[lift.id]), 0);
