import type { Answers } from "../questions";
import type { Lookup } from "../schema/schema";
import { evaluate } from "./condition";

/** Chooses the databases where the user can find similar approved products. */
export function lookupsFor(answers: Answers, lookups: Lookup[]): Lookup[] {
  if (answers.productFamily === "specialist") return [];
  return lookups.filter(
    (lookup) =>
      (lookup.markets === null || lookup.markets.some((m) => answers.markets.includes(m))) &&
      // Keep "unknown" too: an extra link costs the user less than a missing one.
      evaluate(lookup.when, answers.choices) !== "false",
  );
}
