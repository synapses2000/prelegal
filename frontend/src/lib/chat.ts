import type { NdaData, Party } from "@/lib/nda";

export type ChatMessage = { role: "user" | "assistant"; content: string };

export type RoleParty = Party & { role: string };

/** Values for a generic document: one per defined term, and one party per role. */
export type Draft = { fields: { term: string; value: string }[]; parties: RoleParty[] };

/** What the assistant is drafting: the chosen document (if any) and its values. */
export type ChatState = { documentId: string | null; nda: NdaData; draft: Draft };

export type ChatResult = ChatState & { reply: string };

export const NDA_ID = "mutual-nda";

export const emptyDraft = (): Draft => ({ fields: [], parties: [] });

/** The assistant's opening message, shown before any call to the model. */
export const GREETING: ChatMessage = {
  role: "assistant",
  content:
    "Hi! I'll help you draft a legal agreement, such as an NDA, a cloud service or pilot agreement, a DPA or an SLA. What kind of agreement do you need, and who is it between?",
};

/** Sends the conversation and current state; returns the reply and updated state. */
export async function sendChat(messages: ChatMessage[], state: ChatState): Promise<ChatResult> {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages, ...state }),
  });
  if (!response.ok) throw new Error(`Chat request failed: ${response.status}`);
  return response.json();
}
