import type { ProductFamily } from "./questions";

// PROBLEM: "adapter", "other device" and "specialist" are the rule files'
// words, not a designer's. People think in product types.
// APPROACH: offer the types people design. Each one maps to a family that the
// rules know, and fills in the answers that usually come with it. The user can
// still change every answer.

export type ProductType = {
  value: string;
  label: string;
  /** Example products, shown under the label. */
  examples: string;
  family: ProductFamily;
  /** Answers filled in when this type is chosen. */
  presets: Record<string, string>;
  /** Words for finding similar products on search sites. */
  keywords: string;
  /** When the type often follows another safety or EMC standard family. */
  standardHint?: string;
};

export const productTypes: readonly ProductType[] = [
  {
    value: "adapter_charger",
    label: "Power adapter or charger",
    examples: "Phone or laptop charger, wall adapter, desktop power supply",
    family: "adapter_charger",
    presets: { powerSource: "mains", charges: "phone_laptop" },
    keywords: "USB charger power adapter",
  },
  {
    value: "led_lighting",
    label: "LED driver or lighting product",
    examples: "LED driver, lamp, panel light, street light controller",
    family: "other_device",
    presets: { powerSource: "mains", hasAdapter: "no" },
    keywords: "LED driver",
    standardHint:
      "Lighting usually follows the lighting standards instead: IEC 61347 for LED drivers, IEC 60598 for luminaires, CISPR 15 and IEC 61547 for EMC. The tests below are named after IEC 62368-1, so ask the lab for the lighting equivalents.",
  },
  {
    value: "motor_control",
    label: "Motor, pump or fan controller",
    examples: "Pump controller, fan speed controller, small motor drive",
    family: "other_device",
    presets: { powerSource: "mains", switchesMains: "yes" },
    keywords: "motor pump controller",
    standardHint:
      "Household appliance controls usually follow IEC 60335-1 and IEC 60730-1, and motor drives IEC 61800-5-1 and IEC 61800-3. Ask the lab which one fits your product.",
  },
  {
    value: "smart_switch",
    label: "Smart plug, relay box or switch",
    examples: "Wi-Fi smart plug, relay module, smart wall switch",
    family: "other_device",
    presets: { powerSource: "mains", switchesMains: "yes", hasRadio: "yes", usesInternet: "yes" },
    keywords: "smart plug relay WiFi",
    standardHint:
      "Switches and plugs that control a load often follow IEC 60669 or IEC 60730 for safety. Ask the lab which one fits your product.",
  },
  {
    value: "iot_sensor",
    label: "IoT sensor, gateway or tracker",
    examples: "Temperature sensor, gateway, asset tracker, data logger",
    family: "other_device",
    presets: { hasRadio: "yes", usesInternet: "yes" },
    keywords: "IoT sensor wireless",
  },
  {
    value: "battery_device",
    label: "Battery-powered handheld device",
    examples: "Handheld meter, remote control, portable speaker",
    family: "other_device",
    presets: { powerSource: "battery", hasBattery: "yes" },
    keywords: "portable battery device",
  },
  {
    value: "it_equipment",
    label: "Controller, router or IT equipment",
    examples: "Industrial controller, router, display, embedded computer",
    family: "other_device",
    presets: { hasNetworkPort: "yes" },
    keywords: "embedded controller",
  },
  {
    value: "other",
    label: "Something else",
    examples: "Any device without a clear name, such as a box with sensors",
    family: "other_device",
    presets: {},
    keywords: "",
  },
  {
    value: "specialist",
    label: "Meter, medical device, toy, vehicle safety part or explosive-area equipment",
    examples: "These follow their own laws, which this app does not cover",
    family: "specialist",
    presets: {},
    keywords: "",
  },
];

/** The type of saved answers. Older saves have no type, so it is guessed from the family. */
export function typeOf(answers: { productType?: string; productFamily: ProductFamily }): ProductType {
  const fallback = { adapter_charger: "adapter_charger", other_device: "other", specialist: "specialist" }[answers.productFamily];
  return (
    productTypes.find((t) => t.value === answers.productType) ??
    productTypes.find((t) => t.value === fallback)!
  );
}
