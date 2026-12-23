import { z } from "zod";
import { designTablesSchema, emptyTables, type DesignTables } from "./engine/insulation";
import { markets, productFamilies, type Answers } from "./questions";

// PROBLEM: filling the whole form again to change one feature wastes time, and
// a design changes over months, so old answers are worth keeping.
// APPROACH: save each product with all its versions, on this computer and in a
// file that can be kept with the project or sent to a colleague.

const answersSchema = z.object({
  productFamily: z.enum(productFamilies.map((p) => p.value)),
  productType: z.string().optional(),
  description: z.string(),
  markets: z.array(z.enum(markets.map((m) => m.value))),
  launchDate: z.string().nullable(),
  choices: z.record(z.string(), z.string()),
});

const versionSchema = z.object({ savedAt: z.string(), note: z.string(), answers: answersSchema });

const productSchema = z.object({
  id: z.string(),
  name: z.string(),
  versions: z.array(versionSchema).min(1),
});

export type SavedVersion = z.infer<typeof versionSchema>;
export type SavedProduct = z.infer<typeof productSchema>;

const KEY = "compliance-app.products";
const FILE_KIND = "compliance-app product";

/** All saved products, newest change first. A damaged store gives an empty list. */
export function loadProducts(): SavedProduct[] {
  try {
    const list = z.array(productSchema).parse(JSON.parse(localStorage.getItem(KEY) ?? "[]"));
    return list.sort((a, b) => latest(b).savedAt.localeCompare(latest(a).savedAt));
  } catch {
    return [];
  }
}

function store(list: SavedProduct[]) {
  localStorage.setItem(KEY, JSON.stringify(list));
}

export function latest(product: SavedProduct): SavedVersion {
  return product.versions[product.versions.length - 1]!;
}

/**
 * Adds a version to a product, or creates the product when `id` is null.
 * Returns the product's id.
 */
export function saveVersion(id: string | null, name: string, answers: Answers, note: string): string {
  const list = loadProducts();
  const version: SavedVersion = { savedAt: new Date().toISOString(), note, answers };
  const existing = id ? list.find((p) => p.id === id) : undefined;
  if (existing) {
    existing.name = name;
    existing.versions.push(version);
    store(list);
    return existing.id;
  }
  const product = { id: crypto.randomUUID(), name, versions: [version] };
  store([...list, product]);
  return product.id;
}

export function deleteProduct(id: string) {
  store(loadProducts().filter((p) => p.id !== id));
}

/** Downloads one product, with all its versions, as a .json file. */
export function exportProduct(product: SavedProduct) {
  download(`${product.name.replace(/[^\w\- ]+/g, "").trim() || "product"}.json`, { kind: FILE_KIND, product });
}

/**
 * Reads a file made by exportProduct and adds it to the list. A product that is
 * already saved gets the versions it does not have yet, so nothing is lost.
 */
export async function importProduct(file: File): Promise<SavedProduct> {
  const data = z.object({ kind: z.literal(FILE_KIND), product: productSchema }).parse(JSON.parse(await file.text()));
  const incoming = data.product;
  const list = loadProducts();
  const existing = list.find((p) => p.id === incoming.id);
  if (existing) {
    const known = new Set(existing.versions.map((v) => v.savedAt));
    existing.versions.push(...incoming.versions.filter((v) => !known.has(v.savedAt)));
    existing.versions.sort((a, b) => a.savedAt.localeCompare(b.savedAt));
    store(list);
    return existing;
  }
  store([...list, incoming]);
  return incoming;
}

// The design tables hold values copied from the user's own copy of a standard.
// They are kept on this computer only and never built into the app.
const TABLES_KEY = "compliance-app.design-tables";

export function loadTables(): DesignTables {
  try {
    return designTablesSchema.parse(JSON.parse(localStorage.getItem(TABLES_KEY) ?? "null"));
  } catch {
    return emptyTables;
  }
}

export function saveTables(tables: DesignTables) {
  localStorage.setItem(TABLES_KEY, JSON.stringify(designTablesSchema.parse(tables)));
}

export function exportTables(tables: DesignTables) {
  download("design-tables.json", { kind: TABLES_KIND, tables });
}

export async function importTables(file: File): Promise<DesignTables> {
  const data = z.object({ kind: z.literal(TABLES_KIND), tables: designTablesSchema }).parse(JSON.parse(await file.text()));
  saveTables(data.tables);
  return data.tables;
}

const TABLES_KIND = "compliance-app design tables";

function download(fileName: string, content: unknown) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([JSON.stringify(content, null, 2)], { type: "application/json" }));
  link.download = fileName;
  link.click();
  // Freed a moment later: freeing it at once can cancel the download.
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
