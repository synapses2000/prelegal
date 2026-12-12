import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  COVER_PAGE_FIELDS,
  DEFAULT_PURPOSE,
  confidentialityTermText,
  defaultNdaData,
  fieldValue,
  formatDate,
  mndaTermText,
  prepareStandardTerms,
  coverAnchor,
  parseFieldLink,
  todayIso,
  withEffectiveDate,
} from "@/lib/nda";

const template = readFileSync(
  join(__dirname, "..", "..", "..", "templates", "Mutual-NDA.md"),
  "utf8",
);

describe("todayIso", () => {
  it("formats a local date as yyyy-mm-dd", () => {
    expect(todayIso(new Date(2026, 0, 5))).toBe("2026-01-05");
  });
});

describe("defaultNdaData", () => {
  it("matches the Common Paper cover page defaults", () => {
    const data = defaultNdaData();
    expect(data.purpose).toBe(DEFAULT_PURPOSE);
    expect(data.effectiveDate).toBe("");
    expect(data.mndaTerm).toEqual({ kind: "years", years: 1 });
    expect(data.confidentialityTerm).toEqual({ kind: "years", years: 1 });
    expect(data.parties).toHaveLength(2);
  });

  it("gives each party its own object", () => {
    const [a, b] = defaultNdaData().parties;
    expect(a).not.toBe(b);
  });
});

describe("withEffectiveDate", () => {
  it("uses today when the effective date is blank", () => {
    expect(withEffectiveDate(defaultNdaData(), "2026-12-12").effectiveDate).toBe(
      "2026-12-12",
    );
  });

  it("keeps a date the user chose", () => {
    const data = { ...defaultNdaData(), effectiveDate: "2027-01-01" };
    expect(withEffectiveDate(data, "2026-12-12")).toBe(data);
  });
});

describe("formatDate", () => {
  it("formats valid dates in long US form", () => {
    expect(formatDate("2026-12-12")).toBe("December 12, 2026");
  });

  it.each(["", "12/12/2026", "2026-02-30", "2026-13-01"])(
    "returns an empty string for %j",
    (input) => {
      expect(formatDate(input)).toBe("");
    },
  );
});

describe("term wording", () => {
  it("describes a fixed MNDA term, singular and plural", () => {
    expect(mndaTermText({ kind: "years", years: 1 })).toBe(
      "Expires 2 years from Effective Date.",
    );
    expect(mndaTermText({ kind: "years", years: 3 })).toBe(
      "Expires 3 years from Effective Date.",
    );
  });

  it("describes an open-ended MNDA term", () => {
    expect(mndaTermText({ kind: "open" })).toMatch(/^Continues until terminated/);
  });

  it("keeps the trade secret carve-out for a fixed confidentiality term", () => {
    expect(confidentialityTermText({ kind: "years", years: 2 })).toMatch(
      /^2 years from Effective Date, but in the case of trade secrets/,
    );
  });

  it("describes perpetual confidentiality", () => {
    expect(confidentialityTermText({ kind: "open" })).toBe("In perpetuity.");
  });
});

describe("prepareStandardTerms", () => {
  const prepared = prepareStandardTerms(template);

  it("replaces every cover-page span with a field link", () => {
    expect(prepared).not.toContain("coverpage_link");
    expect(prepared).toContain("[Purpose](#cover-purpose)");
    expect(prepared).toContain("[Governing Law](#cover-governing-law)");
  });

  it("links to every cover-page field the app knows about", () => {
    for (const id of Object.keys(COVER_PAGE_FIELDS)) {
      expect(prepared).toContain(`(#cover-${id})`);
    }
  });

  it("drops the template's own heading but keeps the clauses", () => {
    expect(prepared).not.toMatch(/^# Standard Terms/);
    expect(prepared).toMatch(/^1\. \*\*Introduction\*\*/);
    expect(prepared).toContain("11. **General**");
  });

  it("rejects a template referring to an unknown field", () => {
    expect(() =>
      prepareStandardTerms('See the <span class="coverpage_link">Price</span>.'),
    ).toThrow('Unknown cover page field: "Price"');
  });
});

describe("cover-page links", () => {
  it("round-trips every field through coverAnchor and parseFieldLink", () => {
    for (const id of Object.keys(COVER_PAGE_FIELDS) as (keyof typeof COVER_PAGE_FIELDS)[]) {
      expect(parseFieldLink(`#${coverAnchor(id)}`)).toBe(id);
    }
  });

  it.each(["#cover-price", "#cover-", "#purpose", "https://example.com", "#cover-toString"])(
    "returns null for %j",
    (href) => {
      expect(parseFieldLink(href)).toBeNull();
    },
  );
});

describe("fieldValue", () => {
  const data = {
    ...defaultNdaData(),
    effectiveDate: "2026-12-12",
    governingLaw: "  Delaware ",
    jurisdiction: "",
  };

  it("returns trimmed, formatted values", () => {
    expect(fieldValue(data, "governing-law")).toBe("Delaware");
    expect(fieldValue(data, "effective-date")).toBe("December 12, 2026");
    expect(fieldValue(data, "mnda-term")).toBe("Expires 2 years from Effective Date.");
  });

  it("returns an empty string for unfilled fields", () => {
    expect(fieldValue(data, "jurisdiction")).toBe("");
  });
});
