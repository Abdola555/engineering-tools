import type { Answers, Market } from "../questions";
import { testGroups, type Rule, type VerificationTest } from "../schema/schema";
import type { Assessment } from "./assess";
import { evaluate } from "./condition";

// PROBLEM: a certificate name says what to get, not what the product must
// survive. A designer needs the list of tests to plan the layout and samples.
// APPROACH: each test says when it applies, like a rule. Rules name the groups
// of tests they depend on, so every card and the full plan come from one list.

export type ApplicableTest = {
  test: VerificationTest;
  /** False when it depends on an answer the user was not sure about. */
  certain: boolean;
};

export type PlannedTest = ApplicableTest & {
  /** The requirements in the chosen markets that depend on this test. */
  neededFor: { market: Market; rule: Rule }[];
};

/** The tests that apply to this product, in group order. */
export function testsFor({ productFamily, choices }: Answers, tests: VerificationTest[]): ApplicableTest[] {
  if (productFamily === "specialist") return [];
  const order = testGroups.map((g) => g.value as string);
  return tests
    .filter((test) => test.families.includes(productFamily))
    .map((test) => ({ test, applies: evaluate(test.when, choices) }))
    .filter(({ applies }) => applies !== "false")
    .map(({ test, applies }) => ({ test, certain: applies === "true" }))
    .sort((a, b) => order.indexOf(a.test.group) - order.indexOf(b.test.group));
}

/** The tests whose group a rule depends on. */
export function testsForRule(rule: Rule, applicable: ApplicableTest[]): ApplicableTest[] {
  return applicable.filter(({ test }) => rule.testGroups?.includes(test.group));
}

/** Every applicable test once, with the requirements that need it. */
export function testPlan(applicable: ApplicableTest[], assessment: Assessment): PlannedTest[] {
  const needed =
    assessment.kind === "answer"
      ? assessment.markets.flatMap(({ market, requirements }) =>
          requirements.filter((r) => r.verdict !== "not_required").map(({ rule }) => ({ market, rule })),
        )
      : [];
  return applicable.map((a) => ({
    ...a,
    neededFor: needed.filter(({ rule }) => rule.testGroups?.includes(a.test.group)),
  }));
}
