import type { Condition } from "../schema/schema";

// PROBLEM: "I don't know" is neither yes nor no.
// APPROACH: use three results instead of two. "unknown" travels upward only
// when it could still change the final result.
export type Truth = "true" | "false" | "unknown";

export function evaluate(
  condition: Condition,
  answers: Readonly<Record<string, string>>,
): Truth {
  if ("field" in condition) {
    const answer = answers[condition.field];
    // A missing answer is treated as unknown. Treating it as "no" could hide
    // a real requirement.
    if (answer === undefined || answer === "unknown") return "unknown";
    return answer === condition.is ? "true" : "false";
  }

  if ("all" in condition) {
    const results = condition.all.map((c) => evaluate(c, answers));
    // One definite "false" settles it, whatever the unknown parts turn out to be.
    if (results.includes("false")) return "false";
    return results.includes("unknown") ? "unknown" : "true";
  }

  const results = condition.any.map((c) => evaluate(c, answers));
  // The mirror case: one definite "true" settles it.
  if (results.includes("true")) return "true";
  return results.includes("unknown") ? "unknown" : "false";
}
