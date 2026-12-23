# How the code works

Read this with the files open beside it. Each part has the same four steps: the problem, the approach, how the approach becomes code, and the code line by line.

The path of one answer through the app:

```
questions.ts  ->  condition.ts  ->  assess.ts  ->  ResultPage.tsx
 (answers)        (does it         (how sure       (cards on
                   apply?)          are we?)        the screen)
```

---

## 1. A rule: `data/rules/eg.json`

**Hint:** this file holds the knowledge. It has no program code, only facts and their sources.

**The problem.** Rules change often. If they were inside the code, each correction could break the app.

**The approach.** Treat a rule like a row in a component table: fixed columns, one record per part.

**How it becomes code.** Each rule is a JSON record, and `when` says which answers switch it on.

```json
"when": { "field": "powerSource", "is": "mains" },
"why": "The Egyptian standard for household plugs and sockets is obligatory.",
"sourceIds": ["EOS-133"],
"status": "draft"
```

**Line by line.**

- `when`: the rule applies if the answer to the question `powerSource` is `mains`.
- `why`: the sentence the user reads.
- `sourceIds`: the proof. These names must exist in `data/sources.json`.
- `status`: `draft` until you have read the full source yourself.

---

## 2. The file check: `src/schema/schema.ts`

**Hint:** this is the incoming inspection. A bad rule file is stopped before the app uses it.

**The problem.** If you type `hasRadoi` instead of `hasRadio`, the rule never matches, and a legal requirement disappears without any error.

**The approach.** Describe a correct file exactly, and refuse anything else.

**How it becomes code.** The Zod library lets us write that description, and `parse` compares the file with it.

```ts
sourceIds: z.array(z.string()).min(1),
status: z.enum(["draft", "verified"]),
lastChecked: isoDate,
```

**Line by line.**

- `z.array(z.string()).min(1)`: a list of texts with at least one item, so a rule without a source fails.
- `z.enum([...])`: only these two words are allowed.
- `isoDate`: a real date written as `2026-12-23`.

---

## 3. Does the rule apply? `src/engine/condition.ts`

**Hint:** this function compares one rule with the user's answers and returns true, false or unknown.

**The problem.** Users will answer "I don't know yet". Treating that as "no" would hide a requirement.

**The approach.** Use three states, like a logic simulator with 0, 1 and X. In an AND gate, a 0 on one input gives 0 even if the other input is X. We use the same idea.

**How it becomes code.** First check for the state that settles the result, then check for unknown.

```ts
const results = condition.all.map((c) => evaluate(c, answers));
if (results.includes("false")) return "false";
return results.includes("unknown") ? "unknown" : "true";
```

**Line by line.**

- `condition.all.map(...)`: evaluate every part and collect the results in a list. The function calls itself, so conditions can contain other conditions.
- `includes("false")`: one definite "false" settles an "all" condition.
- `? :`: a short if/else. If any part is unknown, the result is unknown. Otherwise it is true.

---

## 4. How sure are we? `src/engine/assess.ts`

**Hint:** this function turns "it applies" into the verdict that the user sees.

**The problem.** A rule can match the answers and still be weak: an old check, no official source, or nobody has reviewed it.

**The approach.** Collect every reason for doubt in a list. Say "Required" only when the list is empty.

**How it becomes code.** `findDoubts` fills the list, and one line reads it.

```ts
const doubts = findDoubts(rule, sources, today);
// ...
verdict: doubts.length === 0 ? "required" : "likely",
```

**Line by line.**

- `findDoubts(...)`: checks the source level, the review status and the age of the last check.
- `doubts.length === 0`: no doubts, so the verdict is "required". Otherwise it is "likely".
- The same list is shown on the card, so the user can see why the answer is not certain.

---

## 5. Known answers: `tests/products/saudi-arabia.test.ts`

**Hint:** these are your golden samples. The app must always give the right answer for them.

**The problem.** Editing one rule can change the answer for a product you were not thinking about.

**The approach.** Keep products whose answers you know, and test them after every change.

**How it becomes code.** Each test names a product and the exact list of rules it should trigger.

```ts
it("car charger: no mains plug and no G-Mark", () => {
  expect(neededFor(charger({ powerSource: "low_voltage" })))
    .toEqual(["SA-EMC", "SA-IECEE", "SA-SABER-SHIPMENT", "SA-SAFETY-STANDARD"]);
});
```

**Line by line.**

- `it("...")`: the name of the test in plain words.
- `neededFor(charger({ powerSource: "low_voltage" }))`: take the normal phone charger and change one answer.
- `toEqual([...])`: the list must match exactly. A missing or extra rule fails the test.

---

## 6. A device with no name: `checkSheet` in `src/questions.ts`

**Hint:** this list describes a device by its features, so the user never has to know its official name.

**The problem.** A box with sensors may not match any product name, but it still has rules to follow.

**The approach.** Work like a parametric search for a component. You do not need the part number if you know the voltage, the package and the current. Here the parameters are the battery, the radio, the mains and the place of use.

**How it becomes code.** Each feature is one line, and its settings say what a "yes" leads to.

```ts
{ id: "hasBattery", text: "It contains a battery", askLab: "Which safety and transport tests..." },
{ id: "measuresBody", text: "It measures the body or helps with a health decision", specialist: true },
```

**Line by line.**

- `id`: the short code. A rule can use it, for example `{ "field": "hasBattery", "is": "yes" }`.
- `text`: the line that the user reads.
- `askLab`: a question for the test lab. The app shows it for "Yes" and "Not sure", because it has no confirmed rule yet.
- `specialist: true`: a "Yes" stops the app, because special laws apply.

---

## Your first exercise

1. Open the source link of `EG-PLUG` and check that “Obligatory Status” says “Obligatory”.
2. If it agrees with the rule, change `"draft"` to `"verified"` for that rule in `data/rules/eg.json`.
3. Run `npm run dev` and answer the questions for a phone charger made in Egypt.
4. That card should now say **Required**, and the others should still say **Likely, confirm first**.
