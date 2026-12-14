"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import type { ChatMessage } from "@/lib/chat";

const subscribeToNothing = () => () => {};

/**
 * The conversation with the assistant. `onSend` resolves to true once the
 * message went through; the draft is kept on failure so it can be resent.
 */
export function Chat({
  messages,
  busy,
  error,
  onSend,
}: {
  messages: ChatMessage[];
  busy: boolean;
  error: string | null;
  onSend: (text: string) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState("");
  const log = useRef<HTMLDivElement>(null);
  // Typing is enabled once hydrated, so nothing typed into the prerendered page is lost.
  const hydrated = useSyncExternalStore(subscribeToNothing, () => true, () => false);

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages, busy]);

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    const text = draft.trim();
    if (!text || busy) return;
    if (await onSend(text)) setDraft("");
  }

  function sendOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  }

  return (
    <section
      aria-label="Chat with the assistant"
      className="flex h-[32rem] flex-col rounded-lg border border-zinc-200 bg-white lg:h-full"
    >
      <div ref={log} role="log" className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.map((message, index) => (
          <p
            key={index}
            className={`max-w-[85%] whitespace-pre-wrap rounded-lg px-3 py-2 text-sm ${
              message.role === "user"
                ? "ml-auto bg-[#209dd7]/10 text-zinc-900"
                : "bg-zinc-100 text-zinc-900"
            }`}
          >
            <span className="sr-only">{message.role === "user" ? "You: " : "Assistant: "}</span>
            {message.content}
          </p>
        ))}
        {busy && <p className="text-sm text-zinc-600">Thinking…</p>}
      </div>
      {error && (
        <p role="alert" className="mx-4 mb-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}
      <form onSubmit={submit} className="flex gap-2 border-t border-zinc-200 p-3">
        <textarea
          aria-label="Message"
          rows={2}
          disabled={!hydrated}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={sendOnEnter}
          placeholder="Type your answer…"
          className="flex-1 resize-none rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 focus:border-[#209dd7] focus:outline-none focus:ring-1 focus:ring-[#209dd7]"
        />
        <button
          type="submit"
          disabled={busy || !draft.trim()}
          className="self-end rounded-md bg-[#753991] px-4 py-2 text-sm font-medium text-white hover:bg-[#5f2e76] disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </section>
  );
}
