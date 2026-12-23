import { useState } from "react";
import {
  insulation,
  materialGroups,
  standardSettings,
  type Distance,
  type InsulationInput,
  type UseContext,
} from "../engine/insulation";
import { loadTables } from "../storage";

// The design values the user measures or chooses. The three values that the
// standard sets come from the UseContext instead.
type DesignValues = Pick<InsulationInput, "connectedToMains" | "mainsVoltage" | "materialGroup" | "peakWorkingVoltage" | "rmsWorkingVoltage" | "altitude">;

// Usual starting points for a product on the mains. The user changes them for
// the real design. Group III is the safe assumption when the CTI is unknown.
const start: DesignValues = {
  connectedToMains: true,
  mainsVoltage: 230,
  materialGroup: "III",
  peakWorkingVoltage: 420,
  rmsWorkingVoltage: 250,
  altitude: 2000,
};

type CalcProps = { connectedToMains: boolean; usedOutdoors: boolean; onTables: () => void };

export function InsulationCalc({ connectedToMains, usedOutdoors, onTables }: CalcProps) {
  const [values, setValues] = useState<DesignValues>({ ...start, connectedToMains });
  const [context, setContext] = useState<UseContext>({
    connection: "plug",
    environment: usedOutdoors ? "harsh" : "indoor",
    sealed: false,
    productClass: "II",
    barrier: "mains_to_touchable",
  });
  const settings = standardSettings(context);
  const input: InsulationInput = {
    ...values,
    overvoltageCategory: settings.overvoltageCategory,
    pollutionDegree: settings.pollutionDegree,
    // Functional insulation has no fixed distance, so nothing is calculated for it.
    insulation: settings.insulation === "functional" ? "basic" : settings.insulation,
  };
  const tables = loadTables();
  const empty = tables.clearance.length === 0 && tables.creepage.length === 0;
  const result = insulation(input, tables);
  const set = <K extends keyof DesignValues>(key: K, value: DesignValues[K]) => setValues((v) => ({ ...v, [key]: value }));
  const ctx = <K extends keyof UseContext>(key: K, value: UseContext[K]) => setContext((c) => ({ ...c, [key]: value }));
  const num = (key: "mainsVoltage" | "peakWorkingVoltage" | "rmsWorkingVoltage" | "altitude") => (
    <input type="number" min="0" step="any" value={input[key]} onChange={(e) => set(key, Number(e.target.value))} />
  );
  const choose = <K extends keyof UseContext>(key: K, options: [UseContext[K], string][]) => (
    <select value={String(context[key])} onChange={(e) => ctx(key, options.find(([v]) => String(v) === e.target.value)![0])}>
      {options.map(([v, label]) => <option key={String(v)} value={String(v)}>{label}</option>)}
    </select>
  );

  return (
    <section className="calc">
      <h2>Insulation calculator: clearance and creepage</h2>
      <p>
        Fill in one insulation barrier, for example primary to secondary across the transformer and
        the PCB slot. Do it again for each barrier in your design.
      </p>
      <h3>Your product</h3>
      <div className="calc-inputs">
        <label>How it connects to the mains {choose("connection", [["plug", "Plugs into a socket"], ["fixed", "Wired into the building installation"]])}</label>
        <label>Where it is used {choose("environment", [["indoor", "Home or office, indoors"], ["harsh", "Industrial, or outdoors"]])}</label>
        <label>Protection class {choose("productClass", [["II", "Class II: no protective earth"], ["I", "Class I: has a protective earth"]])}</label>
        <label className="span2">Barrier you are checking {choose("barrier", [
          ["mains_to_touchable", "Mains to touchable parts or the low-voltage output"],
          ["mains_to_earth", "Mains to earthed metal"],
          ["line_to_neutral", "Line to neutral, before the fuse"],
        ])}</label>
        <label className="wide"><input type="checkbox" checked={context.sealed} onChange={(e) => ctx("sealed", e.target.checked)} /> This area is potted, encapsulated or has a qualified conformal coating</label>
      </div>

      <h3>Set by the standard</h3>
      <dl className="settings">
        <dt>Overvoltage category</dt><dd><strong>{settings.overvoltageCategory}</strong>. {settings.reasons.overvoltageCategory}</dd>
        <dt>Pollution degree</dt><dd><strong>{settings.pollutionDegree}</strong>. {settings.reasons.pollutionDegree}</dd>
        <dt>Insulation</dt><dd><strong>{settings.insulation}</strong>. {settings.reasons.insulation}</dd>
      </dl>

      <h3>Your design</h3>
      <div className="calc-inputs">
        <label className="wide"><input type="checkbox" checked={values.connectedToMains} onChange={(e) => set("connectedToMains", e.target.checked)} /> This circuit is connected to the mains</label>
        <label>Mains voltage (V rms) {num("mainsVoltage")}</label>
        <label>
          Material group of PCB / plastic
          <select value={values.materialGroup} onChange={(e) => set("materialGroup", e.target.value as DesignValues["materialGroup"])}>
            {materialGroups.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
        </label>
        <label>Peak working voltage (V) {num("peakWorkingVoltage")}</label>
        <label>RMS working voltage (V) {num("rmsWorkingVoltage")}</label>
        <label>Altitude of use (m) {num("altitude")}</label>
      </div>
      <p className="hint">
        Measure the working voltages across the barrier on your prototype, including the transformer's
        ringing. The material group comes from the CTI on the laminate or plastic data sheet. Without a
        CTI, keep group III and type the group IIIb values in that column of your design tables.
      </p>

      {settings.insulation === "functional" ? (
        <p className="settle">
          <strong>No fixed distance for functional insulation.</strong> The lab shorts this barrier in
          the fault tests and checks that nothing hazardous happens, such as fire or a blown track
          that bridges to a safe part.
        </p>
      ) : empty ? (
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
