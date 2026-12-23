// PROBLEM: people know their product, but not the legal words for it. Some
// products, such as a box with sensors, do not even have a clear name.
// APPROACH: ask plain questions about what the device does. Every choice has a
// short fixed code that the rule files can refer to.

export const productFamilies = [
  { value: "adapter_charger", label: "A power adapter or charger" },
  {
    value: "other_device",
    label: "Any other device, even if it has no clear name (for example, a box with sensors)",
  },
  {
    value: "specialist",
    label: "An electricity meter, medical device, toy, safety part of a vehicle, or equipment for explosive areas",
  },
] as const;

// Egypt comes first because it is the main market. The form ticks the first one.
export const markets = [
  { value: "EG", label: "Egypt" },
  { value: "SA", label: "Saudi Arabia" },
  { value: "EU", label: "European Union" },
] as const;

export type ProductFamily = (typeof productFamilies)[number]["value"];
export type Market = (typeof markets)[number]["value"];

export type Choice = { value: string; label: string };

export type Question = {
  id: string;
  text: string;
  /** Who sees this question. */
  families: readonly ProductFamily[];
  choices: readonly Choice[];
  /**
   * Answers that raise a question for the test lab. These are questions and not
   * claims, so they need no source.
   */
  askLab?: { when: readonly string[]; text: string };
};

// Every question accepts "unknown". A user who has to guess would get a
// confident answer built on a guess, which is worse than "confirm first".
const unknown: Choice = { value: "unknown", label: "I don't know yet" };

export const questions: readonly Question[] = [
  {
    id: "powerSource",
    text: "What does it take power from?",
    families: ["adapter_charger", "other_device"],
    choices: [
      { value: "mains", label: "The mains directly, even if it also has a battery" },
      { value: "low_voltage", label: "A low-voltage supply, such as an adapter, USB port or car socket" },
      { value: "battery", label: "Only a battery" },
      unknown,
    ],
  },
  {
    id: "charges",
    text: "What does it charge or power?",
    families: ["adapter_charger"],
    choices: [
      { value: "phone_laptop", label: "Phones, tablets or laptops" },
      { value: "other", label: "Something else" },
      unknown,
    ],
  },
  {
    id: "hasRadio",
    text: "Does it have Wi-Fi, Bluetooth, a SIM card or another radio?",
    families: ["adapter_charger", "other_device"],
    choices: [{ value: "yes", label: "Yes" }, { value: "no", label: "No" }, unknown],
    askLab: {
      when: ["yes", "unknown"],
      text: "Can you accept the radio module's existing test reports, or must you test the finished product?",
    },
  },
  {
    // A local product and an import meet different authorities, so the place of
    // manufacture changes the answer as much as the market does.
    id: "madeIn",
    text: "Where is the finished product assembled?",
    families: ["adapter_charger", "other_device"],
    choices: [
      { value: "egypt", label: "In Egypt" },
      { value: "abroad", label: "In another country" },
      unknown,
    ],
    askLab: {
      when: ["egypt", "unknown"],
      text: "If it is made in Egypt, does EOS require a conformity certificate or quality mark before local sale?",
    },
  },
];

/** One line of the check sheet. The answer is yes, no or unknown. */
export type Check = {
  id: string;
  text: string;
  askLab?: string;
  /** A "yes" means that special laws apply, so the app must stop. */
  specialist?: true;
};

// The check sheet replaces the product name: it finds the features that usually
// bring extra rules. It is shown only for "any other device".
export const checkSheet: readonly Check[] = [
  { id: "hasAdapter", text: "It is sold with its own power adapter or charger" },
  {
    id: "hasBattery",
    text: "It contains a battery",
    askLab: "Which safety and transport tests does the battery need, and which reports should the cell supplier give me?",
  },
  {
    id: "usesInternet",
    text: "It can reach the internet, even through a phone or gateway",
    askLab: "Which cybersecurity rules apply to this product in my market?",
  },
  { id: "hasNetworkPort", text: "It connects by cable to a telephone line or data network, such as Ethernet" },
  { id: "hasGps", text: "It has GPS or other satellite positioning" },
  {
    id: "switchesMains",
    text: "It switches or controls a mains load, for example with a relay",
    askLab: "Does switching a mains load change the safety standard or add tests for the relay?",
  },
  {
    id: "usedOutdoors",
    text: "It is used outdoors or in a wet place",
    askLab: "Which level of protection against water and dust should I design for, and how will you test it?",
  },
  {
    id: "inVehicle",
    text: "It is fitted in a vehicle, for example a tracker",
    askLab: "Which vehicle approval applies, and which tests do you need for the vehicle's supply voltage and vibration?",
  },
  { id: "measuresForBilling", text: "Its measurement is used to charge someone money", specialist: true },
  { id: "measuresBody", text: "It measures the body or helps with a health decision", specialist: true },
  { id: "forChildren", text: "Children are meant to play with it", specialist: true },
  { id: "vehicleSafety", text: "A fault in it could affect a vehicle's driving, brakes or lights", specialist: true },
  { id: "explosiveArea", text: "It is used where gas or dust could explode", specialist: true },
];

export const checkChoices: readonly Choice[] = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
  { value: "unknown", label: "Not sure" },
];

export type Answers = {
  productFamily: ProductFamily;
  /** The product type chosen on the form (src/productTypes.ts). Older saves have none. */
  productType?: string;
  /** The user's own words, shown on the result so a lab can follow it. */
  description: string;
  markets: Market[];
  /** Planned launch date as YYYY-MM-DD, or null when the user has no date. */
  launchDate: string | null;
  /** Question or check id -> chosen value. Questions not shown are left out. */
  choices: Record<string, string>;
};

/** The values a rule may use for a field, or undefined if this family is not asked. */
export function choicesFor(field: string, family: ProductFamily): readonly Choice[] | undefined {
  const question = questions.find((q) => q.id === field);
  if (question) return question.families.includes(family) ? question.choices : undefined;
  const isCheck = checkSheet.some((c) => c.id === field);
  return isCheck && family === "other_device" ? checkChoices : undefined;
}
