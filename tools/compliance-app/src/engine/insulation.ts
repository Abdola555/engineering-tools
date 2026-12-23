import { z } from "zod";

// PROBLEM: clearance and creepage decide the PCB and transformer, so a designer
// needs millimetres, not only the name of a standard. But the tables are IEC's,
// and the IEC terms do not allow copying them into this public app.
// APPROACH: the app holds the method; the user types the table values once from
// their own copy of the standard. They stay on this computer, never in the code.

export const pollutionDegrees = ["1", "2", "3"] as const;
export const materialGroups = ["I", "II", "III"] as const;
export const overvoltageCategories = ["I", "II", "III", "IV"] as const;

const mm = z.number().nonnegative();
const volts = z.number().positive();

export const designTablesSchema = z.object({
  /** The standard and edition the values were copied from, e.g. "IEC 62368-1:2023". */
  edition: z.string(),
  /** Mains transient voltage: mains voltage up to `upTo` V rms → peak V per overvoltage category. */
  mainsTransient: z.array(z.object({ upTo: volts, I: volts, II: volts, III: volts, IV: volts })),
  /** Clearance: required withstand voltage up to `upTo` V peak → mm per pollution degree. */
  clearance: z.array(z.object({ upTo: volts, basic: z.tuple([mm, mm, mm]), reinforced: z.tuple([mm, mm, mm]) })),
  /** Basic creepage: working voltage up to `upTo` V rms → mm per pollution degree and material group. */
  creepage: z.array(z.object({ upTo: volts, pd1: mm, pd2: z.tuple([mm, mm, mm]), pd3: z.tuple([mm, mm, mm]) })),
  /** Reinforced creepage = basic × this factor, as your standard states it. */
  reinforcedCreepageFactor: z.number().positive(),
  /** Clearance multiplication factor for altitude up to `upTo` m. */
  altitude: z.array(z.object({ upTo: z.number().positive(), factor: z.number().positive() })),
});

export type DesignTables = z.infer<typeof designTablesSchema>;

export const emptyTables: DesignTables = {
  edition: "",
  mainsTransient: [],
  clearance: [],
  creepage: [],
  reinforcedCreepageFactor: 1,
  altitude: [],
};

export type InsulationInput = {
  connectedToMains: boolean;
  mainsVoltage: number;
  overvoltageCategory: (typeof overvoltageCategories)[number];
  pollutionDegree: (typeof pollutionDegrees)[number];
  materialGroup: (typeof materialGroups)[number];
  insulation: "basic" | "reinforced";
  peakWorkingVoltage: number;
  rmsWorkingVoltage: number;
  altitude: number;
};

/** A result with the table row it came from, so the user can check it. */
export type Distance = { mm: number; steps: string[] } | { missing: string };

export type InsulationResult = { clearance: Distance; creepage: Distance; warnings: string[] };

/**
 * The first row that covers the value. No interpolation: the next higher row is
 * always on the safe side.
 */
function rowFor<T extends { upTo: number }>(rows: T[], value: number): T | undefined {
  return [...rows].sort((a, b) => a.upTo - b.upTo).find((r) => r.upTo >= value);
}

const round = (value: number) => Math.round(value * 100) / 100;

export function insulation(input: InsulationInput, tables: DesignTables): InsulationResult {
  const pd = pollutionDegrees.indexOf(input.pollutionDegree);
  const mg = materialGroups.indexOf(input.materialGroup);
  const warnings: string[] = [];

  // Clearance: the larger of the mains transient and the peak working voltage.
  let clearance: Distance;
  const transientRow = input.connectedToMains ? rowFor(tables.mainsTransient, input.mainsVoltage) : undefined;
  if (input.connectedToMains && !transientRow) {
    clearance = { missing: `No row in your mains transient table covers ${input.mainsVoltage} V.` };
  } else {
    const transient = transientRow ? transientRow[input.overvoltageCategory] : 0;
    const withstand = Math.max(transient, input.peakWorkingVoltage);
    const row = rowFor(tables.clearance, withstand);
    const altitudeRow = rowFor(tables.altitude, input.altitude);
    if (!row) {
      clearance = { missing: `No row in your clearance table covers ${withstand} V peak.` };
    } else {
      const factor = input.altitude <= 2000 && !altitudeRow ? 1 : altitudeRow?.factor;
      if (factor === undefined) {
        clearance = { missing: `No row in your altitude table covers ${input.altitude} m.` };
      } else {
        const base = row[input.insulation][pd]!;
        clearance = {
          mm: round(base * factor),
          steps: [
            transientRow
              ? `Mains transient for ${input.mainsVoltage} V, category ${input.overvoltageCategory}: ${transient} V peak (row up to ${transientRow.upTo} V).`
              : "Not connected to the mains, so no mains transient.",
            `Required withstand voltage: the larger of that and the peak working voltage = ${withstand} V peak.`,
            `Clearance table, row up to ${row.upTo} V, pollution degree ${input.pollutionDegree}, ${input.insulation}: ${base} mm.`,
            `Altitude ${input.altitude} m: × ${factor}${altitudeRow ? ` (row up to ${altitudeRow.upTo} m)` : " (no altitude table, up to 2000 m)"}.`,
          ],
        };
      }
    }
  }

  // Creepage: from the RMS working voltage, pollution degree and material group.
  let creepage: Distance;
  const creepRow = rowFor(tables.creepage, input.rmsWorkingVoltage);
  if (!creepRow) {
    creepage = { missing: `No row in your creepage table covers ${input.rmsWorkingVoltage} V rms.` };
  } else {
    const basic = pd === 0 ? creepRow.pd1 : (pd === 1 ? creepRow.pd2 : creepRow.pd3)[mg]!;
    const factor = input.insulation === "reinforced" ? tables.reinforcedCreepageFactor : 1;
    creepage = {
      mm: round(basic * factor),
      steps: [
        `Creepage table, row up to ${creepRow.upTo} V rms, pollution degree ${input.pollutionDegree}${pd === 0 ? "" : `, material group ${input.materialGroup}`}: ${basic} mm basic.`,
        input.insulation === "reinforced" ? `Reinforced: × ${factor}, from your design tables.` : "Basic or supplementary: used as it is.",
      ],
    };
  }

  if ("mm" in clearance && "mm" in creepage && creepage.mm < clearance.mm) {
    warnings.push("The creepage is smaller than the clearance. Most standards then require the creepage to be at least the clearance. Check your edition.");
  }
  if (!tables.edition.trim()) {
    warnings.push("Your design tables do not name the standard and edition they came from.");
  }
  return { clearance, creepage, warnings };
}
