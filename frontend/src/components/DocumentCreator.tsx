"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { subscribeToNothing } from "@/lib/hydration";
import {
  GREETING,
  NDA_ID,
  emptyDraft,
  sendChat,
  type ChatMessage,
  type ChatState,
} from "@/lib/chat";
import { fetchDocument, type DocumentInfo } from "@/lib/documents";
import { getDraft } from "@/lib/drafts";
import {
  defaultNdaData,
  fieldValue,
  parseFieldLink,
  todayIso,
  withEffectiveDate,
  type NdaData,
} from "@/lib/nda";
import { CoverPage } from "./CoverPage";
import { GenericDocument } from "./GenericDocument";
import { Chat } from "./Chat";
import { StandardTerms } from "./StandardTerms";

const initialState = (): ChatState => ({
  documentId: null,
  nda: defaultNdaData(),
  draft: emptyDraft(),
});

const documentClass =
  "document mx-auto w-full max-w-[8.5in] bg-white p-10 font-serif text-[15px] leading-relaxed text-zinc-900 shadow";

/**
 * The document creator: a chat with the AI assistant on the left, which
 * chooses the document and fills it in, and a live preview on the right.
 * The backend saves the draft after every turn; `?id=N` resumes draft N.
 * "Download PDF" opens the browser's print dialog; print styles in
 * globals.css hide everything except the document.
 */
export function DocumentCreator({ ndaStandardTerms }: { ndaStandardTerms: string }) {
  const requestedId = Number(useSearchParams().get("id")) || null;
  const [state, setState] = useState<ChatState>(initialState);
  const [messages, setMessages] = useState<ChatMessage[]>([GREETING]);
  const [draftId, setDraftId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doc, setDoc] = useState<DocumentInfo | null>(null);
  // A blank effective date means today. The page is prerendered at build
  // time, so "today" is read only in the browser: the server snapshot is "".
  // The date only changes at midnight, which need not be tracked.
  const today = useSyncExternalStore(subscribeToNothing, todayIso, () => "");
  const { documentId } = state;
  const isGeneric = documentId !== null && documentId !== NDA_ID;

  useEffect(() => {
    if (!isGeneric || doc?.id === documentId) return;
    fetchDocument(documentId)
      .then(setDoc)
      .catch(() => setError("The document could not be loaded. Please try again."));
  }, [isGeneric, documentId, doc]);

  // Opens the saved draft named in the URL. Once this page saves a new draft,
  // the URL names it too, and then the two ids already match.
  useEffect(() => {
    if (requestedId === null || requestedId === draftId) return;
    getDraft(requestedId)
      .then(({ id, messages, ...saved }) => {
        setState(saved);
        setMessages(messages);
        setDraftId(id);
      })
      .catch(() => setError("This document could not be opened."));
  }, [requestedId, draftId]);

  /** Sends a message; on failure the message is dropped so it can be resent. */
  async function send(text: string): Promise<boolean> {
    const history: ChatMessage[] = [...messages, { role: "user", content: text }];
    setMessages(history);
    setBusy(true);
    setError(null);
    try {
      // The raw NDA is sent, so a blank effective date still means today.
      const { reply, draftId: savedId, ...next } = await sendChat(history, state, draftId);
      setMessages([...history, { role: "assistant", content: reply }]);
      setState(next);
      if (savedId !== null && savedId !== draftId) {
        setDraftId(savedId);
        // So a reload, or the browser's back button, returns to this draft.
        window.history.replaceState(null, "", `?id=${savedId}`);
      }
      return true;
    } catch {
      setMessages(messages);
      setError("The assistant could not be reached. Please try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  const loadedDoc = isGeneric && doc?.id === documentId ? doc : null;
  let title = "New agreement";
  let preview = (
    <Placeholder>Your document will appear here once you and the assistant have chosen it.</Placeholder>
  );
  if (documentId === NDA_ID) {
    title = "Mutual Non-Disclosure Agreement";
    preview = <NdaPreview nda={withEffectiveDate(state.nda, today)} standardTerms={ndaStandardTerms} />;
  } else if (loadedDoc) {
    title = loadedDoc.name;
    preview = <GenericDocument doc={loadedDoc} draft={state.draft} />;
  } else if (isGeneric) {
    preview = <Placeholder>Loading the document…</Placeholder>;
  }

  return (
    <main className="grid flex-1 gap-6 p-6 lg:grid-cols-[minmax(320px,420px)_1fr]">
      <aside className="no-print lg:sticky lg:top-6 lg:h-[calc(100vh-7.5rem)]">
        <Chat messages={messages} busy={busy} error={error} onSend={send} />
      </aside>

      <div className="min-w-0 space-y-4">
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold text-[#032147]">{title}</h1>
            <p className="text-sm text-zinc-600">
              {draftId === null
                ? "Saved to My documents once the assistant has chosen a document."
                : "Saved to My documents after every reply."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={documentId === null}
            className="rounded-md bg-[#176f9c] px-4 py-2 text-sm font-medium text-white hover:bg-[#156a95] disabled:opacity-50"
          >
            Download PDF
          </button>
        </div>
        <p
          role="note"
          className="no-print rounded-md border border-[#ecad0a]/50 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <strong>Draft for review.</strong> Documents created with Prelegal are drafts, not legal
          advice. Have them reviewed by a qualified lawyer before you sign or rely on them.
        </p>
        <article aria-label="Document preview" className={documentClass}>
          {preview}
        </article>
      </div>
    </main>
  );
}

function Placeholder({ children }: { children: ReactNode }) {
  return <p className="py-24 text-center font-sans text-zinc-600">{children}</p>;
}

function NdaPreview({ nda, standardTerms }: { nda: NdaData; standardTerms: string }) {
  const valueOf = (href: string) => {
    const field = parseFieldLink(href);
    return field ? fieldValue(nda, field) : undefined;
  };
  return (
    <>
      <CoverPage data={nda} />
      <div className="page-break mt-12 border-t border-zinc-200 pt-10">
        <StandardTerms markdown={standardTerms} valueOf={valueOf} />
      </div>
    </>
  );
}
