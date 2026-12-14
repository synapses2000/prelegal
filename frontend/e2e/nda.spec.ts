import AxeBuilder from "@axe-core/playwright";
import type { Page, Route } from "@playwright/test";
import { expect, test } from "./fixtures";

const preview = (page: Page) => page.getByRole("article", { name: "NDA preview" });
const chatLog = (page: Page) => page.getByRole("log");
const today = (page: Page) =>
  page.evaluate(() =>
    new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }),
  );

const EMPTY_PARTY = { name: "", title: "", company: "", noticeAddress: "", date: "" };
const FILLED = {
  purpose: "Evaluating a joint venture.",
  effectiveDate: "2027-03-01",
  mndaTerm: { kind: "open" },
  confidentialityTerm: { kind: "years", years: 5 },
  governingLaw: "Delaware",
  jurisdiction: "New Castle, DE",
  modifications: "",
  parties: [{ ...EMPTY_PARTY, company: "Acme Corp" }, { ...EMPTY_PARTY, name: "Jane Doe" }],
};

/** Stubs the backend's chat endpoint with a fixed reply and document. */
async function stubChat(page: Page) {
  const requests: unknown[] = [];
  await page.route("/api/chat", async (route: Route) => {
    requests.push(route.request().postDataJSON());
    await route.fulfill({ json: { reply: "All set. Anything else?", nda: FILLED } });
  });
  return requests;
}

async function say(page: Page, text: string) {
  await page.getByLabel("Message").fill(text);
  await page.getByLabel("Message").press("Enter");
}

test.beforeEach(async ({ page }) => {
  await page.goto("/nda/");
  // Hydrated once today's date has replaced the blank effective date.
  await expect(preview(page).getByText(await today(page), { exact: true })).toBeVisible();
});

test("shows the greeting and the agreement with today's date and placeholders", async ({ page }) => {
  await expect(chatLog(page)).toContainText("I'll help you draft a Mutual Non-Disclosure Agreement");
  await expect(preview(page).getByRole("heading", { level: 1 })).toHaveText(
    "Mutual Non-Disclosure Agreement",
  );
  await expect(preview(page).getByText("[Fill in state]")).toBeVisible();
  await expect(preview(page).getByRole("heading", { name: "Standard Terms" })).toBeVisible();
});

test("fills in the agreement from the assistant's reply", async ({ page }) => {
  const requests = await stubChat(page);
  await say(page, "Acme and Jane Doe, Delaware law, courts in New Castle");

  await expect(chatLog(page)).toContainText("Acme and Jane Doe, Delaware law, courts in New Castle");
  await expect(chatLog(page)).toContainText("All set. Anything else?");
  await expect(page.getByLabel("Message")).toHaveValue("");

  const doc = preview(page);
  await expect(doc.getByText("Delaware", { exact: true })).toBeVisible();
  await expect(doc.getByText("New Castle, DE", { exact: true })).toBeVisible();
  await expect(doc.getByRole("cell", { name: "Acme Corp" })).toBeVisible();
  await expect(doc.getByRole("cell", { name: "Jane Doe" })).toBeVisible();
  await expect(doc.getByText("March 1, 2027", { exact: true })).toBeVisible();
  await expect(
    doc.getByText("Continues until terminated in accordance with the terms of the MNDA."),
  ).toBeVisible();
  await expect(doc.getByText("[Fill in state]")).toHaveCount(0);

  expect(requests).toHaveLength(1);
  expect(requests[0]).toMatchObject({
    messages: [{ role: "assistant" }, { role: "user", content: "Acme and Jane Doe, Delaware law, courts in New Castle" }],
    nda: { governingLaw: "", effectiveDate: "" },
  });
});

test("shows an error and keeps the message when the assistant fails", async ({ page, consoleErrors }) => {
  await page.route("/api/chat", (route) => route.fulfill({ status: 500 }));
  await say(page, "Hello");
  const chat = page.getByRole("region", { name: "Chat with the assistant" });
  await expect(chat.getByRole("alert")).toContainText("could not be reached");
  await expect(page.getByLabel("Message")).toHaveValue("Hello");
  // Chromium and WebKit log the failed request itself; that error is expected here.
  const unexpected = consoleErrors.filter((e) => !/status of 500/.test(e));
  expect(unexpected).toEqual([]);
  consoleErrors.length = 0;
});

test("links Standard Terms references to the cover page", async ({ page }) => {
  await stubChat(page);
  await say(page, "Delaware");
  const term = preview(page).getByRole("link", { name: "Governing Law" }).first();
  await expect(term).toHaveAttribute("title", "Delaware");
  await term.click();
  await expect(page).toHaveURL(/#cover-governing-law$/);
  await expect(page.locator("#cover-governing-law")).toBeInViewport();
});

test("Reset restores the greeting and the defaults", async ({ page }) => {
  await stubChat(page);
  await say(page, "Delaware");
  await expect(chatLog(page)).toContainText("All set.");
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(chatLog(page)).not.toContainText("All set.");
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
  await expect(page.getByRole("region", { name: "Chat with the assistant" })).toBeHidden();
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

test("stacks the chat above the preview on a phone", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "phone layout only");
  const chat = await page.getByLabel("Message").boundingBox();
  const doc = await preview(page).boundingBox();
  expect(chat && doc && chat.y < doc.y).toBe(true);
});

test("has no automatically detectable WCAG 2.1 A/AA violations", async ({ page }) => {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
});
