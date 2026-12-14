import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./fixtures";
import { DEFAULT_NDA, EMPTY_PARTY, chatLog, openDraft, preview, say, signUp, stubChat } from "./helpers";

const SAVED = {
  id: 4,
  documentId: "pilot-agreement",
  nda: DEFAULT_NDA,
  draft: {
    fields: [{ term: "Pilot Period", value: "60 days" }],
    parties: [
      { ...EMPTY_PARTY, role: "Customer", company: "Acme Corp" },
      { ...EMPTY_PARTY, role: "Provider", company: "Initech" },
    ],
  },
  messages: [
    { role: "assistant", content: "Hi! What do you need?" },
    { role: "user", content: "A 60-day pilot for Acme" },
    { role: "assistant", content: "A Pilot Agreement it is." },
  ],
};
const SUMMARY = {
  id: 4,
  documentId: "pilot-agreement",
  name: "Pilot Agreement",
  parties: ["Acme Corp", "Initech"],
  updatedAt: "2026-12-13 15:04:05",
};

test("lists saved documents and resumes one where it left off", async ({ page }) => {
  await signUp(page);
  await page.route("/api/drafts", (route) => route.fulfill({ json: [SUMMARY] }));
  await page.route("/api/drafts/4", (route) => route.fulfill({ json: SAVED }));
  await page.goto("/documents/");

  const entry = page.getByRole("link", { name: /Pilot Agreement/ });
  await expect(entry).toContainText("Acme Corp and Initech");
  await entry.click();

  await expect(page).toHaveURL(/\/draft\/\?id=4$/);
  await expect(chatLog(page)).toContainText("A Pilot Agreement it is.");
  await expect(preview(page).getByRole("row", { name: /Pilot Period 60 days/ })).toBeVisible();

  const requests = await stubChat(page, { reply: "Updated.", documentId: "pilot-agreement", draft: SAVED.draft, draftId: 4 });
  await say(page, "Make it 90 days");
  await expect(chatLog(page)).toContainText("Updated.");
  expect(requests[0]).toMatchObject({ draftId: 4 });
});

test("a new draft's URL names it once saved, so a reload resumes it", async ({ page }) => {
  await openDraft(page);
  await stubChat(page, { reply: "Let's draft a Mutual NDA.", documentId: "mutual-nda", draftId: 4 });
  await say(page, "I need an NDA");
  await expect(chatLog(page)).toContainText("Let's draft a Mutual NDA.");
  await expect(page).toHaveURL(/\/draft\/\?id=4$/);
  await expect(page.getByText("Saved to My documents after every reply.")).toBeVisible();
});

test("shows the draft disclaimer while drafting, but does not print it", async ({ page }) => {
  await openDraft(page);
  const note = page.getByRole("note");
  await expect(note).toContainText("Have them reviewed by a qualified lawyer");
  await page.emulateMedia({ media: "print" });
  await expect(note).toBeHidden();
});

test("the documents page has no automatically detectable WCAG 2.1 A/AA violations", async ({ page }) => {
  await signUp(page);
  await page.route("/api/drafts", (route) => route.fulfill({ json: [SUMMARY] }));
  await page.goto("/documents/");
  await expect(page.getByRole("link", { name: /Pilot Agreement/ })).toBeVisible();
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
});
