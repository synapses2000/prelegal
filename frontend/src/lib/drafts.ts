import { api } from "@/lib/api";
import type { ChatMessage, ChatState } from "@/lib/chat";

/** A saved draft as listed on the documents page. */
export type DraftSummary = {
  id: number;
  documentId: string;
  name: string;
  parties: string[];
  updatedAt: string;
};

/** A saved draft with everything needed to resume it. */
export type SavedDraft = ChatState & { id: number; messages: ChatMessage[] };

export const listDrafts = () => api<DraftSummary[]>("/api/drafts");
export const getDraft = (id: number) => api<SavedDraft>(`/api/drafts/${id}`);

/** Formats the backend's UTC "yyyy-mm-dd hh:mm:ss" timestamp in the user's time zone. */
export const formatUpdated = (updatedAt: string) =>
  new Date(`${updatedAt.replace(" ", "T")}Z`).toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });
