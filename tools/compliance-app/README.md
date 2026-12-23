# What does my product need?

A free web app that helps hardware designers find the standards and certificates their product is likely to need. It shows the source behind each answer.

**Working now, for Egypt (the main market) and Saudi Arabia:** power adapters and chargers, and any other device through a check sheet of its features, so it needs no product name.

**Verification guide:** each result card lists the tests the product must pass (for example surge, ESD, hi-pot, radio and battery tests), and the result page ends with a full test plan to tick off with your lab.

**Also in the app:**

- **Product types** on the first page, such as LED driver, smart plug or IoT sensor. Each one fills in its usual answers.
- **My products:** save a result, and each save becomes a version. Reopen any version from the start page and change one answer instead of filling in everything again. "Save to file" and "Open a saved file" move products between computers.
- **Design guidance:** each test says what it means for your design. An insulation calculator gives clearance and creepage in mm from the tables you enter on the **Design tables** page (see the limits below).
- **Existing products close to yours:** search links built from your answers (shops in your markets, FCC ID, Digi-Key).

**Not written yet:** the EU. The app says "No answer yet" for it.

## Open it without installing anything

- **Online:** https://abdola555.github.io/engineering-tools/tools/compliance-app/app/
- **Offline:** download [`app/index.html`](app/index.html) (open it, then the "Download raw file" button) and double-click it. It is one file with everything inside, so it works without internet.
- **Windows program:** download `ComplianceApp-<version>.exe` from the repository's Releases page.

Saved products and design tables stay in the browser or program you used. Use "Save to file" to move them.

## Run it from the source code

You need [Node.js](https://nodejs.org) 22.12 or newer. Open this folder in VS Code, open the terminal, and run:

```
npm install
npm run dev
```

Then open the address it prints, usually http://localhost:5173.

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the app and refreshes it when you save a file |
| `npm run check` | Checks the code, the rule files and the test products |
| `npm run build` | Creates the website as one file, `dist/index.html` |
| `npm run html` | Updates `app/index.html`, the one-file version that is published |
| `npm run app` | Runs the app as a desktop program |
| `npm run exe` | Creates the Windows program in `release/` |

## What to edit

| To change | Edit |
| --- | --- |
| A rule for Egypt | `data/rules/eg.json` |
| A rule for Saudi Arabia | `data/rules/sa.json` |
| A source | `data/sources.json` |
| A site for finding similar products | `data/lookups.json` |
| A verification test, or when it applies | `data/tests.json` |
| Which tests a rule needs | `testGroups` in the rule, for example `["safety", "emc"]` |
| A question or a check-sheet line | `src/questions.ts` |
| A product type, its usual answers or its search words | `src/productTypes.ts` |
| The expected answers for known products | `tests/products/` |

Run `npm run check` after every change.

## Why nothing says "Required" yet

"Required" appears only when a rule has an official source, was checked in the last six months, and is marked `verified`. The rule must also allow it: rules with `"verdict": "likely"` never go higher, because the answer depends on something the app does not ask. Every rule starts as `draft`, so every answer says "Likely, confirm first".

To verify a rule:

1. Open its source links and read the full text.
2. Correct the rule if the source says something different.
3. If the only source is a lab or trade body, find the regulator's own page and add it to `sources.json` as `official`.
4. Set `"status": "verified"` and update `lastChecked`.

Start with `EG-PLUG`. It has one short official source.

Confirm these points for Egypt with the authority:

- **EMC:** no obligatory Egyptian EMC standard was confirmed, so the app asks it as a question for the lab.
- **EOS certificate or quality mark:** it is not confirmed which local products need one.
- **Decree 96/2022:** it was amended in 2022, and its use today is not confirmed.
- **GPS licence:** it is not confirmed who must hold it.

## Two limits to keep

- **No tables, limits or clause text from IEC standards.** IEC's [webstore terms](https://webstore.iec.ch/en/terms-conditions) restrict using its publications to develop software. Name the standard and explain it in your own words. This applies to `data/tests.json` too: name each test and say what it checks, but leave out test levels and pass limits.
- **Clearance and creepage values are never in the code.** Each user types them from their own copy of the standard on the Design tables page. They are kept on that computer, or in a file the team shares privately. Never add that file to this repository.
- **Similar products are a cross-check.** They never decide a verdict.

This app is a first guide, not legal advice.

To learn how the code works, read [WALKTHROUGH.md](WALKTHROUGH.md).
