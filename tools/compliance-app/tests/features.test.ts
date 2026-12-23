import { describe, expect, it } from "vitest";
import { insulation, standardSettings, type DesignTables, type InsulationInput } from "../src/engine/insulation";
import { searchWords, similarSearches } from "../src/engine/similarSearch";
import { productTypes, typeOf } from "../src/productTypes";
import { choicesFor, type Answers } from "../src/questions";

// Invented numbers that only test the method. They are NOT values from any standard.
const tables: DesignTables = {
  edition: "Test tables",
  mainsTransient: [{ upTo: 150, I: 100, II: 200, III: 300, IV: 400 }, { upTo: 300, I: 1000, II: 2000, III: 3000, IV: 4000 }],
  clearance: [
    { upTo: 1000, basic: [0.1, 0.2, 0.3], reinforced: [1.1, 1.2, 1.3] },
    { upTo: 2500, basic: [2.1, 2.2, 2.3], reinforced: [3.1, 3.2, 3.3] },
  ],
  creepage: [
    { upTo: 100, pd1: 0.5, pd2: [1, 2, 3], pd3: [4, 5, 6] },
    { upTo: 300, pd1: 0.7, pd2: [7, 8, 9], pd3: [10, 11, 12] },
  ],
  reinforcedCreepageFactor: 2,
  altitude: [{ upTo: 2000, factor: 1 }, { upTo: 3000, factor: 1.5 }],
};
const input: InsulationInput = {
  connectedToMains: true, mainsVoltage: 230, overvoltageCategory: "II", pollutionDegree: "2", materialGroup: "III",
  insulation: "basic", peakWorkingVoltage: 400, rmsWorkingVoltage: 250, altitude: 1000,
};
const mmOf = (d: { mm: number } | { missing: string }) => ("mm" in d ? d.mm : d.missing);

describe("insulation calculator", () => {
  it("uses the mains transient and the next higher row", () => {
    const r = insulation(input, tables); // 230 V → row 300 → cat II 2000 V → clearance row 2500
    expect(mmOf(r.clearance)).toBe(2.2);
    expect(mmOf(r.creepage)).toBe(9); // 250 V → row 300, PD2, group III
  });
  it("reinforced uses its own clearance column and the creepage factor", () => {
    const r = insulation({ ...input, insulation: "reinforced" }, tables);
    expect(mmOf(r.clearance)).toBe(3.2);
    expect(mmOf(r.creepage)).toBe(18);
  });
  it("without the mains, the peak working voltage decides", () => {
    expect(mmOf(insulation({ ...input, connectedToMains: false }, tables).clearance)).toBe(0.2);
  });
  it("applies the altitude factor", () => {
    expect(mmOf(insulation({ ...input, altitude: 2500 }, tables).clearance)).toBe(3.3);
  });
  it("says which table is missing a row instead of guessing", () => {
    expect(mmOf(insulation({ ...input, rmsWorkingVoltage: 1000 }, tables).creepage)).toMatch(/creepage table/);
    expect(mmOf(insulation({ ...input, overvoltageCategory: "IV", mainsVoltage: 250 }, tables).clearance)).toMatch(/clearance table/);
  });
  it("warns when the creepage is below the clearance", () => {
    expect(insulation({ ...input, rmsWorkingVoltage: 50, pollutionDegree: "1" }, tables).warnings[0]).toMatch(/creepage is smaller/);
  });
});

describe("product types", () => {
  it("every preset is a real answer for the type's family", () => {
    for (const type of productTypes) {
      for (const [field, value] of Object.entries(type.presets)) {
        expect(choicesFor(field, type.family)?.some((c) => c.value === value), `${type.value}.${field}`).toBe(true);
      }
    }
  });
  it("older saves without a type get one from the family", () => {
    expect(typeOf({ productFamily: "other_device" }).value).toBe("other");
    expect(typeOf({ productFamily: "adapter_charger" }).value).toBe("adapter_charger");
  });
});

describe("similar product searches", () => {
  const answers = (change: Partial<Answers>): Answers => ({
    productFamily: "other_device", productType: "iot_sensor", description: "", markets: ["EG"], launchDate: null,
    choices: { hasRadio: "yes" }, ...change,
  });
  it("prefers the user's own words", () => {
    expect(searchWords(answers({ description: "store room humidity logger" }))).toBe("store room humidity logger wireless");
  });
  it("searches the shops of the chosen markets only", () => {
    const names = similarSearches(answers({})).map((s) => s.name);
    expect(names).toContain("Amazon Egypt");
    expect(names).not.toContain("Amazon Saudi Arabia");
  });
  it("skips the FCC search without a radio", () => {
    expect(similarSearches(answers({ choices: { hasRadio: "no" } })).map((s) => s.name)).not.toContain("FCC ID search");
  });
});

describe("settings set by the standard", () => {
  const base = { connection: "plug", environment: "indoor", sealed: false, productClass: "II", barrier: "mains_to_touchable" } as const;
  it("plug-in indoor Class II charger: category II, degree 2, reinforced", () => {
    const s = standardSettings(base);
    expect([s.overvoltageCategory, s.pollutionDegree, s.insulation]).toEqual(["II", "2", "reinforced"]);
  });
  it("wired into the building: category III", () => expect(standardSettings({ ...base, connection: "fixed" }).overvoltageCategory).toBe("III"));
  it("industrial or outdoor: degree 3, sealed: degree 1", () => {
    expect(standardSettings({ ...base, environment: "harsh" }).pollutionDegree).toBe("3");
    expect(standardSettings({ ...base, environment: "harsh", sealed: true }).pollutionDegree).toBe("1");
  });
  it("Class I and earthed metal: basic; line to neutral: functional", () => {
    expect(standardSettings({ ...base, productClass: "I" }).insulation).toBe("basic");
    expect(standardSettings({ ...base, barrier: "mains_to_earth" }).insulation).toBe("basic");
    expect(standardSettings({ ...base, barrier: "line_to_neutral" }).insulation).toBe("functional");
  });
});
