import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { DocumentCreator } from "@/components/DocumentCreator";
import { GREETING, NDA_ID, emptyDraft, type ChatResult, type Draft } from "@/lib/chat";
import type { DocumentInfo } from "@/lib/documents";
import { defaultNdaData, prepareStandardTerms, type NdaData } from "@/lib/nda";

const ndaStandardTerms = prepareStandardTerms(
  readFileSync(join(__dirname, "..", "..", "..", "templates", "Mutual-NDA.md"), "utf8"),
);

const PILOT: DocumentInfo = {
  id: "pilot-agreement",
  name: "Pilot Agreement",
  description: "A trial.",
  roles: ["Customer", "Provider"],
  terms: ["Pilot Period", "Governing Law"],
  markdown:
    "1. **Pilot Access**\n    1. During the [Pilot Period](#term-pilot-period), [Customer](#term-customer) may use it. See [docs](https://example.com).",
};

const filledNda = (): NdaData => {
  const nda = defaultNdaData();
  nda.governingLaw = "Delaware";
  nda.confidentialityTerm = { kind: "open" };
  nda.parties[1].company = "Acme Corp";
  return nda;
};

const pilotDraft = (): Draft => ({
  fields: [
    { term: "Pilot Period", value: "90 days" },
    { term: "Governing Law", value: "" },
  ],
  parties: [
    { role: "Customer", name: "", title: "", company: "Acme Corp", noticeAddress: "", date: "" },
    { role: "Provider", name: "Jane Doe", title: "CEO", company: "Initech", noticeAddress: "", date: "" },
  ],
});

let searchParams = new URLSearchParams();
vi.mock("next/navigation", () => ({ useSearchParams: () => searchParams }));

const SAVED_PILOT = {
  id: 7,
  documentId: PILOT.id,
  nda: defaultNdaData(),
  draft: pilotDraft(),
  messages: [GREETING, { role: "user", content: "A pilot with Acme" }, { role: "assistant", content: "Saved reply." }],
};

const fetchMock = vi.fn();
let chatReplies: ChatResult[] = [];

beforeEach(() => {
  chatReplies = [];
  searchParams = new URLSearchParams();
  fetchMock.mockImplementation(async (url: string) => {
    if (url === "/api/chat") {
      const next = chatReplies.shift();
      return next ? new Response(JSON.stringify(next)) : new Response("", { status: 500 });
    }
    if (url === `/api/documents/${PILOT.id}`) return new Response(JSON.stringify(PILOT));
    if (url === "/api/drafts/7") return new Response(JSON.stringify(SAVED_PILOT));
    return new Response("", { status: 404 });
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  fetchMock.mockReset();
  vi.unstubAllGlobals();
});

function replyWith(reply: string, state: Partial<ChatResult>) {
  chatReplies.push({
    reply,
    documentId: null,
    nda: defaultNdaData(),
    draft: emptyDraft(),
    draftId: state.documentId ? 1 : null,
    ...state,
  });
}

function setup() {
  render(<DocumentCreator ndaStandardTerms={ndaStandardTerms} />);
  return within(screen.getByRole("article", { name: "Document preview" }));
}

const chatLog = () => within(screen.getByRole("log"));

function say(text: string) {
  fireEvent.change(screen.getByLabelText("Message"), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
}

const chatCalls = () => fetchMock.mock.calls.filter(([url]) => url === "/api/chat");

describe("DocumentCreator", () => {
  it("opens with the greeting and no document chosen", () => {
    const preview = setup();
    expect(chatLog().getByText(GREETING.content)).toBeDefined();
    expect(preview.getByText(/Your document will appear here/)).toBeDefined();
    expect(screen.getByRole("button", { name: "Download PDF" })).toHaveProperty("disabled", true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows the NDA, with today's date, once the assistant chooses it", async () => {
    const preview = setup();
    replyWith("Let's draft an NDA.", { documentId: NDA_ID });
    say("I need an NDA");

    expect(await chatLog().findByText("Let's draft an NDA.")).toBeDefined();
    const today = new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    expect(preview.getByText(today)).toBeDefined();
    expect(preview.getByText("[Fill in state]")).toBeDefined();
    expect(screen.getAllByRole("heading", { level: 1, name: "Mutual Non-Disclosure Agreement" })[0]).toBeDefined();
    expect(screen.getByRole("button", { name: "Download PDF" })).toHaveProperty("disabled", false);
  });

  it("sends the conversation and state, then fills the NDA from the reply", async () => {
    const preview = setup();
    replyWith("Noted. Which court?", { documentId: NDA_ID, nda: filledNda() });
    say("Delaware law, Acme Corp, keep it confidential forever");

    expect(await chatLog().findByText("Noted. Which court?")).toBeDefined();
    expect(preview.getByText("Delaware")).toBeDefined();
    expect(preview.getByText("Acme Corp")).toBeDefined();
    expect(preview.getByText("In perpetuity.")).toBeDefined();
    expect((screen.getByLabelText("Message") as HTMLTextAreaElement).value).toBe("");

    const [url, init] = chatCalls()[0];
    expect(url).toBe("/api/chat");
    expect(JSON.parse(init.body)).toEqual({
      messages: [GREETING, { role: "user", content: "Delaware law, Acme Corp, keep it confidential forever" }],
      documentId: null,
      // The raw NDA: a blank effective date still means today.
      nda: defaultNdaData(),
      draft: emptyDraft(),
      draftId: null,
    });
  });

  it("fetches and shows a generic document with its key terms and parties", async () => {
    const preview = setup();
    replyWith("A Pilot Agreement it is.", { documentId: PILOT.id, draft: pilotDraft() });
    say("Acme wants to trial our product");

    expect(await preview.findByRole("heading", { level: 1, name: "Pilot Agreement" })).toBeDefined();
    expect(fetchMock).toHaveBeenCalledWith(`/api/documents/${PILOT.id}`);
    const keyTerms = within(preview.getAllByRole("table")[0]);
    expect(keyTerms.getByRole("row", { name: /Pilot Period 90 days/ })).toBeDefined();
    expect(keyTerms.getByRole("row", { name: /Customer Acme Corp/ })).toBeDefined();
    expect(keyTerms.getByText("[Governing Law]")).toBeDefined();
    const signatures = within(preview.getAllByRole("table")[1]);
    expect(signatures.getByRole("columnheader", { name: "CUSTOMER" })).toBeDefined();
    expect(signatures.getByText("Jane Doe")).toBeDefined();
    expect(screen.getAllByRole("heading", { level: 1, name: "Pilot Agreement" })[0]).toBeDefined();
  });

  it("links a generic document's defined terms to their rows, with the value on hover", async () => {
    const preview = setup();
    replyWith("Done.", { documentId: PILOT.id, draft: pilotDraft() });
    say("Pilot please");
    await preview.findByRole("heading", { level: 1, name: "Pilot Agreement" });

    const period = preview.getByRole("link", { name: "Pilot Period" });
    expect(period.getAttribute("href")).toBe("#term-pilot-period");
    expect(period.getAttribute("title")).toBe("90 days");
    expect(document.getElementById("term-pilot-period")).not.toBeNull();
    expect(preview.getByRole("link", { name: "Customer" }).getAttribute("title")).toBe("Acme Corp");
    expect(preview.getByRole("link", { name: "docs" }).getAttribute("target")).toBe("_blank");
  });

  it("keeps the draft and shows an error when the assistant cannot be reached", async () => {
    setup();
    say("Hello");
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

  it("remembers the saved draft, sends its id with later turns and puts it in the URL", async () => {
    const replaceState = vi.spyOn(window.history, "replaceState");
    setup();
    expect(screen.getByText(/Saved to My documents once/)).toBeDefined();
    replyWith("Noted.", { documentId: NDA_ID, draftId: 3 });
    say("NDA");
    await chatLog().findByText("Noted.");
    expect(replaceState).toHaveBeenCalledWith(null, "", "?id=3");
    expect(screen.getByText(/Saved to My documents after every reply/)).toBeDefined();

    replyWith("Again.", { documentId: NDA_ID, draftId: 3 });
    say("More");
    await chatLog().findByText("Again.");
    expect(JSON.parse(chatCalls()[1][1].body).draftId).toBe(3);
    expect(replaceState).toHaveBeenCalledOnce();
    replaceState.mockRestore();
  });

  it("resumes the saved draft named in the URL", async () => {
    searchParams = new URLSearchParams("id=7");
    const preview = setup();
    expect(await chatLog().findByText("Saved reply.")).toBeDefined();
    expect(chatLog().getByText("A pilot with Acme")).toBeDefined();
    expect(await preview.findByRole("row", { name: /Pilot Period 90 days/ })).toBeDefined();

    replyWith("Continuing.", { documentId: PILOT.id, draft: pilotDraft(), draftId: 7 });
    say("Go on");
    await chatLog().findByText("Continuing.");
    const body = JSON.parse(chatCalls()[0][1].body);
    expect(body.draftId).toBe(7);
    expect(body.messages).toHaveLength(4);
  });

  it("says so when a saved draft cannot be opened", async () => {
    searchParams = new URLSearchParams("id=99");
    setup();
    expect((await screen.findByRole("alert")).textContent).toMatch(/could not be opened/);
  });

  it("shows the draft disclaimer beside the preview", () => {
    setup();
    expect(screen.getByRole("note").textContent).toMatch(/drafts, not legal advice.*reviewed by a qualified lawyer/);
  });

  it("links NDA Standard Terms references to the cover page with the value on hover", async () => {
    const preview = setup();
    replyWith("Noted.", { documentId: NDA_ID, nda: filledNda() });
    say("NDA");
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
    for (const link of preview.getAllByRole("link").filter((a) => a.getAttribute("href")?.startsWith("#"))) {
      expect(document.getElementById(link.getAttribute("href")!.slice(1))).not.toBeNull();
    }
    expect(preview.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual([
      "Mutual Non-Disclosure Agreement",
    ]);
  });

  it("opens the print dialog for Download PDF", async () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    setup();
    replyWith("Noted.", { documentId: NDA_ID });
    say("NDA");
    await chatLog().findByText("Noted.");
    fireEvent.click(screen.getByRole("button", { name: "Download PDF" }));
    expect(print).toHaveBeenCalledOnce();
  });
});
