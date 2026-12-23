import { useState } from "react";
import { lookups, marketFiles, sources, tests } from "./data";
import { assess } from "./engine/assess";
import { labQuestionsFor } from "./engine/labQuestions";
import { lookupsFor } from "./engine/lookups";
import { similarSearches } from "./engine/similarSearch";
import { testsFor } from "./engine/testPlan";
import type { Answers } from "./questions";
import { DesignTablesScreen } from "./screens/DesignTablesScreen";
import { HomeScreen } from "./screens/HomeScreen";
import { QuestionForm } from "./screens/QuestionForm";
import { ResultPage } from "./screens/ResultPage";
import { loadProducts, saveVersion } from "./storage";

/** Today's date in the user's own time zone, as YYYY-MM-DD. */
function todayIso(): string {
  // toISOString() uses UTC and would give yesterday just after midnight in
  // Cairo. The Swedish date format happens to be YYYY-MM-DD.
  return new Date().toLocaleDateString("sv-SE");
}

type Screen = "home" | "form" | "result" | "tables";

/** The saved product being worked on, so a new save becomes its next version. */
type Current = { id: string; name: string } | null;

export function App() {
  // The answers live here, above the screens, so "Change answers" can reopen
  // the form without losing them.
  const [answers, setAnswers] = useState<Answers | null>(null);
  const [current, setCurrent] = useState<Current>(null);
  const [screen, setScreen] = useState<Screen>("home");
  // Where "Back" on the design tables page returns to.
  const [beforeTables, setBeforeTables] = useState<Screen>("home");

  function goTo(next: Screen) {
    setScreen(next);
    window.scrollTo(0, 0);
  }

  function home() {
    setAnswers(null);
    setCurrent(null);
    goTo("home");
  }

  function openTables() {
    setBeforeTables(screen);
    goTo("tables");
  }

  return (
    <main>
      {screen === "home" && (
        <HomeScreen
          onNew={() => { setAnswers(null); setCurrent(null); goTo("form"); }}
          onOpen={(saved, product) => { setAnswers(saved); setCurrent({ id: product.id, name: product.name }); goTo("result"); }}
          onTables={openTables}
        />
      )}
      {screen === "tables" && <DesignTablesScreen onHome={() => goTo(beforeTables)} />}
      {screen === "form" && (
        <QuestionForm
          initial={answers}
          onHome={home}
          onSubmit={(next) => { setAnswers(next); goTo("result"); }}
        />
      )}
      {screen === "result" && answers && (
        <ResultPage
          answers={answers}
          assessment={assess(answers, marketFiles, sources, todayIso())}
          labQuestions={labQuestionsFor(answers)}
          lookups={lookupsFor(answers, lookups)}
          tests={testsFor(answers, tests)}
          similar={similarSearches(answers)}
          savedName={current?.name ?? null}
          onSave={(name, note) => {
            const id = saveVersion(current?.id ?? null, name, answers, note);
            setCurrent({ id, name });
            return loadProducts().find((p) => p.id === id)!.versions.length;
          }}
          onChange={() => goTo("form")}
          onHome={home}
          onTables={openTables}
        />
      )}
      <footer>
        This is a first guide, not legal advice. Confirm the result with a test lab or the authority
        before you spend money. Your answers and saved products stay on this computer.
      </footer>
    </main>
  );
}
