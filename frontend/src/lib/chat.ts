import { api } from "@/lib/api";
import type { NdaData, Party } from "@/lib/nda";

export type ChatMessage = { role: "user" | "assistant"; content: string };

export type RoleParty = Party & { role: string };

/** Values for a generic document: one per defined term, and one party per role. */
export type Draft = { fields: { term: string; value: string }[]; parties: RoleParty[] };

/** What the assistant is drafting: the chosen document (if any) and its values. */
export type ChatState = { documentId: string | null; nda: NdaData; draft: Draft };

/** The reply and new state, plus the saved draft's id once a document is chosen. */
export type ChatResult = ChatState & { reply: string; draftId: number | null };

export const NDA_ID = "mutual-nda";

export const emptyDraft = (): Draft => ({ fields: [], parties: [] });

/** The assistant's opening message, shown before any call to the model. */
export const GREETING: ChatMessage = {
  role: "assistant",
  content:
    "Hi! I'll help you draft a legal agreement, such as an NDA, a cloud service or pilot agreement, a DPA or an SLA. What kind of agreement do you need, and who is it between?",
};

/**
 * Sends the conversation and current state; returns the reply and updated
 * state. The backend saves the draft (`draftId`, or a new one) after the turn.
 */
export const sendChat = (messages: ChatMessage[], state: ChatState, draftId: number | null) =>
  api<ChatResult>("/api/chat", { messages, ...state, draftId });
