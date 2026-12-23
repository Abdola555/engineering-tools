import { useState } from "react";
import type { DesignTables } from "../engine/insulation";
import { exportTables, importTables, loadTables, saveTables } from "../storage";

// Each table is edited as a grid of text cells and turned into numbers on save.
// `toCells` and `fromCells` convert between the grid and the stored shape.
type Spec = {
  key: "mainsTransient" | "clearance" | "creepage" | "altitude";
  title: string;
  hint: string;
  headers: string[];
  toCells: (tables: DesignTables) => number[][];
  fromCells: (rows: number[][]) => DesignTables[Spec["key"]];
};

const specs: Spec[] = [
  {
    key: "mainsTransient",
    title: "Mains transient voltage",
    hint: "From the table that gives the mains transient voltage for each nominal mains voltage and overvoltage category.",
    headers: ["Mains up to (V rms)", "Cat. I (V peak)", "Cat. II", "Cat. III", "Cat. IV"],
    toCells: (t) => t.mainsTransient.map((r) => [r.upTo, r.I, r.II, r.III, r.IV]),
    fromCells: (rows) => rows.map(([upTo, I, II, III, IV]) => ({ upTo: upTo!, I: I!, II: II!, III: III!, IV: IV! })),
  },
  {
    key: "clearance",
    title: "Clearance",
    hint: "From the table that gives the minimum clearance for each required withstand voltage. Values in mm.",
    headers: ["Withstand up to (V peak)", "Basic PD1", "Basic PD2", "Basic PD3", "Reinf. PD1", "Reinf. PD2", "Reinf. PD3"],
    toCells: (t) => t.clearance.map((r) => [r.upTo, ...r.basic, ...r.reinforced]),
    fromCells: (rows) => rows.map(([upTo, b1, b2, b3, r1, r2, r3]) => ({ upTo: upTo!, basic: [b1!, b2!, b3!], reinforced: [r1!, r2!, r3!] })),
  },
  {
    key: "creepage",
    title: "Creepage (basic insulation)",
    hint: "From the table that gives the minimum creepage for each RMS working voltage. Values in mm. MG = material group.",
    headers: ["Working up to (V rms)", "PD1", "PD2 MG I", "PD2 MG II", "PD2 MG III", "PD3 MG I", "PD3 MG II", "PD3 MG III"],
    toCells: (t) => t.creepage.map((r) => [r.upTo, r.pd1, ...r.pd2, ...r.pd3]),
    fromCells: (rows) => rows.map(([upTo, p1, a, b, c, d, e, f]) => ({ upTo: upTo!, pd1: p1!, pd2: [a!, b!, c!], pd3: [d!, e!, f!] })),
  },
  {
    key: "altitude",
    title: "Altitude correction for clearance",
    hint: "Optional. Without it, the app uses a factor of 1 up to 2000 m and stops above that.",
    headers: ["Altitude up to (m)", "Factor"],
    toCells: (t) => t.altitude.map((r) => [r.upTo, r.factor]),
    fromCells: (rows) => rows.map(([upTo, factor]) => ({ upTo: upTo!, factor: factor! })),
  },
];

type Grids = Record<Spec["key"], string[][]>;

function gridsOf(tables: DesignTables): Grids {
  return Object.fromEntries(specs.map((s) => [s.key, s.toCells(tables).map((r) => r.map(String))])) as Grids;
}

export function DesignTablesScreen({ onHome }: { onHome: () => void }) {
  const [tables, setTables] = useState(loadTables);
  const [grids, setGrids] = useState(() => gridsOf(tables));
  const [edition, setEdition] = useState(tables.edition);
  const [factor, setFactor] = useState(String(tables.reinforcedCreepageFactor));
  const [message, setMessage] = useState("");

  /** Saves what is on the screen. Returns the tables, or null when a cell is wrong. */
  function save(): DesignTables | null {
    try {
      const next: DesignTables = { ...tables, edition: edition.trim(), reinforcedCreepageFactor: parse(factor, "the reinforced creepage factor") };
      for (const spec of specs) {
        const rows = grids[spec.key]
          .filter((row) => row.some((cell) => cell.trim() !== "")) // empty rows are ignored
          .map((row, i) => row.map((cell, j) => parse(cell, `${spec.title}, row ${i + 1}, “${spec.headers[j]}”`)));
        (next as Record<string, unknown>)[spec.key] = spec.fromCells(rows);
      }
      saveTables(next);
      setTables(next);
      setMessage("Saved on this computer.");
      return next;
    } catch (e) {
      setMessage((e as Error).message);
      return null;
    }
  }

  async function open(file: File | undefined) {
    if (!file) return;
    try {
      const loaded = await importTables(file);
      setTables(loaded);
      setGrids(gridsOf(loaded));
      setEdition(loaded.edition);
      setFactor(String(loaded.reinforcedCreepageFactor));
      setMessage("Opened and saved on this computer.");
    } catch {
      setMessage("This file is not a design tables file from this app.");
    }
  }

  const setCell = (key: Spec["key"], r: number, c: number, value: string) =>
    setGrids((g) => ({ ...g, [key]: g[key].map((row, i) => (i === r ? row.map((cell, j) => (j === c ? value : cell)) : row)) }));

  return (
    <>
      <div className="actions top">
        <button type="button" className="quiet" onClick={onHome}>Back to start</button>
      </div>
      <h1>Design tables</h1>
      <p className="lead">
        The insulation calculator needs the clearance and creepage tables from your copy of the
        safety standard, such as IEC 62368-1. Type them in once here. They stay on this computer:
        they are not part of the app, so they are never published with it. Use “Save to file” to
        share them with your team.
      </p>

      <div className="field">
        <label htmlFor="edition">Standard and edition the values come from</label>
        <input id="edition" type="text" value={edition} placeholder="IEC 62368-1:2023" onChange={(e) => setEdition(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="factor">Reinforced creepage = basic creepage ×</label>
        <p className="hint">As your standard states it.</p>
        <input id="factor" type="number" step="any" min="0" value={factor} onChange={(e) => setFactor(e.target.value)} />
      </div>

      {specs.map((spec) => (
        <section key={spec.key}>
          <h2>{spec.title}</h2>
          <p className="hint">{spec.hint} Rows are read from the lowest voltage up; the app uses the first row that covers your value, never a lower one.</p>
          <div className="grid-wrap">
            <table className="grid">
              <thead><tr>{spec.headers.map((h) => <th key={h} scope="col">{h}</th>)}<th /></tr></thead>
              <tbody>
                {grids[spec.key].map((row, r) => (
                  <tr key={r}>
                    {row.map((cell, c) => (
                      <td key={c}>
                        <input type="number" step="any" min="0" value={cell} aria-label={`${spec.title}, row ${r + 1}, ${spec.headers[c]}`}
                          onChange={(e) => setCell(spec.key, r, c, e.target.value)} />
                      </td>
                    ))}
                    <td>
                      <button type="button" className="quiet small" aria-label={`Remove row ${r + 1}`}
                        onClick={() => setGrids((g) => ({ ...g, [spec.key]: g[spec.key].filter((_, i) => i !== r) }))}>×</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button type="button" className="quiet small"
            onClick={() => setGrids((g) => ({ ...g, [spec.key]: [...g[spec.key], spec.headers.map(() => "")] }))}>
            Add row
          </button>
        </section>
      ))}

      <div className="actions sticky">
        <button type="button" onClick={() => save()}>Save tables</button>
        <button type="button" className="quiet" onClick={() => { const saved = save(); if (saved) exportTables(saved); }}>Save to file</button>
        <label className="button quiet">
          Open a file
          <input type="file" accept=".json,application/json" className="visually-hidden"
            onChange={(e) => { void open(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
      </div>
      {message && <p role="status">{message}</p>}
    </>
  );
}

function parse(text: string, where: string): number {
  const value = Number(text);
  if (text.trim() === "" || !Number.isFinite(value) || value < 0) throw new Error(`Check ${where}: “${text}” is not a number.`);
  return value;
}
