import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";

const preview = (page: Page) => page.getByRole("article", { name: "NDA preview" });
const party = (page: Page, n: 1 | 2) => page.getByRole("group", { name: `Party ${n}` });
/** A text or date field, by the start of its label (labels include hints). */
const field = (scope: Page | Locator, label: string) =>
  scope.getByRole("textbox", { name: new RegExp(`^${label}`) });

test.beforeEach(async ({ page }) => {
  await page.goto("/nda/");
  // Hydrated once today's date has replaced the blank effective date.
  await expect(field(page, "Effective date")).not.toHaveValue("");
});

test("shows the agreement with today's date and placeholders", async ({ page }) => {
  const today = await page.evaluate(() =>
    new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }),
  );
  await expect(preview(page).getByRole("heading", { level: 1 })).toHaveText(
    "Mutual Non-Disclosure Agreement",
  );
  await expect(preview(page).getByText(today, { exact: true })).toBeVisible();
  await expect(preview(page).getByText("[Fill in state]")).toBeVisible();
  await expect(preview(page).getByRole("heading", { name: "Standard Terms" })).toBeVisible();
});

test("updates the preview as the form is filled in", async ({ page }) => {
  await field(page, "Governing law").fill("Delaware");
  await field(page, "Jurisdiction").fill("New Castle, DE");
  await field(party(page, 1), "Company").fill("Acme Corp");
  await field(party(page, 2), "Print name").fill("Jane Doe");
  await field(page, "Effective date").fill("2027-03-01");

  const doc = preview(page);
  await expect(doc.getByText("Delaware", { exact: true })).toBeVisible();
  await expect(doc.getByText("New Castle, DE", { exact: true })).toBeVisible();
  await expect(doc.getByRole("cell", { name: "Acme Corp" })).toBeVisible();
  await expect(doc.getByRole("cell", { name: "Jane Doe" })).toBeVisible();
  await expect(doc.getByText("March 1, 2027", { exact: true })).toBeVisible();
  await expect(doc.getByText("[Fill in state]")).toHaveCount(0);
});

test("lets the years box be cleared and retyped", async ({ page }) => {
  const years = page.getByLabel("MNDA term: number of years");
  await years.fill("");
  await years.pressSequentially("5");
  await expect(years).toHaveValue("5");
  await expect(preview(page).getByText("Expires 5 years from Effective Date.")).toBeVisible();

  await years.fill("0");
  await years.blur();
  await expect(years).toHaveValue("5");
});

test("switches to the open-ended term options", async ({ page }) => {
  await page.getByLabel("Continues until terminated").check();
  await page.getByLabel("In perpetuity").check();
  await expect(
    preview(page).getByText(
      "Continues until terminated in accordance with the terms of the MNDA.",
    ),
  ).toBeVisible();
  await expect(preview(page).getByText("In perpetuity.", { exact: true })).toBeVisible();
  await expect(page.getByLabel("MNDA term: number of years")).toBeDisabled();
});

test("links Standard Terms references to the cover page", async ({ page }) => {
  await field(page, "Governing law").fill("Delaware");
  const term = preview(page).getByRole("link", { name: "Governing Law" }).first();
  await expect(term).toHaveAttribute("title", "Delaware");
  await term.click();
  await expect(page).toHaveURL(/#cover-governing-law$/);
  await expect(page.locator("#cover-governing-law")).toBeInViewport();
});

test("Reset restores the defaults", async ({ page }) => {
  await field(page, "Governing law").fill("Delaware");
  await page.getByLabel("In perpetuity").check();
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(field(page, "Governing law")).toHaveValue("");
  await expect(page.getByLabel("Term of confidentiality: number of years")).toBeEnabled();
  await expect(preview(page).getByText("[Fill in state]")).toBeVisible();
});

test("Download PDF opens the print dialog", async ({ page }) => {
  await page.evaluate(() => {
    (window as unknown as { printed: number }).printed = 0;
    window.print = () => {
      (window as unknown as { printed: number }).printed++;
    };
  });
  await page.getByRole("button", { name: "Download PDF" }).click();
  expect(await page.evaluate(() => (window as unknown as { printed: number }).printed)).toBe(1);
});

test("prints only the agreement, with clean page breaks", async ({ page }) => {
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("button", { name: "Download PDF" })).toBeHidden();
  await expect(field(page, "Governing law")).toBeHidden();
  await expect(preview(page)).toBeVisible();

  const style = (selector: string, prop: "breakBefore" | "breakInside") =>
    page.locator(selector).evaluate((el, p) => getComputedStyle(el)[p], prop);
  expect(await style(".page-break", "breakBefore")).toBe("page");
  expect(await style(".signature-block", "breakInside")).toBe("avoid");
});

test("has no horizontal scrolling", async ({ page }) => {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("stacks the form above the preview on a phone", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "phone layout only");
  const form = await field(page, "Governing law").boundingBox();
  const doc = await preview(page).boundingBox();
  expect(form && doc && form.y < doc.y).toBe(true);
});

test("has no automatically detectable WCAG 2.1 A/AA violations", async ({ page }) => {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
});
