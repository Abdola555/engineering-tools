import { describe, expect, it } from "vitest";
import { lookups, marketFiles, sources } from "../../src/data";
import { assess } from "../../src/engine/assess";
import { labQuestionsFor } from "../../src/engine/labQuestions";
import { lookupsFor } from "../../src/engine/lookups";
import { checkSheet, type Answers } from "../../src/questions";

// Known products with known answers, checked against the real rule files.
// If a rule edit changes one of these lists, make sure you meant it.
const today = "2026-12-23";
const base = { description: "", markets: ["SA"], launchDate: null } satisfies Partial<Answers>;

const charger = (change: Record<string, string> = {}): Answers => ({
  ...base,
  productFamily: "adapter_charger",
  choices: { powerSource: "mains", charges: "phone_laptop", hasRadio: "no", madeIn: "abroad", ...change },
});

// Every line of the check sheet starts as "no", so each test shows only what
// makes its device special.
const allNo = Object.fromEntries(checkSheet.map((c) => [c.id, "no"]));
const device = (change: Record<string, string>): Answers => ({
  ...base,
  productFamily: "other_device",
  choices: { ...allNo, powerSource: "battery", hasRadio: "no", madeIn: "abroad", ...change },
});

function neededFor(answers: Answers) {
  const result = assess(answers, marketFiles, sources, today);
  if (result.kind !== "answer") throw new Error("expected an answer");
  return result.markets[0]!.requirements
    .filter((r) => r.verdict !== "not_required")
    .map((r) => r.rule.id)
    .sort();
}

describe("chargers", () => {
  it("65 W phone charger for the wall, no radio", () => {
    expect(neededFor(charger())).toEqual(["SA-EMC", "SA-GMARK", "SA-IECEE", "SA-PLUG", "SA-SABER-SHIPMENT", "SA-SAFETY-STANDARD"]);
  });
  it("car charger: no mains plug and no G-Mark", () => {
    expect(neededFor(charger({ powerSource: "low_voltage" }))).toEqual(["SA-EMC", "SA-IECEE", "SA-SABER-SHIPMENT", "SA-SAFETY-STANDARD"]);
  });
  it("charger with Bluetooth: adds the telecom certificate", () => {
    expect(neededFor(charger({ hasRadio: "yes" }))).toContain("SA-TELECOM");
  });
  it("adapter for other products: SABER product certificate, not IECEE", () => {
    const ids = neededFor(charger({ charges: "other" }));
    expect(ids).toContain("SA-SABER-PRODUCT");
    expect(ids).not.toContain("SA-IECEE");
  });
  it("unknown answers hide nothing", () => {
    expect(neededFor(charger({ powerSource: "unknown", charges: "unknown", hasRadio: "unknown" }))).toHaveLength(8);
  });
});

describe("devices without a clear name", () => {
  const always = ["SA-DEVICE-IECEE-LIST", "SA-DEVICE-SABER", "SA-EMC", "SA-SABER-SHIPMENT"];

  it("battery water-leak sensor with Bluetooth: telecom, nothing for the mains", () => {
    const sensor = device({ hasBattery: "yes", hasRadio: "yes", usesInternet: "yes" });
    expect(neededFor(sensor)).toEqual([...always, "SA-TELECOM"].sort());
    expect(labQuestionsFor(sensor)).toHaveLength(4); // standard, radio, battery, internet
  });
  it("mains sensor box with a relay: Gulf regulation and plug", () => {
    expect(neededFor(device({ powerSource: "mains", switchesMains: "yes" }))).toEqual([...always, "SA-DEVICE-GULF", "SA-PLUG"].sort());
  });
  it("device sold with an adapter: the adapter needs its own approval", () => {
    expect(neededFor(device({ powerSource: "low_voltage", hasAdapter: "yes" }))).toContain("SA-DEVICE-ADAPTER");
  });
  it("each special line stops the app and names the reason", () => {
    for (const check of checkSheet.filter((c) => c.specialist)) {
      expect(assess(device({ [check.id]: "yes" }), marketFiles, sources, today)).toEqual({ kind: "specialist", because: [check.text] });
    }
  });
  it("an unsure special line warns but still answers", () => {
    const result = assess(device({ measuresBody: "unknown" }), marketFiles, sources, today);
    expect(result.kind === "answer" && result.settleFirst).toHaveLength(1);
  });
});

describe("limits of the app", () => {
  it("sends an electricity meter to a specialist", () => {
    const meter: Answers = { ...base, productFamily: "specialist", choices: {} };
    expect(assess(meter, marketFiles, sources, today).kind).toBe("specialist");
    expect(lookupsFor(meter, lookups)).toEqual([]);
    expect(labQuestionsFor(meter)).toEqual([]);
  });
  it("says a market is not covered instead of returning an empty answer", () => {
    const result = assess({ ...charger(), markets: ["EU"] }, marketFiles, sources, today);
    expect(result.kind === "answer" && result.markets).toEqual([{ market: "EU", covered: false, requirements: [] }]);
  });
});

describe("similar product sites", () => {
  const idsFor = (answers: Answers) => lookupsFor(answers, lookups).map((l) => l.id);

  it("shows FCCID.io for a radio or an unknown, not for a plain charger", () => {
    expect(idsFor(charger())).not.toContain("FCCID");
    expect(idsFor(charger({ hasRadio: "yes" }))).toContain("FCCID");
    expect(idsFor(charger({ hasRadio: "unknown" }))).toContain("FCCID");
  });
  it("shows the Gulf site only when Saudi Arabia is chosen", () => {
    expect(idsFor(charger())).toContain("GSO-TRACKING");
    expect(idsFor({ ...charger(), markets: ["EU"] })).not.toContain("GSO-TRACKING");
  });
});
