import type { NdaData } from "@/lib/nda";

export type ChatMessage = { role: "user" | "assistant"; content: string };

export type ChatResult = { reply: string; nda: NdaData };

/** The assistant's opening message, shown before any call to the model. */
export const GREETING: ChatMessage = {
  role: "assistant",
  content:
    "Hi! I'll help you draft a Mutual Non-Disclosure Agreement. Tell me about the deal: who are the two companies, and what will you be sharing confidential information for?",
};

/** Sends the conversation and current document; returns the reply and updated document. */
export async function sendChat(messages: ChatMessage[], nda: NdaData): Promise<ChatResult> {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages, nda }),
  });
  if (!response.ok) throw new Error(`Chat request failed: ${response.status}`);
  return response.json();
}
