import { createContext, use, type ReactNode } from "react";
import Markdown, { type Components } from "react-markdown";
import { fieldValue, parseFieldLink, type NdaData } from "@/lib/nda";

/** The current NDA values, for the link renderer below. */
const NdaDataContext = createContext<NdaData | null>(null);

/**
 * A link in the Standard Terms. A reference to a cover-page field renders as
 * a defined term linked to the cover page, with the filled-in value on hover;
 * any other link opens in a new tab.
 */
function TermsLink({ href = "", children }: { href?: string; children?: ReactNode }) {
  const data = use(NdaDataContext);
  const field = parseFieldLink(href);
  if (field && data) {
    return (
      <a
        href={href}
        className="defined-term"
        title={fieldValue(data, field) || "Not filled in yet"}
      >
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

/**
 * Renders the Common Paper Standard Terms. `markdown` must already have been
 * passed through `prepareStandardTerms`, so references to cover-page fields
 * are `#cover-<field>` links.
 */
export function StandardTerms({
  markdown,
  data,
}: {
  markdown: string;
  data: NdaData;
}) {
  return (
    <div className="standard-terms">
      <h2 className="text-center text-xl font-bold">Standard Terms</h2>
      <NdaDataContext value={data}>
        <Markdown components={components}>{markdown}</Markdown>
      </NdaDataContext>
    </div>
  );
}
