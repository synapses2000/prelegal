"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import {
  GREETING,
  NDA_ID,
  emptyDraft,
  sendChat,
  type ChatMessage,
  type ChatState,
} from "@/lib/chat";
import { fetchDocument, type DocumentInfo } from "@/lib/documents";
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

/** The date only changes at midnight, which a prototype need not track. */
const subscribeToNothing = () => () => {};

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
 * "Download PDF" opens the browser's print dialog; print styles in
 * globals.css hide everything except the document.
 */
export function DocumentCreator({ ndaStandardTerms }: { ndaStandardTerms: string }) {
  const [state, setState] = useState<ChatState>(initialState);
  const [messages, setMessages] = useState<ChatMessage[]>([GREETING]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doc, setDoc] = useState<DocumentInfo | null>(null);
  // A blank effective date means today. The page is prerendered at build
  // time, so "today" is read only in the browser: the server snapshot is "".
  const today = useSyncExternalStore(subscribeToNothing, todayIso, () => "");
  const { documentId } = state;
  const isGeneric = documentId !== null && documentId !== NDA_ID;

  useEffect(() => {
    if (!isGeneric || doc?.id === documentId) return;
    fetchDocument(documentId)
      .then(setDoc)
      .catch(() => setError("The document could not be loaded. Please try again."));
  }, [isGeneric, documentId, doc]);

  /** Sends a message; on failure the message is dropped so it can be resent. */
  async function send(text: string): Promise<boolean> {
    const history: ChatMessage[] = [...messages, { role: "user", content: text }];
    setMessages(history);
    setBusy(true);
    setError(null);
    try {
      // The raw NDA is sent, so a blank effective date still means today.
      const { reply, ...next } = await sendChat(history, state);
      setMessages([...history, { role: "assistant", content: reply }]);
      setState(next);
      return true;
    } catch {
      setMessages(messages);
      setError("The assistant could not be reached. Please try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setState(initialState());
    setMessages([GREETING]);
    setError(null);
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
    <div className="flex min-h-screen flex-col bg-zinc-100">
      <header className="no-print flex items-center justify-between border-b border-zinc-200 bg-white px-6 py-4">
        <div>
          <p className="text-lg font-semibold text-zinc-900">{title}</p>
          <p className="text-sm text-zinc-500">
            Chat with the assistant and the agreement fills in as you go.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={reset}
            disabled={busy}
            className="rounded-md border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={documentId === null}
            className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            Download PDF
          </button>
        </div>
      </header>

      <main className="grid flex-1 gap-6 p-6 lg:grid-cols-[minmax(320px,420px)_1fr]">
        <aside className="no-print lg:sticky lg:top-6 lg:h-[calc(100vh-7rem)]">
          <Chat messages={messages} busy={busy} error={error} onSend={send} />
        </aside>

        <article aria-label="Document preview" className={documentClass}>
          {preview}
        </article>
      </main>
    </div>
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
