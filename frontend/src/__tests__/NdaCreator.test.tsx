import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { NdaCreator } from "@/components/NdaCreator";
import { prepareStandardTerms } from "@/lib/nda";

const standardTerms = prepareStandardTerms(
  readFileSync(join(__dirname, "..", "..", "..", "templates", "Mutual-NDA.md"), "utf8"),
);

afterEach(cleanup);

function setup() {
  render(<NdaCreator standardTerms={standardTerms} />);
  return within(screen.getByRole("article", { name: "NDA preview" }));
}

describe("NdaCreator", () => {
  it("shows placeholders for unfilled cover page fields", () => {
    const preview = setup();
    expect(preview.getByText("[Fill in state]")).toBeDefined();
    expect(preview.getByText("[Fill in city or county and state]")).toBeDefined();
  });

  it("uses today's date as the default effective date", () => {
    const preview = setup();
    const today = new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    expect(preview.getByText(today)).toBeDefined();
  });

  it("updates the preview as the form changes", () => {
    const preview = setup();
    fireEvent.change(screen.getByLabelText(/Governing law/), {
      target: { value: "Delaware" },
    });
    fireEvent.change(screen.getAllByLabelText("Company")[1], {
      target: { value: "Acme Corp" },
    });
    expect(preview.queryByText("[Fill in state]")).toBeNull();
    expect(preview.getByText("Delaware")).toBeDefined();
    expect(preview.getByText("Acme Corp")).toBeDefined();
  });

  it("switches term wording when the open-ended option is chosen", () => {
    const preview = setup();
    fireEvent.click(screen.getByLabelText("In perpetuity"));
    expect(preview.getByText("In perpetuity.")).toBeDefined();
  });

  it("links Standard Terms references to the cover page with the value on hover", () => {
    const preview = setup();
    fireEvent.change(screen.getByLabelText(/Governing law/), {
      target: { value: "Delaware" },
    });
    const links = preview.getAllByRole("link", { name: "Governing Law" });
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link.getAttribute("href")).toBe("#cover-governing-law");
      expect(link.getAttribute("title")).toBe("Delaware");
    }
    for (const link of preview.getAllByRole("link", { name: "Jurisdiction" })) {
      expect(link.getAttribute("title")).toBe("Not filled in yet");
    }
  });

  it("points every Standard Terms reference at an element on the cover page", () => {
    const preview = setup();
    const links = preview
      .getAllByRole("link")
      .filter((a) => a.getAttribute("href")?.startsWith("#"));
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      const target = link.getAttribute("href")!.slice(1);
      expect(document.getElementById(target), target).not.toBeNull();
    }
  });

  it("lets the years box be cleared and retyped", () => {
    const preview = setup();
    const years = screen.getByLabelText("MNDA term: number of years");
    fireEvent.change(years, { target: { value: "" } });
    expect((years as HTMLInputElement).value).toBe("");
    fireEvent.change(years, { target: { value: "5" } });
    expect((years as HTMLInputElement).value).toBe("5");
    expect(preview.getByText("Expires 5 years from Effective Date.")).toBeDefined();
  });

  it.each(["0", "100", ""])("ignores an invalid years value %j and restores it on blur", (value) => {
    const preview = setup();
    const years = screen.getByLabelText("Term of confidentiality: number of years");
    fireEvent.change(years, { target: { value: "3" } });
    fireEvent.change(years, { target: { value } });
    expect(preview.getByText(/^3 years from Effective Date/)).toBeDefined();
    fireEvent.blur(years);
    expect((years as HTMLInputElement).value).toBe("3");
  });

  it("gives each term its own labelled group", () => {
    setup();
    expect(screen.getByRole("group", { name: "MNDA term" })).toBeDefined();
    expect(screen.getByRole("group", { name: "Term of confidentiality" })).toBeDefined();
  });

  it("has a single h1, the agreement title", () => {
    setup();
    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings.map((h) => h.textContent)).toEqual(["Mutual Non-Disclosure Agreement"]);
  });

  it("opens the print dialog for Download PDF", () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Download PDF" }));
    expect(print).toHaveBeenCalledOnce();
  });
});
