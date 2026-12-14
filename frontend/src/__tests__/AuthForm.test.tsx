import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AuthForm } from "@/components/AuthForm";

const push = vi.fn();
const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace }) }));

const fetchMock = vi.fn();
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
  fetchMock.mockImplementation(async (url: string) =>
    url === "/api/auth/me" ? json(null) : json({ id: 1, email: "a@b.co" }),
  );
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

function submit(email: string, password: string, button: string) {
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: password } });
  fireEvent.click(screen.getByRole("button", { name: button }));
}

describe("AuthForm", () => {
  it("signs in and goes to the user's documents", async () => {
    render(<AuthForm mode="signin" />);
    expect(screen.getByRole("heading", { name: "Welcome back" })).toBeDefined();
    expect(screen.getByRole("link", { name: "Create an account" }).getAttribute("href")).toMatch(/^\/signup\/?$/);
    submit(" a@b.co ", "secret", "Sign in");
    await waitFor(() => expect(push).toHaveBeenCalledWith("/documents/"));
    const [url, init] = fetchMock.mock.calls.find(([u]) => u === "/api/auth/signin")!;
    expect(url).toBe("/api/auth/signin");
    expect(JSON.parse(init.body)).toEqual({ email: "a@b.co", password: "secret" });
  });

  it("shows the backend's message when sign-in fails", async () => {
    fetchMock.mockImplementation(async () => json({ detail: "Incorrect email or password" }, 401));
    render(<AuthForm mode="signin" />);
    submit("a@b.co", "wrong", "Sign in");
    expect((await screen.findByRole("alert")).textContent).toBe("Incorrect email or password");
    expect(push).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Sign in" })).toHaveProperty("disabled", false);
  });

  it("creates an account with a password of at least 8 characters", async () => {
    render(<AuthForm mode="signup" />);
    expect(screen.getByRole("heading", { name: "Create your account" })).toBeDefined();
    expect(screen.getByLabelText("Password")).toHaveProperty("minLength", 8);
    expect(screen.getByText("At least 8 characters.")).toBeDefined();
    submit("a@b.co", "long enough", "Create account");
    await waitFor(() => expect(push).toHaveBeenCalledWith("/documents/"));
    expect(fetchMock.mock.calls.some(([u]) => u === "/api/auth/signup")).toBe(true);
  });

  it("sends a signed-in user straight to their documents", async () => {
    fetchMock.mockImplementation(async () => json({ id: 1, email: "a@b.co" }));
    render(<AuthForm mode="signin" />);
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/documents/"));
  });
});
