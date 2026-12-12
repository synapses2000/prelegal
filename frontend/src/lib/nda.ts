/**
 * Data model and pure helpers for the Mutual NDA creator.
 *
 * The NDA has two parts (see templates/Mutual-NDA-coverpage.md and
 * templates/Mutual-NDA.md): a Cover Page holding the deal-specific values
 * collected by the form, and the Common Paper Standard Terms, which refer
 * back to those values as defined terms.
 */

export type Party = {
  name: string;
  title: string;
  company: string;
  noticeAddress: string;
  date: string;
};

/** Either a fixed number of years, or open-ended. */
export type Duration =
  | { kind: "years"; years: number }
  | { kind: "open" };

export type NdaData = {
  purpose: string;
  /** ISO date, yyyy-mm-dd; "" means today (see `withEffectiveDate`). */
  effectiveDate: string;
  /** `open` = continues until terminated. */
  mndaTerm: Duration;
  /** `open` = in perpetuity. */
  confidentialityTerm: Duration;
  governingLaw: string;
  jurisdiction: string;
  modifications: string;
  parties: [Party, Party];
};

/** Cover-page fields the Standard Terms refer to, keyed by field id. */
export const COVER_PAGE_FIELDS = {
  purpose: "Purpose",
  "effective-date": "Effective Date",
  "mnda-term": "MNDA Term",
  "term-of-confidentiality": "Term of Confidentiality",
  "governing-law": "Governing Law",
  jurisdiction: "Jurisdiction",
} as const;

export type CoverPageFieldId = keyof typeof COVER_PAGE_FIELDS;

const isFieldId = (value: string): value is CoverPageFieldId =>
  Object.hasOwn(COVER_PAGE_FIELDS, value);

/** The element id of a field on the cover page; links target `#` + this. */
export const coverAnchor = (id: CoverPageFieldId) => `cover-${id}`;

/** The field a cover-page link (`#cover-<id>`) points at, or null. */
export function parseFieldLink(href: string): CoverPageFieldId | null {
  const match = /^#cover-(.+)$/.exec(href);
  return match && isFieldId(match[1]) ? match[1] : null;
}

export const DEFAULT_YEARS = 1;
export const MAX_YEARS = 99;

export const DEFAULT_PURPOSE =
  "Evaluating whether to enter into a business relationship with the other party.";

/** Today's date as yyyy-mm-dd in the user's local time zone. */
export function todayIso(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const emptyParty = (): Party => ({
  name: "",
  title: "",
  company: "",
  noticeAddress: "",
  date: "",
});

/**
 * Starting values, matching the defaults in the Common Paper cover page.
 * The effective date is left blank, meaning "today", so that building the
 * defaults never reads the clock (see `withEffectiveDate`).
 */
export function defaultNdaData(): NdaData {
  return {
    purpose: DEFAULT_PURPOSE,
    effectiveDate: "",
    mndaTerm: { kind: "years", years: DEFAULT_YEARS },
    confidentialityTerm: { kind: "years", years: DEFAULT_YEARS },
    governingLaw: "",
    jurisdiction: "",
    modifications: "",
    parties: [emptyParty(), emptyParty()],
  };
}

/** Formats a yyyy-mm-dd date as e.g. "December 12, 2026"; "" if invalid. */
export function formatDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return "";
  const [, y, m, d] = match.map(Number);
  const date = new Date(y, m - 1, d);
  if (date.getMonth() !== m - 1) return "";
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

/** Fills a blank effective date with `today` (yyyy-mm-dd). */
export function withEffectiveDate(data: NdaData, today: string): NdaData {
  return data.effectiveDate ? data : { ...data, effectiveDate: today };
}

const yearsText = (years: number) => `${years} year${years === 1 ? "" : "s"}`;

/** Cover-page wording for the MNDA Term. */
export function mndaTermText(term: Duration): string {
  return term.kind === "years"
    ? `Expires ${yearsText(term.years)} from Effective Date.`
    : "Continues until terminated in accordance with the terms of the MNDA.";
}

/** Cover-page wording for the Term of Confidentiality. */
export function confidentialityTermText(term: Duration): string {
  return term.kind === "years"
    ? `${yearsText(term.years)} from Effective Date, but in the case of trade secrets until Confidential Information is no longer considered a trade secret under applicable laws.`
    : "In perpetuity.";
}

const COVER_LINK_SPAN = /<span class="coverpage_link">([^<]+)<\/span>/g;

const FIELD_ID_BY_LABEL = new Map<string, CoverPageFieldId>(
  Object.entries(COVER_PAGE_FIELDS).map(([id, label]) => [
    label,
    id as CoverPageFieldId,
  ]),
);

/**
 * Prepares the Standard Terms markdown for rendering:
 * - drops the leading "# Standard Terms" heading (the page renders its own),
 * - turns each `<span class="coverpage_link">Term</span>` into a markdown
 *   link to that field on the cover page (`[Term](#cover-term)`), so the
 *   renderer can show it as a defined term linked to its filled-in value.
 *
 * Throws if the template refers to a cover-page field this app does not
 * know about, so template changes cannot silently break the document.
 */
export function prepareStandardTerms(markdown: string): string {
  return markdown
    .replace(/^#\s+Standard Terms\s*\n/, "")
    .replace(COVER_LINK_SPAN, (_, label: string) => {
      const id = FIELD_ID_BY_LABEL.get(label);
      if (!id) throw new Error(`Unknown cover page field: "${label}"`);
      return `[${label}](#${coverAnchor(id)})`;
    })
    .trim();
}

/** Plain-text value of a cover-page field, or "" if not filled in. */
export function fieldValue(data: NdaData, id: CoverPageFieldId): string {
  switch (id) {
    case "purpose":
      return data.purpose.trim();
    case "effective-date":
      return formatDate(data.effectiveDate);
    case "mnda-term":
      return mndaTermText(data.mndaTerm);
    case "term-of-confidentiality":
      return confidentialityTermText(data.confidentialityTerm);
    case "governing-law":
      return data.governingLaw.trim();
    case "jurisdiction":
      return data.jurisdiction.trim();
  }
}
