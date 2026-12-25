import { describe, expect, it } from "vitest";
import { findLift, LIFTS, NOWHERE, placeFromSlug, placeName, placeSlug, WITH_HELP } from "@/lib/places";
import { loadOf, marksOf, placeReached, totalPlaces, type HevySet, type Prefs } from "@/lib/reach";

const KG: Prefs = { unit: "kg", dumbbells: "each" };
const LB: Prefs = { unit: "lbs", dumbbells: "each" };
const lb = (n: number) => n * 0.45359237;

/** A workout in the format of https://developers.hevy.com/openapi.json */
const workout = (template: string, sets: HevySet[], title = "Bench Press (Barbell)") => ({
  id: "b459cba5-cd6d-463c-abd6-54f8eafcadcb",
  title: "Morning Workout",
  routine_id: null,
  description: null,
  start_time: "2026-12-20T07:00:00Z",
  end_time: "2026-12-20T08:00:00Z",
  updated_at: "2026-12-20T08:00:00Z",
  created_at: "2026-12-20T08:00:00Z",
  exercises: [{
    index: 0, title, pinned_notes: [], exercise_template_id: template, superset_id: null,
    sets: sets.map((s, index) => ({
      index, type: "normal", distance_meters: null, duration_seconds: null, rpe: null, custom_metric: null, ...s,
    })),
  }],
});
const BENCH = "79D0BB3A", SQUAT = "D04AC939", DB = "3601968B";
const PULL = "1B2B1E7C", PULL_W = "729237D1", PULL_A = "2C37EC5E", PULL_BAND = "56808FD2";
const top = (t: string, sets: HevySet[], p = KG) => marksOf(workout(t, sets), p)[0]?.place;

describe("the ladder", () => {
  it("climbs, has no repeats, and every place is a real loading in both units", () => {
    for (const lift of LIFTS) {
      const kg = lift.places.map((p) => p.kg), pounds = lift.places.map((p) => p.lb);
      expect(kg).toEqual([...new Set(kg)].sort((a, b) => a - b));
      expect(pounds).toEqual([...new Set(pounds)].sort((a, b) => a - b));
      for (const p of lift.places) if (p.kg !== WITH_HELP) expect(p.lb % 5 === 0).toBe(true);
    }
  });
  it("calls the famous plates by the names lifters use", () => {
    const squat = findLift("squat")!;
    const pairs = Object.fromEntries(squat.places.map((p) => [p.kg, p.lb]));
    expect(pairs).toMatchObject({ 20: 45, 40: 95, 60: 135, 80: 185, 100: 225, 120: 275, 140: 315, 180: 405, 220: 495 });
  });
  it("keeps pound and kilo loadings within a few kilos of each other", () => {
    // The widest honest gap at the bottom is 40 kg and 95 lb: a pair of 10 kg or 25 lb plates, 3.09 kg apart.
    // Higher up, 10 kg against 25 lb plates keep the two names within 6% (leg press, 60 kg and 140 lb).
    for (const lift of LIFTS) for (const p of lift.places) {
      if (p.kg === WITH_HELP) continue;
      expect(Math.abs(lb(p.lb) - p.kg)).toBeLessThanOrEqual(Math.max(3.1, Math.abs(p.kg) * 0.06));
    }
  });
  it("gives every place an address that leads back to it", () => {
    for (const lift of LIFTS) for (const p of lift.places)
      expect(placeFromSlug(lift.id, placeSlug(p.kg))?.place).toEqual(p);
    expect(placeFromSlug("bench", "101")).toBeUndefined();
    expect(placeFromSlug("__proto__", "100")).toBeUndefined();
  });
  it("names places in the person's unit", () => {
    const pull = findLift("pull-up")!, at = (kg: number) => pull.places.find((p) => p.kg === kg)!;
    expect(placeName(pull, at(0), "kg")).toBe("Bodyweight");
    expect(placeName(pull, at(20), "lbs")).toBe("+45 lb");
    expect(placeName(pull, at(-20), "kg")).toBe("20 kg of help");
    expect(placeName(pull, at(WITH_HELP), "kg")).toBe("With help");
  });
});

describe("which sets count", () => {
  it.each(["warmup", "normal", "dropset", "failure"])("a %s set with a finished rep counts", (type) => {
    expect(top(BENCH, [{ type, weight_kg: 100, reps: 1 }])).toBe(100);
  });
  it("a set type Hevy adds later still counts if the weight moved", () => {
    expect(top(BENCH, [{ type: "amrap", weight_kg: 100, reps: 3 }])).toBe(100);
  });
  it.each([0, null, undefined, -1, NaN, 0.5])("reps %s is a miss", (reps) => {
    expect(top(BENCH, [{ weight_kg: 100, reps }])).toBeUndefined();
  });
  it("a missed top set leaves you where the last good set was", () => {
    expect(top(BENCH, [{ weight_kg: 90, reps: 3 }, { type: "failure", weight_kg: 100, reps: 0 }])).toBe(90);
  });
  it.each([null, undefined, 0, -100, NaN, Infinity])("weight %s on a barbell claims nothing", (weight_kg) => {
    expect(top(BENCH, [{ weight_kg, reps: 5 }])).toBeUndefined();
  });
  it("a slipped finger does not open the whole mountain", () => {
    expect(top(BENCH, [{ weight_kg: 1000, reps: 5 }, { weight_kg: 80, reps: 5 }])).toBe(80);
  });
  it("the world's strongest lifts are not treated as typos", () => {
    expect(top(SQUAT, [{ weight_kg: 477, reps: 1 }])).toBe(350);
    expect(top("C6272009", [{ weight_kg: 510, reps: 1 }])).toBe(380);
  });
});

describe("kilos", () => {
  it.each([[19.7, undefined], [19.8, 20], [20, 20], [99.7, 90], [100, 100], [102.5, 100], [109.9, 110], [57.5, 55]])(
    "%s kg stands at %s", (weight_kg, place) => expect(top(BENCH, [{ weight_kg, reps: 1 }])).toBe(place));
});

describe("pounds", () => {
  it("225 lb is two plates however Hevy rounds it", () => {
    for (const w of [lb(225), 102.06, 102.05, 102.1, 102]) expect(top(BENCH, [{ weight_kg: w, reps: 1 }], LB)).toBe(100);
  });
  it("220 lb is not 225 lb", () => {
    expect(top(BENCH, [{ weight_kg: lb(220), reps: 1 }], LB)).toBe(90);
  });
  it("two kilo plates a side count for someone whose app is in pounds", () => {
    expect(top(BENCH, [{ weight_kg: 100, reps: 1 }], LB)).toBe(100);
  });
  it("every place opens with exactly its own pound or kilo loading, and not 5 lb earlier", () => {
    for (const lift of LIFTS) for (const [i, p] of lift.places.entries()) {
      if (p.kg === WITH_HELP) continue;
      expect(placeReached(lift, lb(p.lb), LB)).toBe(p.kg);
      expect(placeReached(lift, p.kg, KG)).toBe(p.kg);
      expect(placeReached(lift, lb(p.lb - 5), LB)).toBe(lift.places[i - 1]?.kg);
    }
  });
});

describe("dumbbells", () => {
  it("reads the number as one hand unless the person says otherwise", () => {
    expect(top(DB, [{ weight_kg: 40, reps: 8 }])).toBe(40);
    expect(top(DB, [{ weight_kg: 40, reps: 8 }], { ...KG, dumbbells: "both" })).toBe(20);
  });
  it("remembers a light pair in case the person later says they log each hand", () => {
    expect(top(DB, [{ weight_kg: 8, reps: 8 }], { ...KG, dumbbells: "both" })).toBe(NOWHERE);
    expect(totalPlaces({ "dumbbell-bench": NOWHERE })).toBe(0);
  });
  it("never mixes with the barbell, and the choice never touches the barbell", () => {
    expect(marksOf(workout(DB, [{ weight_kg: 60, reps: 1 }]), KG)).toEqual([{ lift: "dumbbell-bench", place: 60, loadKg: 60 }]);
    expect(top(BENCH, [{ weight_kg: 100, reps: 1 }], { ...KG, dumbbells: "both" })).toBe(100);
  });
});

describe("lifts done with your own body", () => {
  it("less help is higher", () => {
    expect(top(PULL_A, [{ weight_kg: 45, reps: 5 }, { weight_kg: 20, reps: 2 }])).toBe(-20);
    expect(top(PULL_A, [{ weight_kg: 15, reps: 2 }])).toBe(-20);
  });
  it("help with no number is help, never a bodyweight pull-up", () => {
    for (const weight_kg of [null, 0, undefined]) expect(top(PULL_A, [{ weight_kg, reps: 5 }])).toBe(WITH_HELP);
    expect(top(PULL_BAND, [{ weight_kg: null, reps: 5 }])).toBe(WITH_HELP);
    expect(top(PULL_A, [{ weight_kg: 90, reps: 5 }])).toBe(WITH_HELP);
  });
  it("one pull-up is bodyweight, and stands above any amount of help", () => {
    expect(top(PULL, [{ weight_kg: null, reps: 1 }])).toBe(0);
    expect(top(PULL, [{ weight_kg: null, reps: 0 }])).toBeUndefined();
  });
  it("added weight goes on top, and a weighted pull-up with no weight is a pull-up", () => {
    expect(top(PULL_W, [{ weight_kg: 20, reps: 1 }])).toBe(20);
    expect(top(PULL_W, [{ weight_kg: lb(45), reps: 1 }], LB)).toBe(20);
    expect(top(PULL_W, [{ weight_kg: null, reps: 3 }])).toBe(0);
  });
  it("counts help in pounds", () => {
    expect(top(PULL_A, [{ weight_kg: lb(45), reps: 1 }], LB)).toBe(-20);
    expect(top(PULL_A, [{ weight_kg: lb(50), reps: 1 }], LB)).toBe(-40);
  });
  it("adding help and bodyweight on the same day keeps the best", () => {
    const w = { id: "x", exercises: [
      { exercise_template_id: PULL_A, sets: [{ weight_kg: 20, reps: 8 }] },
      { exercise_template_id: PULL, sets: [{ weight_kg: null, reps: 1 }] }] };
    expect(marksOf(w, KG)).toEqual([{ lift: "pull-up", place: 0, loadKg: 0 }]);
  });
});

describe("which exercises count", () => {
  it("goes by id, so any language works and a look-alike name does not", () => {
    expect(marksOf(workout(SQUAT, [{ weight_kg: 60, reps: 1 }], "Sentadilla (Barra)"), KG)).toHaveLength(1);
    expect(marksOf(workout("0f6c2a7e-6f0c-4a3f-9f3e-1d2c3b4a5968", [{ weight_kg: 300, reps: 1 }], "Squat (Barbell)"), KG)).toEqual([]);
  });
  it("does not trust the bench press id printed in Hevy's docs, which is a dumbbell sumo squat", () => {
    expect(marksOf(workout("05293BCA", [{ weight_kg: 100, reps: 10 }]), KG)).toEqual([]);
  });
  it("machines that look like a barbell do not count as one", () => {
    expect(marksOf(workout("0FBF7195", [{ weight_kg: 100, reps: 10 }], "Bench Press (Smith Machine)"), KG)).toEqual([]);
  });
});

describe("whole workouts", () => {
  it("survives empty, partial and broken ones", () => {
    const bad: unknown[] = [
      { id: "a" }, { id: "a", exercises: null }, { id: "a", exercises: [] }, { id: "a", exercises: [{}] },
      { id: "a", exercises: [null] }, { id: "a", exercises: [{ exercise_template_id: BENCH, sets: null }] },
      { id: "a", exercises: [{ exercise_template_id: BENCH, sets: [null, {}, { reps: "5", weight_kg: "100" }] }] },
    ];
    for (const w of bad) expect(marksOf(w as never, KG)).toEqual([]);
  });
  it("an edited workout is simply read again: the new version decides", () => {
    expect(top(BENCH, [{ weight_kg: 100, reps: 1 }])).toBe(100);
    expect(top(BENCH, [{ weight_kg: 90, reps: 1 }])).toBe(90);
    expect(marksOf(workout(BENCH, []), KG)).toEqual([]);
  });
  it("counts places, not kilos", () => {
    expect(totalPlaces({})).toBe(0);
    expect(totalPlaces({ bench: 60 })).toBe(9);
    expect(totalPlaces({ bench: 20, "pull-up": 0 })).toBe(1 + 6);
  });
  it("never moves you down when a heavier set is added", () => {
    const squat = findLift("squat")!;
    for (const p of [KG, LB]) {
      let last = -1;
      for (let w = 20; w < 400; w += 0.37) {
        const at = placeReached(squat, w, p) ?? -1;
        if (Math.abs(w - Math.round(w)) > 0.1) { expect(at).toBeGreaterThanOrEqual(last); last = at; }
      }
    }
  });
  it("reads a set the same way whatever order sets come in", () => {
    const sets = [{ weight_kg: 60, reps: 5 }, { weight_kg: 100, reps: 1 }, { weight_kg: 110, reps: 0 }];
    expect(top(BENCH, sets)).toBe(top(BENCH, [...sets].reverse()));
  });
});

it("loadOf ignores negative numbers everywhere", () => {
  for (const r of ["load", "added", "body", "assist", "help"] as const) expect(loadOf(r, { weight_kg: -5, reps: 5 })).toBeUndefined();
});
