import { describe, expect, it } from "vitest";
import { marketFiles, sources, tests } from "../../src/data";
import { assess } from "../../src/engine/assess";
import { testPlan, testsFor } from "../../src/engine/testPlan";
import { checkSheet, type Answers } from "../../src/questions";
import { checkData } from "../../src/schema/schema";

// Known products and the verification tests they should get.
const today = "2026-12-23";
const base = { description: "", markets: ["EG", "SA"], launchDate: null } satisfies Partial<Answers>;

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

const ids = (answers: Answers) => testsFor(answers, tests).map((t) => t.test.id);

describe("verification tests", () => {
  it("mains charger: surge, hi-pot and overload, but no radio or battery tests", () => {
    const list = ids(charger());
    expect(list).toEqual(expect.arrayContaining(["E-SURGE", "E-DIPS", "S-HIPOT", "S-OVERLOAD", "P-PLUG"]));
    expect(list.some((id) => id.startsWith("R-") || id.startsWith("B-"))).toBe(false);
  });
  it("car charger: no mains tests", () => {
    const list = ids(charger({ powerSource: "low_voltage" }));
    expect(list).not.toContain("E-SURGE");
    expect(list).not.toContain("S-HIPOT");
    expect(list).toContain("E-CE"); // measured at the supply input
  });
  it("battery Bluetooth sensor: radio and battery tests, nothing on cables", () => {
    const list = ids(device({ hasBattery: "yes", hasRadio: "yes" }));
    expect(list).toEqual(expect.arrayContaining(["R-SPECTRUM", "R-EMC", "B-CELL", "B-TRANSPORT", "E-ESD"]));
    expect(list).not.toContain("E-CE");
    expect(list).not.toContain("E-SURGE");
  });
  it("outdoor tracker in a vehicle: IP, climate and vehicle tests", () => {
    expect(ids(device({ usedOutdoors: "yes", inVehicle: "yes", hasGps: "yes" })))
      .toEqual(expect.arrayContaining(["V-IP", "V-CLIMATE", "VH-TRANSIENTS", "VH-EMC", "R-GNSS"]));
  });
  it("an unknown power source keeps the mains tests, marked as uncertain", () => {
    const surge = testsFor(charger({ powerSource: "unknown" }), tests).find((t) => t.test.id === "E-SURGE");
    expect(surge?.certain).toBe(false);
  });
  it("lists the tests in group order, safety first", () => {
    expect(testsFor(device({ powerSource: "mains", hasRadio: "yes" }), tests)[0]!.test.group).toBe("safety");
  });
  it("a specialist product gets no test plan", () => {
    expect(ids({ ...base, productFamily: "specialist", choices: {} })).toEqual([]);
  });
});

describe("the test plan names the requirements behind each test", () => {
  const planFor = (answers: Answers) => testPlan(testsFor(answers, tests), assess(answers, marketFiles, sources, today));

  it("Saudi EMC needs the surge test for a mains charger", () => {
    const surge = planFor(charger()).find((p) => p.test.id === "E-SURGE")!;
    expect(surge.neededFor.map((n) => n.rule.id)).toContain("SA-EMC");
  });
  it("Egypt alone has no confirmed EMC rule for a charger without radio", () => {
    const surge = planFor({ ...charger(), markets: ["EG"] }).find((p) => p.test.id === "E-SURGE")!;
    expect(surge.neededFor).toEqual([]);
  });
  it("a radio brings EMC into Egypt through NTRA type approval", () => {
    const surge = planFor({ ...charger({ hasRadio: "yes" }), markets: ["EG"] }).find((p) => p.test.id === "E-SURGE")!;
    expect(surge.neededFor.map((n) => n.rule.id)).toContain("EG-NTRA-CHARGER");
  });
});

describe("test file checks", () => {
  const test = { id: "T", group: "emc", name: "n", standard: "s", families: ["other_device"], when: { field: "hasBattery", is: "yes" }, checks: "c", design: "d" };
  const load = (change: object) => () => checkData([], [], [], [{ ...test, ...change }]);

  it("accepts a correct test", () => expect(load({})).not.toThrow());
  it("rejects an unknown group", () => expect(load({ group: "emv" })).toThrow());
  it("rejects a question that this product family is never asked", () => {
    expect(load({ families: ["adapter_charger"] })).toThrow("adapter_charger");
  });
});
