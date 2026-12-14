import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { PASSWORD, allowFailedRequest, signUp, uniqueEmail } from "./helpers";

/** The sign-in page: the site root, not merely any URL ending in "/". */
const SIGN_IN = /^https?:\/\/[^/]+\/$/;

async function submit(page: Page, email: string, password: string, button: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: button }).click();
}

async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
}

test("signs up, signs out and signs back in", async ({ page }) => {
  const email = uniqueEmail();
  await page.goto("/");
  await expect(page).toHaveTitle("Prelegal");
  await page.getByRole("link", { name: "Create an account" }).click();
  await expect(page).toHaveTitle("Create your account | Prelegal");
  await submit(page, email, PASSWORD, "Create account");

  await expect(page).toHaveURL(/\/documents\/$/);
  await expect(page.getByRole("heading", { name: "No documents yet" })).toBeVisible();
  await expect(page.getByText(email)).toBeVisible({ visible: page.viewportSize()!.width >= 640 });

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(SIGN_IN);
  await page.goto("/documents/");
  await expect(page).toHaveURL(SIGN_IN);

  await submit(page, email.toUpperCase(), PASSWORD, "Sign in");
  await expect(page).toHaveURL(/\/documents\/$/);
  await expect(page.getByRole("heading", { name: "My documents" })).toBeVisible();
});

test("rejects a wrong password", async ({ page, consoleErrors }) => {
  const email = await signUp(page);
  await page.request.post("/api/auth/signout");
  await page.goto("/");
  await submit(page, email, "not the password", "Sign in");
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("Incorrect email or password");
  await expect(page).toHaveURL(SIGN_IN);
  allowFailedRequest(consoleErrors, 401);
});

test("rejects an email that already has an account", async ({ page, consoleErrors }) => {
  const email = await signUp(page);
  await page.request.post("/api/auth/signout");
  await page.goto("/signup/");
  await submit(page, email, PASSWORD, "Create account");
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(
    "An account with this email already exists",
  );
  allowFailedRequest(consoleErrors, 409);
});

test("sends a signed-in user from sign-in to their documents", async ({ page }) => {
  await signUp(page);
  await page.goto("/");
  await expect(page).toHaveURL(/\/documents\/$/);
});

test("the creator needs a session", async ({ page }) => {
  await page.goto("/draft/");
  await expect(page).toHaveURL(SIGN_IN);
});

test("the API is served from the same origin", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.ok()).toBe(true);
  expect(await response.json()).toEqual({ status: "ok" });
});

test("sign-in and sign-up pages have no automatically detectable WCAG 2.1 A/AA violations", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Sign in" })).toBeEnabled();
  await expectNoAxeViolations(page);
  await page.goto("/signup/");
  await expect(page.getByRole("button", { name: "Create account" })).toBeEnabled();
  await expectNoAxeViolations(page);
});
