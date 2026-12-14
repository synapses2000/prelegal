import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { DocumentsList } from "@/components/DocumentsList";
import { formatUpdated } from "@/lib/drafts";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderList(response: Response) {
  vi.stubGlobal("fetch", vi.fn(async () => response));
  render(<DocumentsList />);
}

describe("DocumentsList", () => {
  it("lists the saved documents, each linking to the creator", async () => {
    renderList(
      new Response(
        JSON.stringify([
          { id: 2, documentId: "pilot-agreement", name: "Pilot Agreement", parties: ["Acme", "Initech"], updatedAt: "2026-12-13 15:04:05" },
          { id: 1, documentId: "mutual-nda", name: "Mutual Non-Disclosure Agreement", parties: [], updatedAt: "2026-12-12 09:00:00" },
        ]),
      ),
    );
    const pilot = await screen.findByRole("link", { name: /Pilot Agreement/ });
    expect(pilot.getAttribute("href")).toMatch(/^\/draft\/?\?id=2$/);
    expect(pilot.textContent).toContain("Acme and Initech");
    expect(pilot.textContent).toContain(`Updated ${formatUpdated("2026-12-13 15:04:05")}`);
    expect(screen.getByRole("link", { name: /Mutual Non-Disclosure/ }).textContent).toContain(
      "Parties not named yet",
    );
  });

  it("invites a new user to draft their first agreement", async () => {
    renderList(new Response("[]"));
    expect(await screen.findByRole("heading", { name: "No documents yet" })).toBeDefined();
    expect(screen.getByRole("link", { name: "Draft your first agreement" }).getAttribute("href")).toBe("/draft/");
  });

  it("says so when the documents cannot be loaded", async () => {
    renderList(new Response("", { status: 500 }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/could not be loaded/);
  });
});

describe("formatUpdated", () => {
  it("reads the backend's timestamps as UTC", () => {
    expect(formatUpdated("2026-12-13 15:04:05")).toBe(
      new Date(Date.UTC(2026, 11, 13, 15, 4, 5)).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }),
    );
  });
});
