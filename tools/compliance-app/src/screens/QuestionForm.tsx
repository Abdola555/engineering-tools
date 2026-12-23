import { useState, type FormEvent } from "react";
import {
  checkChoices,
  checkSheet,
  markets,
  productFamilies,
  questions,
  type Answers,
  type Choice,
  type Market,
  type ProductFamily,
} from "../questions";

type Props = { initial: Answers | null; onSubmit: (answers: Answers) => void };

export function QuestionForm({ initial, onSubmit }: Props) {
  // Kept in state because the choice decides which questions are shown.
  const [family, setFamily] = useState<string | undefined>(initial?.productFamily);
  const shown = questions.filter((q) => q.families.includes(family as ProductFamily));
  const firstMarkets = initial?.markets.length ? initial.markets : [markets[0].value];

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); // stop the browser from reloading the page
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();

    // Only questions on the screen are in the form, so hidden ones are left out.
    const ids = [...questions, ...checkSheet].map((q) => q.id).filter((id) => form.has(id));
    onSubmit({
      productFamily: text("productFamily") as ProductFamily,
      description: text("description"),
      markets: form.getAll("markets") as Market[],
      launchDate: text("launchDate") || null, // an empty date box gives ""
      choices: Object.fromEntries(ids.map((id) => [id, text(id)])),
    });
  }

  return (
    <form onSubmit={handleSubmit}>
      <h1>What does my product need?</h1>
      <p className="lead">
        Describe your design to see the standards and certificates it is likely to need, with the
        source for each one.
      </p>

      <Choices
        name="productFamily"
        text="What are you designing?"
        choices={productFamilies}
        selected={initial?.productFamily}
        onSelect={setFamily}
      />

      {family === "other_device" && (
        <div className="field">
          <label htmlFor="description">Describe it in one line</label>
          <p className="hint">Optional. It appears on the result, so a lab knows what you mean.</p>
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
        <Choices key={q.id} name={q.id} text={q.text} choices={q.choices} selected={initial?.choices[q.id]} />
      ))}
      {family === "other_device" && <CheckSheet initial={initial} />}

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

      <button type="submit">Show what I need</button>
    </form>
  );
}

/** A table with one line per feature, so the user never needs a product name. */
function CheckSheet({ initial }: { initial: Answers | null }) {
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
                      defaultChecked={initial?.choices[check.id] === c.value}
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
