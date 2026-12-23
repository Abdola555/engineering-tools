import { z } from "zod";
import { choicesFor, markets, productFamilies, type ProductFamily } from "../questions";

// PROBLEM: one typing mistake in a rule file could hide a legal requirement.
// APPROACH: describe exactly what a correct file looks like, and refuse to
// start the app if a file does not match.

const isoDate = z.iso.date();

export type Condition =
  | { field: string; is: string }
  | { all: Condition[] }
  | { any: Condition[] };

// A condition can contain other conditions, so the schema must refer to itself.
// z.lazy delays that reference until the schema exists.
const conditionSchema: z.ZodType<Condition> = z.lazy(() =>
  z.union([
    z.strictObject({ field: z.string(), is: z.string() }),
    z.strictObject({ all: z.array(conditionSchema) }),
    // At least one item, because an empty "any" can never be true and the rule
    // would silently disappear.
    z.strictObject({ any: z.array(conditionSchema).min(1) }),
  ]),
);

const familySchema = z.enum(productFamilies.map((p) => p.value));

// Groups of verification tests. A rule names the groups whose tests its
// certificate or report depends on, so a card can list them.
export const testGroups = [
  { value: "safety", label: "Electrical safety" },
  { value: "plug", label: "Mains plug and cord" },
  { value: "emc", label: "EMC: emissions and immunity" },
  { value: "radio", label: "Radio" },
  { value: "battery", label: "Battery" },
  { value: "environment", label: "Water, dust and climate" },
  { value: "vehicle", label: "Vehicle" },
  { value: "cyber", label: "Cybersecurity" },
] as const;
const testGroupSchema = z.enum(testGroups.map((g) => g.value));

export const sourceSchema = z.strictObject({
  id: z.string().min(1),
  title: z.string().min(1),
  publisher: z.string().min(1),
  url: z.url({ protocol: /^https$/ }),
  // official = a law, regulator or public authority. secondary = anyone else.
  level: z.enum(["official", "secondary"]),
});

export const ruleSchema = z.strictObject({
  id: z.string().min(1),
  type: z.enum(["law", "standard", "certificate", "mark", "registration"]),
  title: z.string().min(1),
  // Which product families this rule was written for.
  families: z.array(familySchema).min(1),
  when: conditionSchema,
  // The strongest verdict this rule may give. Use "likely" when the final answer
  // depends on something the app does not ask, such as the customs code.
  verdict: z.enum(["required", "likely"]),
  why: z.string().min(1),
  whyNot: z.string().min(1),
  doneBy: z.string().min(1),
  nextAction: z.string().min(1),
  documents: z.array(z.string()),
  // Which groups of tests in data/tests.json this rule depends on.
  testGroups: z.array(testGroupSchema).optional(),
  validFrom: isoDate.nullable(),
  validTo: isoDate.nullable(),
  // A rule without a source is only an opinion, so at least one is needed.
  sourceIds: z.array(z.string()).min(1),
  // draft = nobody has read the source in full yet. verified = a person has.
  status: z.enum(["draft", "verified"]),
  lastChecked: isoDate,
});

export const marketFileSchema = z.strictObject({
  market: z.enum(markets.map((m) => m.value)),
  // Product families this file has been written for. For any other family the
  // app says "no answer yet" and never implies that nothing is required.
  covers: z.array(familySchema),
  rules: z.array(ruleSchema),
});

// A database of approved products. It can support or question an answer, but it
// never decides one, so it is kept apart from the sources that rules use.
export const lookupSchema = z.strictObject({
  id: z.string().min(1),
  name: z.string().min(1),
  url: z.url({ protocol: /^https$/ }),
  markets: z.array(z.enum(markets.map((m) => m.value))).min(1).nullable(), // null = any market
  when: conditionSchema,
  lookFor: z.string().min(1),
  limit: z.string().min(1), // required, so no site is shown without its weakness
});

// One verification test. Name the test and explain it in your own words: IEC
// terms do not allow copying its test levels, limits or clause text.
export const verificationTestSchema = z.strictObject({
  id: z.string().min(1),
  group: testGroupSchema,
  name: z.string().min(1),
  standard: z.string().min(1),
  families: z.array(familySchema).min(1),
  when: conditionSchema,
  checks: z.string().min(1),
  // What the test means for the design: the parameters it drives, in your own words.
  design: z.string().min(1),
  note: z.string().min(1).optional(),
});

export type Lookup = z.infer<typeof lookupSchema>;
export type VerificationTest = z.infer<typeof verificationTestSchema>;
export type TestGroup = z.infer<typeof testGroupSchema>;
export type Source = z.infer<typeof sourceSchema>;
export type Rule = z.infer<typeof ruleSchema>;
export type MarketFile = z.infer<typeof marketFileSchema>;

/** Checks all files together and returns them typed, or throws a clear error. */
export function checkData(rawSources: unknown, rawMarkets: unknown[], rawLookups: unknown = [], rawTests: unknown = []) {
  const sources = z.array(sourceSchema).parse(rawSources);
  const marketFiles = z.array(marketFileSchema).parse(rawMarkets);
  const lookups = z.array(lookupSchema).parse(rawLookups);
  const tests = z.array(verificationTestSchema).parse(rawTests);

  failOnDuplicates("source id", sources.map((s) => s.id));
  failOnDuplicates("market", marketFiles.map((m) => m.market));
  failOnDuplicates("rule id", marketFiles.flatMap((m) => m.rules.map((r) => r.id)));

  failOnDuplicates("lookup id", lookups.map((l) => l.id));
  failOnDuplicates("test id", tests.map((t) => t.id));

  // Zod checks one record at a time, so links between files are checked here.
  const knownSources = new Set(sources.map((s) => s.id));
  for (const rule of marketFiles.flatMap((m) => m.rules)) {
    for (const id of rule.sourceIds) {
      if (!knownSources.has(id)) {
        throw new Error(`Rule ${rule.id} uses source ${id}, which is not in data/sources.json`);
      }
    }
    checkFields(`Rule ${rule.id}`, rule.families, rule.when);
  }
  for (const test of tests) checkFields(`Test ${test.id}`, test.families, test.when);
  return { sources, marketFiles, lookups, tests };
}

// A field the user is never asked about would make a condition "unknown" for
// ever, so each family must really see every question the condition depends on.
function checkFields(name: string, families: readonly ProductFamily[], when: Condition) {
  for (const family of families) {
    for (const { field, is } of fieldsIn(when)) {
      const known = choicesFor(field, family)?.some((c) => c.value === is);
      // "unknown" is not allowed in a rule: the engine handles it for all rules.
      if (!known || is === "unknown") {
        throw new Error(`${name}: "${field}" is never "${is}" for ${family}. See src/questions.ts`);
      }
    }
  }
}

/** Lists every field used in a condition, however deeply it is nested. */
function fieldsIn(condition: Condition): { field: string; is: string }[] {
  if ("field" in condition) return [condition];
  return ("all" in condition ? condition.all : condition.any).flatMap(fieldsIn);
}

function failOnDuplicates(what: string, values: string[]) {
  const repeated = values.find((value, i) => values.indexOf(value) !== i);
  if (repeated) throw new Error(`Duplicate ${what}: ${repeated}`);
}
