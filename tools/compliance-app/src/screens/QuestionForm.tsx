import { useState, type FormEvent } from "react";
import { productTypes, typeOf } from "../productTypes";
import {
  checkChoices,
  checkSheet,
  markets,
  questions,
  type Answers,
  type Choice,
  type Market,
} from "../questions";

type Props = { initial: Answers | null; onSubmit: (answers: Answers) => void; onHome: () => void };

export function QuestionForm({ initial, onSubmit, onHome }: Props) {
  // Kept in state because the type decides which questions are shown.
  const [typeValue, setTypeValue] = useState<string | undefined>(initial ? typeOf(initial).value : undefined);
  const type = productTypes.find((t) => t.value === typeValue);
  const family = type?.family;
  const shown = questions.filter((q) => family && q.families.includes(family));
  const firstMarkets = initial?.markets.length ? initial.markets : [markets[0].value];
  // Saved answers win for the saved type. A newly chosen type fills in its usual answers.
  const sameType = initial && type && typeOf(initial).value === type.value;
  const defaults: Record<string, string> = sameType ? initial.choices : { ...initial?.choices, ...type?.presets };

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); // stop the browser from reloading the page
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();

    // Only questions on the screen are in the form, so hidden ones are left out.
    const ids = [...questions, ...checkSheet].map((q) => q.id).filter((id) => form.has(id));
    onSubmit({
      productFamily: type!.family,
      productType: type!.value,
      description: text("description"),
      markets: form.getAll("markets") as Market[],
      launchDate: text("launchDate") || null, // an empty date box gives ""
      choices: Object.fromEntries(ids.map((id) => [id, text(id)])),
    });
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="actions top">
        <button type="button" className="quiet" onClick={onHome}>Back to start</button>
      </div>
      <h1>What does my product need?</h1>
      <p className="lead">
        Describe your design to see the standards and certificates it is likely to need, the tests
        it must pass, and the source for each one.
      </p>

      <fieldset>
        <legend>What are you designing?</legend>
        <p className="hint">Your choice fills in the usual answers below. You can change any of them.</p>
        <div className="types">
          {productTypes.map((t) => (
            <label key={t.value} className="type-card">
              <input
                type="radio"
                name="productType"
                value={t.value}
                defaultChecked={t.value === typeValue}
                onChange={() => setTypeValue(t.value)}
                required
              />
              <span>
                <strong>{t.label}</strong>
                <span className="hint">{t.examples}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {/* A new key re-creates the fields, so a newly chosen type shows its own answers. */}
      <div key={typeValue}>
      {family !== undefined && family !== "specialist" && (
        <div className="field">
          <label htmlFor="description">Describe it in one line</label>
          <p className="hint">Optional. It appears on the result, so a lab knows what you mean, and it is used to search for similar products.</p>
          <input
            id="description"
            name="description"
            type="text"
            maxLength={120}
            placeholder="Box that measures temperature and humidity in a store room"
            defaultValue={initial?.description}
          />
        </div>
      )}

      {shown.map((q) => (
        <Choices key={q.id} name={q.id} text={q.text} choices={q.choices} selected={defaults[q.id]} />
      ))}
      {family === "other_device" && <CheckSheet defaults={defaults} />}

      {/* No rules exist for a specialist product, so more questions would waste time. */}
      {family !== undefined && family !== "specialist" && (
        <>
          <fieldset>
            <legend>Where will you sell it?</legend>
            {markets.map((m) => (
              <label key={m.value} className="choice">
                <input
                  type="checkbox"
                  name="markets"
                  value={m.value}
                  defaultChecked={firstMarkets.includes(m.value)}
                  onChange={requireOneMarket}
                />
                {m.label}
              </label>
            ))}
          </fieldset>

          <div className="field">
            <label htmlFor="launchDate">When do you plan to launch?</label>
            <p className="hint">Optional. Rules change, so the date can change the answer.</p>
            <input id="launchDate" name="launchDate" type="date" defaultValue={initial?.launchDate ?? ""} />
          </div>
        </>
      )}
      </div>

      <button type="submit">Show what I need</button>
    </form>
  );
}

/** A table with one line per feature, so the user never needs a product name. */
function CheckSheet({ defaults }: { defaults: Record<string, string> }) {
  return (
    <fieldset>
      <legend>Check sheet: what is true for your device?</legend>
      <table className="sheet">
        <thead>
          <tr>
            <th scope="col"><span className="visually-hidden">Feature</span></th>
            {checkChoices.map((c) => <th key={c.value} scope="col">{c.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {checkSheet.map((check) => (
            <tr key={check.id}>
              <th scope="row">{check.text}</th>
              {checkChoices.map((c) => (
                <td key={c.value}>
                  <label>
                    <input
                      type="radio"
                      name={check.id}
                      value={c.value}
                      defaultChecked={defaults[check.id] === c.value}
                      // A screen reader needs the full line, not only "Yes".
                      aria-label={`${check.text}: ${c.label}`}
                      required
                    />
                  </label>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </fieldset>
  );
}

// HTML has no built-in "tick at least one" rule for checkboxes, so this sets
// the browser's own error message on the first box when none is ticked.
function requireOneMarket(event: FormEvent<HTMLInputElement>) {
  const boxes = event.currentTarget.form!.querySelectorAll<HTMLInputElement>("[name=markets]");
  const anyTicked = [...boxes].some((box) => box.checked);
  boxes[0]!.setCustomValidity(anyTicked ? "" : "Choose at least one market.");
}

type ChoicesProps = {
  name: string;
  text: string;
  choices: readonly Choice[];
  selected: string | undefined;
  onSelect?: (value: string) => void;
};

function Choices({ name, text, choices, selected, onSelect }: ChoicesProps) {
  return (
    <fieldset>
      <legend>{text}</legend>
      {choices.map((c) => (
        <label key={c.value} className="choice">
          <input
            type="radio"
            name={name}
            value={c.value}
            defaultChecked={c.value === selected}
            onChange={() => onSelect?.(c.value)}
            required
          />
          {c.label}
        </label>
      ))}
    </fieldset>
  );
}
