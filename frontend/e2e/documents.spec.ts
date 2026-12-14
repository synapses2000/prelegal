import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./fixtures";
import { EMPTY_PARTY, chatLog, openDraft, preview, say, stubChat } from "./helpers";

const PILOT = {
  reply: "A Pilot Agreement fits. How long should the pilot run?",
  documentId: "pilot-agreement",
  draft: {
    fields: [
      { term: "Pilot Period", value: "90 days" },
      { term: "Governing Law", value: "Delaware" },
    ],
    parties: [
      { ...EMPTY_PARTY, role: "Customer", company: "Acme Corp" },
      { ...EMPTY_PARTY, role: "Provider", company: "Initech", name: "Jane Doe" },
    ],
  },
};

test.beforeEach(async ({ page }) => {
  await openDraft(page);
});

test("drafts a Pilot Agreement from the real template", async ({ page }) => {
  const requests = await stubChat(page, PILOT);
  await say(page, "Acme wants to trial our product for 90 days");

  await expect(chatLog(page)).toContainText("A Pilot Agreement fits.");
  const doc = preview(page);
  await expect(doc.getByRole("heading", { level: 1 })).toHaveText("Pilot Agreement");
  await expect(page.getByRole("heading", { level: 1 }).first()).toHaveText("Pilot Agreement");
  await expect(doc.getByRole("row", { name: /Pilot Period 90 days/ })).toBeVisible();
  await expect(doc.getByRole("row", { name: /Customer Acme Corp/ })).toBeVisible();
  await expect(doc.getByText("[Chosen Courts]")).toBeVisible();
  await expect(doc.getByRole("columnheader", { name: "PROVIDER" })).toBeVisible();
  await expect(doc.getByRole("cell", { name: "Jane Doe" })).toBeVisible();
  await expect(doc.getByRole("heading", { name: "Standard Terms" })).toBeVisible();
  await expect(doc).toContainText("Access and Use.");
  expect(requests[0]).toMatchObject({ documentId: null });
});

test("links the standard terms to the key terms", async ({ page }) => {
  await stubChat(page, PILOT);
  await say(page, "Pilot please");
  const term = preview(page).getByRole("link", { name: "Pilot Period" }).first();
  await expect(term).toHaveAttribute("title", "90 days");
  await term.click();
  await expect(page).toHaveURL(/#term-pilot-period$/);
  await expect(page.locator("#term-pilot-period")).toBeInViewport();
});

test("keeps the preview empty while the assistant declines an unsupported document", async ({ page }) => {
  await stubChat(page, {
    reply: "I can't draft an employment contract. The closest is a Professional Services Agreement.",
  });
  await say(page, "I need an employment contract");
  await expect(chatLog(page)).toContainText("I can't draft an employment contract.");
  await expect(preview(page)).toContainText("Your document will appear here");
  await expect(page.getByRole("button", { name: "Download PDF" })).toBeDisabled();
});

test("switches to another document", async ({ page }) => {
  await stubChat(page, PILOT, {
    reply: "Switched to a Cloud Service Agreement.",
    documentId: "csa",
    draft: { fields: [{ term: "Governing Law", value: "Delaware" }], parties: PILOT.draft.parties },
  });
  await say(page, "Pilot please");
  await expect(preview(page).getByRole("heading", { level: 1 })).toHaveText("Pilot Agreement");
  await say(page, "Actually, a full cloud service agreement");
  await expect(preview(page).getByRole("heading", { level: 1 })).toHaveText(
    "Cloud Service Agreement",
  );
  await expect(preview(page).getByRole("row", { name: /Governing Law Delaware/ })).toBeVisible();
});

test("prints a generic document with clean page breaks", async ({ page }) => {
  await stubChat(page, PILOT);
  await say(page, "Pilot please");
  await expect(preview(page).getByRole("heading", { level: 1 })).toHaveText("Pilot Agreement");
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("region", { name: "Chat with the assistant" })).toBeHidden();
  const style = (selector: string, prop: "breakBefore" | "breakInside") =>
    page.locator(selector).evaluate((el, p) => getComputedStyle(el)[p], prop);
  expect(await style(".page-break", "breakBefore")).toBe("page");
  expect(await style(".signature-block", "breakInside")).toBe("avoid");
});

test("a generic document has no automatically detectable WCAG 2.1 A/AA violations", async ({ page }) => {
  await stubChat(page, PILOT);
  await say(page, "Pilot please");
  await expect(preview(page).getByRole("heading", { level: 1 })).toHaveText("Pilot Agreement");
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
});
