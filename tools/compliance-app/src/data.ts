import rawSources from "../data/sources.json";
import rawLookups from "../data/lookups.json";
import rawTests from "../data/tests.json";
import egypt from "../data/rules/eg.json";
import saudiArabia from "../data/rules/sa.json";
import { checkData } from "./schema/schema";

// To add a market: create data/rules/eu.json, import it here, add it to the list.
export const { sources, marketFiles, lookups, tests } = checkData(rawSources, [egypt, saudiArabia], rawLookups, rawTests);
