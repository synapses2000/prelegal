import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { NdaCreator } from "@/components/NdaCreator";
import { GREETING } from "@/lib/chat";
import { defaultNdaData, prepareStandardTerms, type NdaData } from "@/lib/nda";

const standardTerms = prepareStandardTerms(
  readFileSync(join(__dirname, "..", "..", "..", "templates", "Mutual-NDA.md"), "utf8"),
);

const filled = (): NdaData => {
  const nda = defaultNdaData();
  nda.governingLaw = "Delaware";
  nda.confidentialityTerm = { kind: "open" };
  nda.parties[1].company = "Acme Corp";
  return nda;
};

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  fetchMock.mockReset();
  vi.unstubAllGlobals();
});

function replyWith(reply: string, nda: NdaData) {
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ reply, nda })));
}

function setup() {
  render(<NdaCreator standardTerms={standardTerms} />);
  return within(screen.getByRole("article", { name: "NDA preview" }));
}

const chatLog = () => within(screen.getByRole("log"));

async function say(text: string) {
  fireEvent.change(screen.getByLabelText("Message"), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
}

describe("NdaCreator", () => {
  it("opens with the assistant's greeting and an unfilled document", () => {
    const preview = setup();
    expect(chatLog().getByText(GREETING.content)).toBeDefined();
    expect(preview.getByText("[Fill in state]")).toBeDefined();
    expect(preview.getByText("[Fill in city or county and state]")).toBeDefined();
    expect(fetchMock).not.toHaveBeenCalled();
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

  it("sends the conversation and document, then shows the reply and fills the document", async () => {
    const preview = setup();
    replyWith("Noted. Which court?", filled());
    await say("Delaware law, Acme Corp, keep it confidential forever");

    expect(await chatLog().findByText("Noted. Which court?")).toBeDefined();
    expect(chatLog().getByText("Delaware law, Acme Corp, keep it confidential forever")).toBeDefined();
    expect(preview.queryByText("[Fill in state]")).toBeNull();
    expect(preview.getByText("Delaware")).toBeDefined();
    expect(preview.getByText("Acme Corp")).toBeDefined();
    expect(preview.getByText("In perpetuity.")).toBeDefined();
    expect((screen.getByLabelText("Message") as HTMLTextAreaElement).value).toBe("");

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/chat");
    expect(JSON.parse(init.body)).toEqual({
      messages: [GREETING, { role: "user", content: "Delaware law, Acme Corp, keep it confidential forever" }],
      // The raw document: a blank effective date still means today.
      nda: defaultNdaData(),
    });
  });

  it("keeps the draft and shows an error when the assistant cannot be reached", async () => {
    setup();
    fetchMock.mockResolvedValueOnce(new Response("", { status: 500 }));
    await say("Hello");

    expect((await screen.findByRole("alert")).textContent).toMatch(/could not be reached/);
    expect(chatLog().queryByText("Hello")).toBeNull();
    expect((screen.getByLabelText("Message") as HTMLTextAreaElement).value).toBe("Hello");
  });

  it("does not send an empty message", () => {
    setup();
    expect(screen.getByRole("button", { name: "Send" })).toHaveProperty("disabled", true);
    fireEvent.change(screen.getByLabelText("Message"), { target: { value: "   " } });
    fireEvent.submit(screen.getByLabelText("Message").closest("form")!);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("Reset restores the greeting and the defaults", async () => {
    const preview = setup();
    replyWith("Noted.", filled());
    await say("Delaware");
    await chatLog().findByText("Noted.");

    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(chatLog().queryByText("Noted.")).toBeNull();
    expect(chatLog().getByText(GREETING.content)).toBeDefined();
    expect(preview.getByText("[Fill in state]")).toBeDefined();
  });

  it("links Standard Terms references to the cover page with the value on hover", async () => {
    const preview = setup();
    replyWith("Noted.", filled());
    await say("Delaware");
    await chatLog().findByText("Noted.");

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
