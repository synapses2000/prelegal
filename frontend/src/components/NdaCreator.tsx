"use client";

import { useState, useSyncExternalStore } from "react";
import { GREETING, sendChat, type ChatMessage } from "@/lib/chat";
import {
  defaultNdaData,
  todayIso,
  withEffectiveDate,
  type NdaData,
} from "@/lib/nda";
import { CoverPage } from "./CoverPage";
import { NdaChat } from "./NdaChat";
import { StandardTerms } from "./StandardTerms";

/** The date only changes at midnight, which a prototype need not track. */
const subscribeToNothing = () => () => {};

/**
 * The NDA creator: a chat with the AI assistant on the left, which fills in
 * the document, and a live preview of the document on the right.
 * "Download PDF" opens the browser's print dialog; print styles in
 * globals.css hide everything except the document.
 */
export function NdaCreator({ standardTerms }: { standardTerms: string }) {
  const [input, setInput] = useState<NdaData>(defaultNdaData);
  const [messages, setMessages] = useState<ChatMessage[]>([GREETING]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A blank effective date means today. The page is prerendered at build
  // time, so "today" is read only in the browser: the server snapshot is "".
  const today = useSyncExternalStore(subscribeToNothing, todayIso, () => "");
  const data = withEffectiveDate(input, today);

  /** Sends a message; on failure the message is dropped so it can be resent. */
  async function send(text: string): Promise<boolean> {
    const history: ChatMessage[] = [...messages, { role: "user", content: text }];
    setMessages(history);
    setBusy(true);
    setError(null);
    try {
      // The raw input is sent, so a blank effective date still means today.
      const result = await sendChat(history, input);
      setMessages([...history, { role: "assistant", content: result.reply }]);
      setInput(result.nda);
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
    setInput(defaultNdaData());
    setMessages([GREETING]);
    setError(null);
  }

  return (
    <div className="flex min-h-screen flex-col bg-zinc-100">
      <header className="no-print flex items-center justify-between border-b border-zinc-200 bg-white px-6 py-4">
        <div>
          <p className="text-lg font-semibold text-zinc-900">Mutual NDA Creator</p>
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
            className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
          >
            Download PDF
          </button>
        </div>
      </header>

      <main className="grid flex-1 gap-6 p-6 lg:grid-cols-[minmax(320px,420px)_1fr]">
        <aside className="no-print lg:sticky lg:top-6 lg:h-[calc(100vh-7rem)]">
          <NdaChat messages={messages} busy={busy} error={error} onSend={send} />
        </aside>

        <article
          aria-label="NDA preview"
          className="document mx-auto w-full max-w-[8.5in] bg-white p-10 font-serif text-[15px] leading-relaxed text-zinc-900 shadow"
        >
          <CoverPage data={data} />
          <div className="page-break mt-12 border-t border-zinc-200 pt-10">
            <StandardTerms markdown={standardTerms} data={data} />
          </div>
        </article>
      </main>
    </div>
  );
}
