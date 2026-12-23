import { checkSheet, questions, type Answers } from "../questions";

/**
 * PROBLEM: some features bring rules that this app has no source for yet.
 * APPROACH: do not stay silent and do not guess. Give the user the right
 * question to ask a test lab.
 */
export function labQuestionsFor({ productFamily, choices }: Answers): string[] {
  if (productFamily === "specialist") return [];

  const list: string[] = [];
  list.push(
    productFamily === "other_device"
      ? // Without a product name, this is the question that matters most.
        "Which safety standard and which EMC standards would you test this device to?"
      : "Which EMC standards would you test this adapter to in each market?",
  );
  for (const q of questions) {
    if (q.askLab?.when.includes(choices[q.id] ?? "")) list.push(q.askLab.text);
  }
  for (const c of checkSheet) {
    const answer = choices[c.id];
    if (c.askLab && (answer === "yes" || answer === "unknown")) list.push(c.askLab);
  }
  return list;
}
