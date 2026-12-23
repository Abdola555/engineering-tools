import { useState } from "react";
import { typeOf } from "../productTypes";
import type { Answers } from "../questions";
import { deleteProduct, exportProduct, importProduct, latest, loadProducts, type SavedProduct } from "../storage";

type Props = {
  onNew: () => void;
  /** Opens a saved version: its answers, and the product it belongs to. */
  onOpen: (answers: Answers, product: SavedProduct) => void;
  onTables: () => void;
};

export function HomeScreen({ onNew, onOpen, onTables }: Props) {
  const [products, setProducts] = useState(loadProducts);
  const [error, setError] = useState("");

  async function openFile(file: File | undefined) {
    if (!file) return;
    try {
      const product = await importProduct(file);
      setProducts(loadProducts());
      setError("");
      onOpen(latest(product).answers, loadProducts().find((p) => p.id === product.id)!);
    } catch {
      setError("This file is not a product saved by this app.");
    }
  }

  return (
    <>
      <h1>What does my product need?</h1>
      <p className="lead">
        Find the standards and certificates your product is likely to need, the tests it must pass,
        and what they mean for your design.
      </p>
      <div className="actions">
        <button type="button" onClick={onNew}>New product</button>
        <label className="button quiet">
          Open a saved file
          <input type="file" accept=".json,application/json" className="visually-hidden"
            onChange={(e) => { void openFile(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        <button type="button" className="quiet" onClick={onTables}>Design tables</button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}

      <section>
        <h2>My products</h2>
        {products.length === 0 ? (
          <p className="hint">
            Nothing saved yet. After you see a result, press “Save” to keep the answers here. Each
            save adds a version, so you can go back to an older one.
          </p>
        ) : (
          <ul className="products">
            {products.map((p) => (
              <ProductRow key={p.id} product={p} onOpen={onOpen}
                onDelete={() => { deleteProduct(p.id); setProducts(loadProducts()); }} />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function ProductRow({ product, onOpen, onDelete }: { product: SavedProduct; onOpen: Props["onOpen"]; onDelete: () => void }) {
  // The newest version is chosen first; older ones stay one click away.
  const [index, setIndex] = useState(product.versions.length - 1);
  const version = product.versions[index]!;
  return (
    <li>
      <div>
        <strong>{product.name}</strong>
        <span className="hint"> · {typeOf(latest(product).answers).label}</span>
      </div>
      <div className="row-actions">
        <label>
          <span className="visually-hidden">Version of {product.name}</span>
          <select value={index} onChange={(e) => setIndex(Number(e.target.value))}>
            {product.versions.map((v, i) => (
              <option key={v.savedAt} value={i}>
                Version {i + 1}, {new Date(v.savedAt).toLocaleString()}{v.note ? `: ${v.note}` : ""}
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={() => onOpen(version.answers, product)}>Open</button>
        <button type="button" className="quiet" onClick={() => exportProduct(product)}>Save to file</button>
        <button type="button" className="quiet"
          onClick={() => { if (confirm(`Delete “${product.name}” and all its versions?`)) onDelete(); }}>
          Delete
        </button>
      </div>
    </li>
  );
}
