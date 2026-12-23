import { useState } from "react";
import {
  insulation,
  materialGroups,
  overvoltageCategories,
  pollutionDegrees,
  type Distance,
  type InsulationInput,
} from "../engine/insulation";
import { loadTables } from "../storage";

// Usual starting points for a product used indoors on the mains. The user
// changes them for the real design.
const start: InsulationInput = {
  connectedToMains: true,
  mainsVoltage: 230,
  overvoltageCategory: "II",
  pollutionDegree: "2",
  materialGroup: "III",
  insulation: "reinforced",
  peakWorkingVoltage: 420,
  rmsWorkingVoltage: 250,
  altitude: 2000,
};

export function InsulationCalc({ connectedToMains, onTables }: { connectedToMains: boolean; onTables: () => void }) {
  const [input, setInput] = useState<InsulationInput>({ ...start, connectedToMains });
  const tables = loadTables();
  const empty = tables.clearance.length === 0 && tables.creepage.length === 0;
  const result = insulation(input, tables);
  const set = <K extends keyof InsulationInput>(key: K, value: InsulationInput[K]) => setInput((i) => ({ ...i, [key]: value }));
  const num = (key: "mainsVoltage" | "peakWorkingVoltage" | "rmsWorkingVoltage" | "altitude") => (
    <input type="number" min="0" step="any" value={input[key]} onChange={(e) => set(key, Number(e.target.value))} />
  );
  const pick = <K extends "overvoltageCategory" | "pollutionDegree" | "materialGroup">(key: K, values: readonly InsulationInput[K][]) => (
    <select value={input[key]} onChange={(e) => set(key, e.target.value as InsulationInput[K])}>
      {values.map((v) => <option key={v} value={v}>{v}</option>)}
    </select>
  );

  return (
    <section className="calc">
      <h2>Insulation calculator: clearance and creepage</h2>
      <p>
        Fill in one insulation barrier, for example primary to secondary across the transformer and
        the PCB slot. Do it again for each barrier in your design.
      </p>
      <div className="calc-inputs">
        <label><input type="checkbox" checked={input.connectedToMains} onChange={(e) => set("connectedToMains", e.target.checked)} /> Circuit is connected to the mains</label>
        <label>Mains voltage (V rms) {num("mainsVoltage")}</label>
        <label>Overvoltage category {pick("overvoltageCategory", overvoltageCategories)}</label>
        <label>Pollution degree {pick("pollutionDegree", pollutionDegrees)}</label>
        <label>Material group of PCB / plastic {pick("materialGroup", materialGroups)}</label>
        <label>
          Insulation
          <select value={input.insulation} onChange={(e) => set("insulation", e.target.value as InsulationInput["insulation"])}>
            <option value="basic">Basic or supplementary</option>
            <option value="reinforced">Reinforced or double</option>
          </select>
        </label>
        <label>Peak working voltage (V) {num("peakWorkingVoltage")}</label>
        <label>RMS working voltage (V) {num("rmsWorkingVoltage")}</label>
        <label>Altitude of use (m) {num("altitude")}</label>
      </div>
      <p className="hint">
        Measure the working voltages across the barrier on your prototype, including the transformer's
        ringing. Material group comes from the CTI on the laminate or plastic data sheet; without it,
        assume group III.
      </p>

      {empty ? (
        <p className="settle">
          <strong>No design tables yet.</strong> Type the clearance and creepage tables from your copy
          of the standard once, and this calculator gives the distances in mm.{" "}
          <button type="button" className="quiet small" onClick={onTables}>Open design tables</button>
        </p>
      ) : (
        <div className="calc-results">
          <Result name="Minimum clearance (through air)" value={result.clearance} />
          <Result name="Minimum creepage (along the surface)" value={result.creepage} />
          {result.warnings.length > 0 && <ul className="hint">{result.warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
          <p className="hint">
            Calculated from your design tables{tables.edition ? ` (${tables.edition})` : ""}. Add margin for
            PCB tolerance, and confirm the final distances with your lab.
          </p>
        </div>
      )}

      <h3>Other design limits to check</h3>
      <ul>
        <li><strong>Distance through insulation:</strong> the thickness of solid insulation, or the number of layers of insulating tape or triple-insulated wire, for reinforced insulation in the transformer.</li>
        <li><strong>Electric strength test voltage:</strong> set by the insulation type and the working voltage. The transformer, optocoupler and Y-capacitors must all pass it.</li>
        <li><strong>Touch current:</strong> limits the total Y-capacitance across the barrier.</li>
        <li><strong>Temperature limits:</strong> the transformer insulation class and touchable surface temperatures.</li>
        <li><strong>Component ratings:</strong> safety-certified optocouplers, Y-capacitors, fuse and varistor with the right voltage and certificates.</li>
      </ul>
    </section>
  );
}

function Result({ name, value }: { name: string; value: Distance }) {
  return (
    <div className="result">
      <strong>{name}: </strong>
      {"mm" in value ? (
        <>
          <span className="big">{value.mm} mm</span>
          <details><summary>How it was found</summary><ol>{value.steps.map((s) => <li key={s}>{s}</li>)}</ol></details>
        </>
      ) : (
        <span className="hint">{value.missing}</span>
      )}
    </div>
  );
}
