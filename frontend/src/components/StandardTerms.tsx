import { createContext, use, type ReactNode } from "react";
import Markdown, { type Components } from "react-markdown";

/**
 * Looks up a link's target: the filled-in value ("" if not filled in yet)
 * when it points at a defined term on the cover page, else undefined.
 */
export type ValueOf = (href: string) => string | undefined;

const ValueOfContext = createContext<ValueOf>(() => undefined);

/**
 * A link in the Standard Terms. A reference to a defined term renders as a
 * link to its value on the cover page, with the value on hover; any other
 * link opens in a new tab.
 */
function TermsLink({ href = "", children }: { href?: string; children?: ReactNode }) {
  const value = use(ValueOfContext)(href);
  if (value !== undefined) {
    return (
      <a href={href} className="defined-term" title={value || "Not filled in yet"}>
        {children}
      </a>
    );
  }
  return (
    <a href={href} className="underline" target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}

const components: Components = { a: TermsLink };

/** Renders a document's standard terms, whose defined terms link to the cover page. */
export function StandardTerms({ markdown, valueOf }: { markdown: string; valueOf: ValueOf }) {
  return (
    <div className="standard-terms">
      <h2 className="text-center text-xl font-bold">Standard Terms</h2>
      <ValueOfContext value={valueOf}>
        <Markdown components={components}>{markdown}</Markdown>
      </ValueOfContext>
    </div>
  );
}
