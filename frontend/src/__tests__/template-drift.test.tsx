/**
 * The cover page is a React component written to mirror
 * templates/Mutual-NDA-coverpage.md, so its fixed wording could drift from
 * the template. These tests fail if the template's wording no longer appears
 * on the rendered cover page.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { CoverPage } from "@/components/CoverPage";
import {
  confidentialityTermText,
  defaultNdaData,
  mndaTermText,
} from "@/lib/nda";

const template = readFileSync(
  join(__dirname, "..", "..", "..", "templates", "Mutual-NDA-coverpage.md"),
  "utf8",
);

/** Markdown and HTML reduced to plain text with single spaces. */
function plain(text: string): string {
  return text
    .replace(/<[^>]+>/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\*\*/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

let page: string;
beforeEach(() => {
  const { container } = render(<CoverPage data={defaultNdaData()} />);
  page = plain(container.textContent ?? "");
});
afterEach(cleanup);

describe("cover page matches templates/Mutual-NDA-coverpage.md", () => {
  it("has the template's title", () => {
    const title = /^# (.+)$/m.exec(template)![1];
    expect(page.startsWith(title)).toBe(true);
  });

  it("has the template's subheading (shown uppercase via CSS)", () => {
    const subheading = /^## (.+)$/m.exec(template)![1];
    expect(page.toUpperCase()).toContain(subheading.toUpperCase());
  });

  it("has the template's introductory paragraph, word for word", () => {
    const intro = /^This Mutual Non-Disclosure Agreement[^\n]+$/m.exec(template)![0];
    expect(page).toContain(plain(intro));
  });

  it("has every section heading", () => {
    const headings = [...template.matchAll(/^### (.+)$/gm)].map((m) => m[1].trim());
    expect(headings.length).toBeGreaterThanOrEqual(6);
    for (const heading of headings) expect(page).toContain(heading);
  });

  it("has every field hint", () => {
    const hints = [...template.matchAll(/<label>([^<]+)<\/label>/g)].map((m) => m[1]);
    expect(hints.length).toBeGreaterThanOrEqual(4);
    for (const hint of hints) expect(page).toContain(hint);
  });

  it("has the signing sentence", () => {
    const sentence = /^By signing this Cover Page[^\n]+$/m.exec(template)![0];
    expect(page).toContain(plain(sentence));
  });

  it("has every row and column of the signature table", () => {
    const rows = [...template.matchAll(/^\|\s*([A-Za-z][^|<]*?)\s*(?:<label>.*?<\/label>\s*)?\|/gm)]
      .map((m) => m[1]);
    expect(rows).toEqual(
      expect.arrayContaining(["Signature", "Print Name", "Title", "Company", "Notice Address", "Date"]),
    );
    for (const row of rows) expect(page).toContain(row);
    for (const column of /\|\| (PARTY 1) \| (PARTY 2) \|/.exec(template)!.slice(1)) {
      expect(page).toContain(column);
    }
  });
});

describe("term wording matches the template's options", () => {
  /** Template option text with the bracketed "[1 year(s)]" made generic. */
  const options = [...template.matchAll(/^- \[[ x]\]\s+(.+)$/gm)].map((m) => m[1].trim());

  it.each([
    ["fixed MNDA term", mndaTermText({ kind: "years", years: 1 }), "Expires"],
    ["open MNDA term", mndaTermText({ kind: "open" }), "Continues"],
    ["fixed confidentiality", confidentialityTermText({ kind: "years", years: 1 }), "[1 year(s)] from Effective Date, but"],
    ["perpetual confidentiality", confidentialityTermText({ kind: "open" }), "In perpetuity"],
  ])("%s", (_, ours, startsWith) => {
    const option = options.find((o) => o.startsWith(startsWith));
    expect(option, `template option starting "${startsWith}"`).toBeDefined();
    expect(ours).toBe(option!.replace("[1 year(s)]", "1 year"));
  });
});
