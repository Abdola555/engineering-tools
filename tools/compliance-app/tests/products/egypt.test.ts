import { describe, expect, it } from "vitest";
import { lookups, marketFiles, sources } from "../../src/data";
import { assess } from "../../src/engine/assess";
import { labQuestionsFor } from "../../src/engine/labQuestions";
import { lookupsFor } from "../../src/engine/lookups";
import { checkSheet, markets, type Answers } from "../../src/questions";

// Known products with known answers for the main market.
const base = { description: "", markets: ["EG"], launchDate: null } satisfies Partial<Answers>;

const charger = (change: Record<string, string> = {}): Answers => ({
  ...base,
  productFamily: "adapter_charger",
  choices: { powerSource: "mains", charges: "phone_laptop", hasRadio: "no", madeIn: "egypt", ...change },
});

const allNo = Object.fromEntries(checkSheet.map((c) => [c.id, "no"]));
const device = (change: Record<string, string> = {}): Answers => ({
  ...base,
  productFamily: "other_device",
  choices: { ...allNo, powerSource: "battery", hasRadio: "no", madeIn: "egypt", ...change },
});

function neededFor(answers: Answers) {
  const result = assess(answers, marketFiles, sources, "2026-12-23");
  if (result.kind !== "answer") throw new Error("expected an answer");
  return result.markets[0]!.requirements
    .filter((r) => r.verdict !== "not_required")
    .map((r) => r.rule.id)
    .sort();
}

describe("Egypt is the main market", () => {
  it("comes first in the form", () => expect(markets[0].value).toBe("EG"));
  it("offers the EOS database only when Egypt is chosen", () => {
    expect(lookupsFor(charger(), lookups).map((l) => l.id)).toContain("EOS-DATABASE");
    expect(lookupsFor({ ...charger(), markets: ["SA"] }, lookups).map((l) => l.id)).not.toContain("EOS-DATABASE");
  });
});

describe("chargers", () => {
  it("phone charger made in Egypt: safety, plug and factory, no import rules", () => {
    expect(neededFor(charger())).toEqual(["EG-FACTORY", "EG-PLUG", "EG-SAFETY-CHARGER"]);
  });
  it("the same charger imported: inspection instead of the factory licence", () => {
    expect(neededFor(charger({ madeIn: "abroad" }))).toEqual(["EG-INSPECTION", "EG-PLUG", "EG-SAFETY-CHARGER"]);
  });
  it("adapter for other equipment still gets a safety standard to check", () => {
    expect(neededFor(charger({ charges: "other" }))).toContain("EG-SAFETY-OTHER-ADAPTER");
  });
});

describe("devices without a clear name", () => {
  it("battery sensor with Wi-Fi made in Egypt: type approval and manufacturing permit", () => {
    const sensor = device({ hasRadio: "yes", hasBattery: "yes", usesInternet: "yes" });
    expect(neededFor(sensor)).toEqual(["EG-FACTORY", "EG-NTRA", "EG-NTRA-LOCAL", "EG-SAFETY-DEVICE"]);
  });
  it("the same sensor imported: import permit and the Decree 43 check", () => {
    const sensor = device({ hasRadio: "yes", madeIn: "abroad" });
    expect(neededFor(sensor)).toEqual(["EG-DECREE-43", "EG-NTRA", "EG-NTRA-IMPORT", "EG-SAFETY-DEVICE"]);
  });
  it("vehicle GPS tracker: gets an answer, a GPS licence and a vehicle question", () => {
    const tracker = device({ powerSource: "low_voltage", hasRadio: "yes", hasGps: "yes", inVehicle: "yes" });
    expect(neededFor(tracker)).toEqual(["EG-FACTORY", "EG-GPS", "EG-NTRA", "EG-NTRA-LOCAL", "EG-SAFETY-DEVICE"]);
    expect(labQuestionsFor(tracker).join()).toContain("vehicle approval");
  });
  it("wired network device without a radio: still needs NTRA", () => {
    expect(neededFor(device({ hasNetworkPort: "yes" }))).toContain("EG-NTRA");
  });
  it("device without communication: no NTRA", () => {
    expect(neededFor(device())).toEqual(["EG-FACTORY", "EG-SAFETY-DEVICE"]);
  });
  it("unknown place of assembly keeps both paths open", () => {
    const ids = neededFor(device({ hasRadio: "yes", madeIn: "unknown" }));
    expect(ids).toEqual(expect.arrayContaining(["EG-NTRA-LOCAL", "EG-NTRA-IMPORT", "EG-FACTORY", "EG-DECREE-43"]));
  });
});
