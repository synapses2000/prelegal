import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { LoginForm } from "@/components/LoginForm";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

afterEach(() => {
  cleanup();
  push.mockClear();
});

describe("LoginForm", () => {
  it("asks for email and password", () => {
    render(<LoginForm />);
    expect(screen.getByRole("heading", { name: "Prelegal" })).toBeDefined();
    expect(screen.getByLabelText("Email")).toHaveProperty("required", true);
    expect(screen.getByLabelText("Password")).toHaveProperty("required", true);
  });

  it("takes the user to the document creator on sign in, without checking credentials", () => {
    render(<LoginForm />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "a@b.co" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "anything" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(push).toHaveBeenCalledWith("/draft/");
  });
});
