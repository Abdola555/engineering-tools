import { typeOf } from "../productTypes";
import type { Answers } from "../questions";

// PROBLEM: the user wants to see real products like theirs, but a fixed list of
// products would go out of date and could not be checked.
// APPROACH: build ready search links from the answers. The sites show what is
// on sale and approved today, and the app never claims anything about them.

export type SimilarSearch = { name: string; url: string; what: string };

/** The words that describe the product best: the user's own, else the type's. */
export function searchWords(answers: Answers): string {
  const type = typeOf(answers);
  const words = [answers.description.trim() || type.keywords || "electronic device"];
  if (answers.choices.hasRadio === "yes" && !/wi-?fi|bluetooth|wireless/i.test(words[0]!)) words.push("wireless");
  return words.join(" ");
}

export function similarSearches(answers: Answers): SimilarSearch[] {
  if (answers.productFamily === "specialist") return [];
  const q = encodeURIComponent(searchWords(answers));
  const list: SimilarSearch[] = [];

  if (answers.markets.includes("EG")) {
    list.push({ name: "Amazon Egypt", url: `https://www.amazon.eg/s?k=${q}`, what: "Products like yours already sold in Egypt. Open one and look for the approval marks and the importer on its photos." });
  }
  if (answers.markets.includes("SA")) {
    list.push({ name: "Amazon Saudi Arabia", url: `https://www.amazon.sa/s?k=${q}`, what: "Products like yours already sold in Saudi Arabia. Look for the G-Mark or the SASO details in the photos." });
  }
  if (answers.choices.hasRadio !== "no") {
    list.push({ name: "FCC ID search", url: `https://www.google.com/search?q=${q}+site%3Afccid.io`, what: "Wireless products like yours with their test reports and internal photos." });
  }
  list.push(
    { name: "Digi-Key", url: `https://www.digikey.com/en/products/result?keywords=${q}`, what: "Ready-made products and modules like yours, with data sheets that list their certificates." },
    { name: "Web search for certificates", url: `https://www.google.com/search?q=${q}+%22CB+certificate%22+OR+%22test+report%22`, what: "Published certificates and test reports of similar products." },
  );
  return list;
}
