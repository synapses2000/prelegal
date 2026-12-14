"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatUpdated, listDrafts, type DraftSummary } from "@/lib/drafts";

/** The user's saved documents, most recent first, each opening in the creator. */
export function DocumentsList() {
  const [drafts, setDrafts] = useState<DraftSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listDrafts()
      .then(setDrafts)
      .catch(() => setError("Your documents could not be loaded. Please refresh the page."));
  }, []);

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 p-6">
      <h1 className="text-2xl font-semibold text-[#032147]">My documents</h1>
      <p className="mt-1 text-sm text-zinc-600">
        Every agreement you draft is saved here as you go. Open one to keep working on it.
      </p>

      {error && (
        <p role="alert" className="mt-6 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {!drafts && !error && <p className="mt-10 text-center text-zinc-600">Loading…</p>}
      {drafts?.length === 0 && (
        <div className="mt-8 rounded-lg border border-dashed border-zinc-300 bg-white p-12 text-center">
          <h2 className="text-lg font-semibold text-[#032147]">No documents yet</h2>
          <p className="mt-1 text-sm text-zinc-600">
            Tell the assistant what you need, and it will draft the agreement with you.
          </p>
          <a
            href="/draft/"
            className="mt-6 inline-block rounded-md bg-[#753991] px-4 py-2 text-sm font-medium text-white hover:bg-[#5f2e76]"
          >
            Draft your first agreement
          </a>
        </div>
      )}
      {drafts && drafts.length > 0 && (
        <ul className="mt-6 divide-y divide-zinc-200 overflow-hidden rounded-lg border border-zinc-200 bg-white">
          {drafts.map((draft) => (
            <li key={draft.id}>
              <Link
                href={`/draft/?id=${draft.id}`}
                className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-zinc-50"
              >
                <span>
                  <span className="block font-medium text-[#032147]">{draft.name}</span>
                  <span className="block text-sm text-zinc-600">
                    {draft.parties.length ? draft.parties.join(" and ") : "Parties not named yet"}
                  </span>
                </span>
                <span className="shrink-0 text-sm text-zinc-500">
                  Updated {formatUpdated(draft.updatedAt)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
