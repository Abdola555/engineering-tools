import { describe, expect, it } from "vitest";
import { assess } from "../src/engine/assess";
import { evaluate } from "../src/engine/condition";
import { checkData, type MarketFile, type Rule, type Source } from "../src/schema/schema";
import type { Answers } from "../src/questions";

// These tests use an invented rule, so they keep passing when real rules change.
const today = "2026-12-23";
const official: Source = { id: "LAW", title: "Law", publisher: "Regulator", url: "https://example.com/law", level: "official" };
const lab: Source = { ...official, id: "LAB", level: "secondary" };
const rule: Rule = {
  id: "TEST", type: "certificate", title: "Test certificate", families: ["adapter_charger"], verdict: "required",
  when: { field: "hasRadio", is: "yes" },
  why: "why", whyNot: "why not", doneBy: "you", nextAction: "act", documents: [],
  validFrom: null, validTo: null, sourceIds: ["LAW"], status: "verified", lastChecked: today,
};
const answers: Answers = {
  productFamily: "adapter_charger", description: "", markets: ["SA"], launchDate: null,
  choices: { powerSource: "mains", charges: "phone_laptop", hasRadio: "yes" },
};

function verdictFor(ruleChange: Partial<Rule> = {}, answerChange: Partial<Answers> = {}) {
  const file: MarketFile = { market: "SA", covers: ["adapter_charger"], rules: [{ ...rule, ...ruleChange }] };
  const result = assess({ ...answers, ...answerChange }, [file], [official, lab], today);
  if (result.kind !== "answer") throw new Error("expected an answer");
  return result.markets[0]!.requirements[0]!.verdict;
}

describe("verdicts", () => {
  it("says required only when nothing is in doubt", () => expect(verdictFor()).toBe("required"));
  it("says not required when the condition is false", () => expect(verdictFor({}, { choices: { hasRadio: "no" } })).toBe("not_required"));
  it("drops to likely for an unknown answer", () => expect(verdictFor({}, { choices: { hasRadio: "unknown" } })).toBe("likely"));
  it("drops to likely without an official source", () => expect(verdictFor({ sourceIds: ["LAB"] })).toBe("likely"));
  it("never goes above the strongest verdict a rule allows", () => expect(verdictFor({ verdict: "likely" })).toBe("likely"));
  it("drops to likely for a draft rule", () => expect(verdictFor({ status: "draft" })).toBe("likely"));
  it("drops to likely after six months", () => {
    expect(verdictFor({ lastChecked: "2026-06-23" })).toBe("required"); // 183 days
    expect(verdictFor({ lastChecked: "2026-06-22" })).toBe("likely"); // 184 days
  });
  it("uses the launch date, including the first and last day", () => {
    const dates = { validFrom: "2027-01-01", validTo: "2027-12-31" };
    expect(verdictFor(dates)).toBe("not_required"); // no launch date, so today counts
    expect(verdictFor(dates, { launchDate: "2027-01-01" })).toBe("required");
    expect(verdictFor(dates, { launchDate: "2027-12-31" })).toBe("required");
    expect(verdictFor(dates, { launchDate: "2028-01-01" })).toBe("not_required");
  });
});

describe("conditions with an unknown part", () => {
  const yes = { field: "hasRadio", is: "yes" };
  const mains = { field: "powerSource", is: "mains" };
  const check = (hasRadio: string, condition: object) =>
    evaluate(condition as never, { hasRadio, powerSource: "unknown" });

  it("all: a definite no wins, otherwise it stays unknown", () => {
    expect(check("no", { all: [yes, mains] })).toBe("false");
    expect(check("yes", { all: [yes, mains] })).toBe("unknown");
  });
  it("any: a definite yes wins, otherwise it stays unknown", () => {
    expect(check("yes", { any: [yes, mains] })).toBe("true");
    expect(check("no", { any: [yes, mains] })).toBe("unknown");
  });
});

describe("file checks", () => {
  const load = (change: object) =>
    () => checkData([official], [{ market: "SA", covers: [], rules: [{ ...rule, ...change }] }]);

  it("accepts a correct rule", () => expect(load({})).not.toThrow());
  it("rejects a rule without a source", () => expect(load({ sourceIds: [] })).toThrow());
  it("rejects a source that does not exist", () => expect(load({ sourceIds: ["NOPE"] })).toThrow("NOPE"));
  it("rejects a misspelt field", () => expect(load({ when: { field: "hasRadoi", is: "yes" } })).toThrow());
  it("rejects a misspelt value", () => expect(load({ when: { field: "hasRadio", is: "yse" } })).toThrow());
  it("rejects a question that this product family is never asked", () => {
    expect(load({ when: { field: "hasBattery", is: "yes" } })).toThrow("adapter_charger");
    expect(load({ when: { any: [{ field: "hasBattery", is: "yes" }] } })).toThrow("adapter_charger");
  });
  it("rejects a missing check date", () => expect(load({ lastChecked: undefined })).toThrow());
});
