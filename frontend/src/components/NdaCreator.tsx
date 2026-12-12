"use client";

import { useState, useSyncExternalStore } from "react";
import {
  defaultNdaData,
  todayIso,
  withEffectiveDate,
  type NdaData,
} from "@/lib/nda";
import { CoverPage } from "./CoverPage";
import { NdaForm } from "./NdaForm";
import { StandardTerms } from "./StandardTerms";

/** The date only changes at midnight, which a prototype need not track. */
const subscribeToNothing = () => () => {};

/**
 * The NDA creator: the form on the left and a live preview of the finished
 * document on the right. "Download PDF" opens the browser's print dialog;
 * print styles in globals.css hide everything except the document.
 */
export function NdaCreator({ standardTerms }: { standardTerms: string }) {
  const [input, setInput] = useState<NdaData>(defaultNdaData);
  // A blank effective date means today. The page is prerendered at build
  // time, so "today" is read only in the browser: the server snapshot is "".
  const today = useSyncExternalStore(subscribeToNothing, todayIso, () => "");
  const data = withEffectiveDate(input, today);

  return (
    <div className="flex min-h-screen flex-col bg-zinc-100">
      <header className="no-print flex items-center justify-between border-b border-zinc-200 bg-white px-6 py-4">
        <div>
          <p className="text-lg font-semibold text-zinc-900">Mutual NDA Creator</p>
          <p className="text-sm text-zinc-500">
            Fill in the details and the agreement updates as you type.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setInput(defaultNdaData())}
            className="rounded-md border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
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
        <aside className="no-print lg:sticky lg:top-6 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto">
          {/* The form gets `data`, so the date field shows today; any edit
              then stores a concrete date in place of the blank default. */}
          <NdaForm data={data} onChange={setInput} />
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
