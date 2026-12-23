import type { Assessment, Requirement, Verdict } from "../engine/assess";
import { testPlan, testsForRule, type ApplicableTest, type PlannedTest } from "../engine/testPlan";
import { checkSheet, markets, productFamilies, questions, type Answers } from "../questions";
import { testGroups, type Lookup } from "../schema/schema";

const verdictLabels: Record<Verdict, string> = {
  required: "Required",
  likely: "Likely, confirm first",
  not_required: "Not required",
};

type Props = {
  answers: Answers;
  assessment: Assessment;
  labQuestions: string[];
  lookups: Lookup[];
  /** The verification tests that apply to this product. */
  tests: ApplicableTest[];
  onChange: () => void;
};

export function ResultPage({ answers, assessment, labQuestions, lookups, tests, onChange }: Props) {
  return (
    <>
      <h1>{assessment.kind === "specialist" ? "Talk to a specialist first" : "What your product needs"}</h1>
      <p className="lead">{describe(answers)}</p>
      <div className="actions">
        <button type="button" onClick={onChange}>Change answers</button>
        {assessment.kind === "answer" && (
          // The browser's print window can save a PDF, so no PDF library is needed.
          <button type="button" className="quiet" onClick={() => window.print()}>Print or save as PDF</button>
        )}
      </div>

      {assessment.kind === "specialist" ? (
        <>
          {assessment.because.length > 0 && (
            <>
              <p>You said:</p>
              <ul>{assessment.because.map((b) => <li key={b}>{b}</li>)}</ul>
            </>
          )}
          <p className="after-list">
            Products like this follow their own laws, and this app does not cover them. Ask a test
            lab that works with your product type before you start the layout.
          </p>
        </>
      ) : (
        <>
          {assessment.settleFirst.length > 0 && (
            <div className="settle">
              <strong>Settle these first.</strong> You were not sure about them, and a “yes” would
              bring special laws that change the whole answer:
              <ul>{assessment.settleFirst.map((s) => <li key={s}>{s}</li>)}</ul>
            </div>
          )}
          {assessment.markets.map(({ market, covered, requirements }) => (
            <section key={market}>
              <h2>{labelOf(markets, market)}</h2>
              {covered ? (
                <MarketResult requirements={requirements} tests={tests} />
              ) : (
                <p className="no-answer">
                  <strong>No answer yet.</strong> The rules for this product and market have not been
                  written. This does not mean that nothing is required.
                </p>
              )}
            </section>
          ))}
          {tests.length > 0 && <TestPlan plan={testPlan(tests, assessment)} />}
          {labQuestions.length > 0 && (
            <section>
              <h2>Questions to ask the lab or the authority</h2>
              <p>Your answers raise these points. The app has no confirmed rule for them.</p>
              <ul>{labQuestions.map((q) => <li key={q}>{q}</li>)}</ul>
            </section>
          )}
          {lookups.length > 0 && <SimilarProducts lookups={lookups} />}
        </>
      )}
    </>
  );
}

function SimilarProducts({ lookups }: { lookups: Lookup[] }) {
  return (
    <section>
      <h2>Double-check with similar products</h2>
      <p>
        Find a product like yours that is already approved and compare its standards with this list.
        If they differ, ask a test lab why. If you find nothing, that does not mean no approval is
        needed.
      </p>
      <ul className="lookups">
        {lookups.map((l) => (
          <li key={l.id}>
            <a href={l.url} target="_blank" rel="noreferrer">{l.name}</a>
            <p>{l.lookFor}</p>
            <p className="hint">Limit: {l.limit}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * The verification guide: every test once, grouped, as a checklist to work
 * through with the lab. Ticks are not saved; they are for the printed page.
 */
function TestPlan({ plan }: { plan: PlannedTest[] }) {
  return (
    <section className="test-plan">
      <h2>Verification test plan</h2>
      <p>
        Work through this list with your test lab. It names each test your product will likely face
        and says what it checks. The test levels and pass limits are in the standards themselves: buy
        the edition that your lab will test to.
      </p>
      {testGroups.map((g) => {
        const group = plan.filter((p) => p.test.group === g.value);
        if (group.length === 0) return null;
        // Rules link to whole groups, so every test in a group has the same requirements.
        const neededFor = [...new Set(group[0]!.neededFor.map(({ market, rule }) => `${labelOf(markets, market)}: ${rule.title}`))];
        return (
          <div key={g.value}>
            <h3>{g.label}</h3>
            <p className="needed">
              {neededFor.length > 0
                ? <>Needed for: {neededFor.join("; ")}.</>
                : "No confirmed rule in your markets asks for these yet. Ask the lab which of them to run."}
            </p>
            <ul className="plan">
              {group.map(({ test, certain }) => (
                <li key={test.id}>
                  <label>
                    <input type="checkbox" /> <strong>{test.name}</strong>
                  </label>
                  <p className="standard">{test.standard}</p>
                  <p>{test.checks}</p>
                  {test.note && <p className="hint">Note: {test.note}</p>}
                  {!certain && <p className="hint">This depends on a question you were not sure about.</p>}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}

function MarketResult({ requirements, tests }: { requirements: Requirement[]; tests: ApplicableTest[] }) {
  const needed = requirements.filter((r) => r.verdict !== "not_required");
  const notNeeded = requirements.filter((r) => r.verdict === "not_required");
  return (
    <>
      {needed.map((r) => <Card key={r.rule.id} requirement={r} tests={testsForRule(r.rule, tests)} />)}
      {notNeeded.length > 0 && <h3>Does not apply to your answers</h3>}
      {notNeeded.map((r) => <Card key={r.rule.id} requirement={r} tests={[]} />)}
    </>
  );
}

function Card({ requirement, tests }: { requirement: Requirement; tests: ApplicableTest[] }) {
  const { rule, verdict, reason, doubts, sources } = requirement;
  const applies = verdict !== "not_required";
  return (
    <article className={verdict}>
      <header>
        <h4>{rule.title}</h4>
        {/* The verdict is written in words, so it never depends on colour alone. */}
        <span className="verdict">{verdictLabels[verdict]}</span>
      </header>
      <p>{reason}</p>
      {applies && (
        <dl>
          <dt>Next step</dt>
          <dd>{rule.nextAction}</dd>
          <dt>Who does it</dt>
          <dd>{rule.doneBy}</dd>
          {rule.documents.length > 0 && (
            <>
              <dt>Prepare</dt>
              <dd><ul>{rule.documents.map((d) => <li key={d}>{d}</li>)}</ul></dd>
            </>
          )}
          {tests.length > 0 && (
            <>
              <dt>Tests to pass</dt>
              <dd>
                <ul className="tests">
                  {tests.map(({ test, certain }) => (
                    <li key={test.id}>
                      {test.name}
                      {!certain && <span className="hint"> (if it applies)</span>}
                    </li>
                  ))}
                </ul>
                <span className="hint">Details in the test plan below.</span>
              </dd>
            </>
          )}
        </dl>
      )}
      {doubts.length > 0 && (
        <div className="doubts">
          <strong>{applies ? "Why you should confirm" : "Before you rely on this"}</strong>
          <ul>{doubts.map((d) => <li key={d}>{d}</li>)}</ul>
        </div>
      )}
      <p className="sources">
        Type: {rule.type}. Checked {rule.lastChecked}. Source:{" "}
        {sources.map((s, i) => (
          <span key={s.id}>
            {i > 0 && "; "}
            <a href={s.url} target="_blank" rel="noreferrer">{s.publisher}</a>
          </span>
        ))}
      </p>
    </article>
  );
}

/** Repeats the answers at the top, so a printed page makes sense on its own. */
function describe(answers: Answers): string {
  const family = labelOf(productFamilies, answers.productFamily);
  if (answers.productFamily === "specialist") return family;
  // Questions that were not shown have no answer, so they are skipped.
  const parts = questions
    .filter((q) => answers.choices[q.id] !== undefined)
    .map((q) => `${q.text} ${labelOf(q.choices, answers.choices[q.id]!)}.`);
  const yes = checkSheet.filter((c) => answers.choices[c.id] === "yes").map((c) => c.text);
  if (yes.length > 0) parts.push(`Also: ${yes.join("; ")}.`);
  if (answers.launchDate) parts.push(`Launch: ${answers.launchDate}.`);
  // The long family label is only for choosing, so use the user's own words here.
  const name = answers.productFamily === "other_device" ? answers.description || "Unnamed device" : family;
  return `${name}. ${parts.join(" ")}`;
}

function labelOf(choices: readonly { value: string; label: string }[], value: string): string {
  return choices.find((c) => c.value === value)?.label ?? value;
}
