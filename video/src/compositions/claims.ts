import script from "../../script/script.json";
import type { Lang } from "../theme";

/**
 * The figures the film shows, read from `script.json` → `claims`, where each one
 * keeps its method. Components never type a number of their own.
 */
const claims = script.claims;

const leadingNumber = (text: string): number => {
  const m = /^(\d[\d,.]*)/.exec(text);
  if (!m) {
    throw new Error(`claims: "${text}" does not start with a number`);
  }
  return Number(m[1].replace(/[,.]/g, ""));
};

export const CLAIMS = {
  /** Tests the suite runs, all passing. */
  tests: leadingNumber(claims.tests.new),
  /** Blocks marked as paid in a single statement, and that statement count. */
  bulkBlocks: leadingNumber(claims.bulkPaid.new),
  bulkStatements: 1,
  /** Statements per page of the filtered history. */
  historyStatements: leadingNumber(claims.historyQueries.new),
  palettes: leadingNumber(claims.palettes.new),
} as const;

export const FOOTNOTES: Record<Lang, ReadonlyArray<string>> = claims.footnotes;

export const formatNumber = (value: number, lang: Lang): string =>
  value.toLocaleString(lang === "es" ? "es-AR" : "en-US");
