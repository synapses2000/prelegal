import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AppShell } from "@/components/AppShell";

const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  usePathname: () => "/documents/",
}));

const fetchMock = vi.fn();
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

function renderShell(me: Response) {
  fetchMock.mockImplementation(async (url: string) =>
    url === "/api/auth/me" ? me : new Response(null, { status: 204 }),
  );
  vi.stubGlobal("fetch", fetchMock);
  render(
    <AppShell>
      <p>Page content</p>
    </AppShell>,
  );
}

describe("AppShell", () => {
  it("shows the page, navigation and account once signed in", async () => {
    renderShell(json({ id: 1, email: "ada@example.com" }));
    expect(screen.queryByText("Page content")).toBeNull();
    expect(await screen.findByText("Page content")).toBeDefined();
    expect(screen.getByText("ada@example.com")).toBeDefined();
    expect(screen.getByRole("link", { name: "My documents" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "New document" }).getAttribute("href")).toBe("/draft/");
  });

  it("sends a user without a session to sign in", async () => {
    renderShell(json(null));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));
    expect(screen.queryByText("Page content")).toBeNull();
  });

  it("signs out", async () => {
    renderShell(json({ id: 1, email: "ada@example.com" }));
    fireEvent.click(await screen.findByRole("button", { name: "Sign out" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));
    expect(fetchMock.mock.calls.some(([u]) => u === "/api/auth/signout")).toBe(true);
  });
});
