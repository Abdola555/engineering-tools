import { useState } from "react";
import { lookups, marketFiles, sources, tests } from "./data";
import { assess } from "./engine/assess";
import { labQuestionsFor } from "./engine/labQuestions";
import { lookupsFor } from "./engine/lookups";
import { testsFor } from "./engine/testPlan";
import type { Answers } from "./questions";
import { QuestionForm } from "./screens/QuestionForm";
import { ResultPage } from "./screens/ResultPage";

/** Today's date in the user's own time zone, as YYYY-MM-DD. */
function todayIso(): string {
  // toISOString() uses UTC and would give yesterday just after midnight in
  // Cairo. The Swedish date format happens to be YYYY-MM-DD.
  return new Date().toLocaleDateString("sv-SE");
}

export function App() {
  // The answers live here, above both screens, so "Change answers" can reopen
  // the form without losing them.
  const [answers, setAnswers] = useState<Answers | null>(null);
  const [showResult, setShowResult] = useState(false);

  function goTo(result: boolean) {
    setShowResult(result);
    window.scrollTo(0, 0);
  }

  return (
    <main>
      {showResult && answers ? (
        <ResultPage
          answers={answers}
          assessment={assess(answers, marketFiles, sources, todayIso())}
          labQuestions={labQuestionsFor(answers)}
          lookups={lookupsFor(answers, lookups)}
          tests={testsFor(answers, tests)}
          onChange={() => goTo(false)}
        />
      ) : (
        <QuestionForm
          initial={answers}
          onSubmit={(next) => {
            setAnswers(next);
            goTo(true);
          }}
        />
      )}
      <footer>
        This is a first guide, not legal advice. Confirm the result with a test lab or the authority
        before you spend money. Your answers stay in this browser.
      </footer>
    </main>
  );
}
