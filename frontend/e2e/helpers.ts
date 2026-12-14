import type { Page, Route } from "@playwright/test";
import { expect } from "./fixtures";

export const preview = (page: Page) => page.getByRole("article", { name: "Document preview" });
export const chatLog = (page: Page) => page.getByRole("log");

export const EMPTY_PARTY = { name: "", title: "", company: "", noticeAddress: "", date: "" };
export const DEFAULT_NDA = {
  purpose: "Evaluating whether to enter into a business relationship with the other party.",
  effectiveDate: "",
  mndaTerm: { kind: "years", years: 1 },
  confidentialityTerm: { kind: "years", years: 1 },
  governingLaw: "",
  jurisdiction: "",
  modifications: "",
  parties: [EMPTY_PARTY, EMPTY_PARTY],
};
const NOTHING_CHOSEN = {
  documentId: null,
  nda: DEFAULT_NDA,
  draft: { fields: [], parties: [] },
  draftId: null,
};

export const PASSWORD = "correct horse";
export const uniqueEmail = () => `user-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`;

/** Registers a fresh account through the real backend; the page's context is then signed in. */
export async function signUp(page: Page, email = uniqueEmail()) {
  const response = await page.request.post("/api/auth/signup", { data: { email, password: PASSWORD } });
  expect(response.status()).toBe(201);
  return email;
}

/**
 * Stubs the backend's chat endpoint: each request gets the next reply in
 * `replies` (merged over an empty state). Returns the request bodies.
 */
export async function stubChat(page: Page, ...replies: Record<string, unknown>[]) {
  const requests: Record<string, unknown>[] = [];
  await page.route("/api/chat", async (route: Route) => {
    requests.push(route.request().postDataJSON());
    await route.fulfill({ json: { ...NOTHING_CHOSEN, ...replies[requests.length - 1] } });
  });
  return requests;
}

export async function say(page: Page, text: string) {
  await page.getByLabel("Message").fill(text);
  await page.getByLabel("Message").press("Enter");
}

/** Signs up, then opens the drafting page, ready to type once hydrated. */
export async function openDraft(page: Page) {
  await signUp(page);
  await page.goto("/draft/");
  await expect(page.getByLabel("Message")).toBeEnabled();
}

export const today = (page: Page) =>
  page.evaluate(() =>
    new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }),
  );

/** Clears the console error a browser logs for a request that is expected to fail with `status`. */
export function allowFailedRequest(consoleErrors: string[], status: number) {
  const unexpected = consoleErrors.filter((e) => !e.includes(`status of ${status}`));
  expect(unexpected).toEqual([]);
  consoleErrors.length = 0;
}
