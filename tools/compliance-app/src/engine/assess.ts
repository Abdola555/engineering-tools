import { checkSheet, type Answers, type Market } from "../questions";
import type { MarketFile, Rule, Source } from "../schema/schema";
import { evaluate } from "./condition";

export type Verdict = "required" | "likely" | "not_required";

export type Requirement = {
  rule: Rule;
  verdict: Verdict;
  /** One sentence that explains the verdict. */
  reason: string;
  /** Why the user should still confirm. Empty when nothing is in doubt. */
  doubts: string[];
  sources: Source[];
};

export type Assessment =
  /** `because` lists the check-sheet lines that led here. It can be empty. */
  | { kind: "specialist"; because: string[] }
  | {
      kind: "answer";
      /** Special cases answered "Not sure". They could change everything. */
      settleFirst: string[];
      markets: { market: Market; covered: boolean; requirements: Requirement[] }[];
    };

// Six months. Regulators change lists quietly, so an old check loses its weight.
export const MAX_AGE_DAYS = 183;

/**
 * PROBLEM: turn answers into verdicts without ever sounding surer than the
 * evidence behind them.
 * APPROACH: decide if a rule applies, collect every reason for doubt, and allow
 * "required" only when there is no doubt left.
 *
 * `today` is passed in, not read from the clock, so tests always give the same
 * result.
 */
export function assess(
  answers: Answers,
  marketFiles: MarketFile[],
  sources: Source[],
  today: string,
): Assessment {
  if (answers.productFamily === "specialist") return { kind: "specialist", because: [] };

  const specialLines = (answer: string) =>
    checkSheet.filter((c) => c.specialist && answers.choices[c.id] === answer).map((c) => c.text);
  const because = specialLines("yes");
  if (because.length > 0) return { kind: "specialist", because };

  return {
    kind: "answer",
    settleFirst: specialLines("unknown"),
    markets: answers.markets.map((market) => {
      const file = marketFiles.find((m) => m.market === market);
      const covered = file?.covers.includes(answers.productFamily) ?? false;
      return {
        market,
        covered,
        requirements:
          file && covered
            ? file.rules
                .filter((rule) => rule.families.includes(answers.productFamily))
                .map((rule) => assessRule(rule, answers, sources, today))
            : [],
      };
    }),
  };
}

function assessRule(
  rule: Rule,
  answers: Answers,
  allSources: Source[],
  today: string,
): Requirement {
  const sources = allSources.filter((s) => rule.sourceIds.includes(s.id));
  const doubts = findDoubts(rule, sources, today);
  const base = { rule, sources };

  const applies = evaluate(rule.when, answers.choices);
  if (applies === "false") {
    return { ...base, verdict: "not_required", reason: rule.whyNot, doubts };
  }

  // Judge the rule on the launch date, because that is when it will matter.
  // YYYY-MM-DD text sorts in date order, so < and > are safe here.
  const date = answers.launchDate ?? today;
  if (rule.validFrom && date < rule.validFrom) {
    return { ...base, verdict: "not_required", reason: `This starts on ${rule.validFrom}, after your launch date.`, doubts };
  }
  if (rule.validTo && date > rule.validTo) {
    return { ...base, verdict: "not_required", reason: `This ended on ${rule.validTo}, before your launch date.`, doubts };
  }

  if (applies === "unknown") {
    doubts.unshift("It depends on a question you answered with “I don't know yet”.");
  }
  return {
    ...base,
    verdict: doubts.length === 0 ? "required" : "likely",
    reason: rule.why,
    doubts,
  };
}

function findDoubts(rule: Rule, sources: Source[], today: string): string[] {
  const doubts: string[] = [];
  if (!sources.some((s) => s.level === "official")) {
    doubts.push("No official source yet. This comes from a test lab, certifier or trade body.");
  }
  if (rule.verdict === "likely") {
    doubts.push("The final answer depends on your exact product, which this app cannot classify.");
  }
  if (rule.status === "draft") {
    doubts.push("Nobody has reviewed this rule against the full source yet.");
  }
  if (daysBetween(rule.lastChecked, today) > MAX_AGE_DAYS) {
    doubts.push(`Last checked on ${rule.lastChecked}, more than six months ago.`);
  }
  return doubts;
}

function daysBetween(from: string, to: string): number {
  return (Date.parse(to) - Date.parse(from)) / 86_400_000; // milliseconds in a day
}
