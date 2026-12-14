import type { Draft } from "@/lib/chat";
import { termId, type DocumentInfo } from "@/lib/documents";
import { SignatureTable } from "./SignatureTable";
import { StandardTerms } from "./StandardTerms";

/** Each term's and role's value (a role's value is its company), keyed by anchor id. */
function valuesByAnchor(draft: Draft): Map<string, string> {
  return new Map([
    ...draft.fields.map((f) => [termId(f.term), f.value] as const),
    ...draft.parties.map((p) => [termId(p.role), p.company] as const),
  ]);
}

/**
 * A document without a cover-page template: a generated Key Terms page
 * (each defined term and its value), the signature block, then the standard
 * terms with every defined term linked to its row.
 */
export function GenericDocument({ doc, draft }: { doc: DocumentInfo; draft: Draft }) {
  const values = valuesByAnchor(draft);
  const parties = doc.roles.map(
    (role) =>
      draft.parties.find((p) => p.role === role) ??
      { role, name: "", title: "", company: "", noticeAddress: "", date: "" },
  );

  return (
    <>
      <h1 className="text-center text-2xl font-bold">{doc.name}</h1>
      <h2 className="mt-6 text-sm font-bold uppercase tracking-wide">Key Terms</h2>
      <p className="mt-2">
        This {doc.name} consists of these Key Terms and the Common Paper {doc.name} Standard
        Terms below. Capitalized terms in the Standard Terms have the values set out here.
      </p>
      <table className="mt-4 w-full border-collapse text-sm">
        <tbody>
          {[...doc.roles, ...doc.terms].map((term) => {
            const value = values.get(termId(term));
            return (
              <tr key={term} id={termId(term)} className="scroll-mt-4">
                <th scope="row" className="w-1/3 border border-zinc-300 p-2 text-left font-medium">
                  {term}
                </th>
                <td className="border border-zinc-300 p-2 whitespace-pre-line">
                  {value || <span className="placeholder">[{term}]</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="signature-block">
        <p className="mt-6">
          By signing below, each party agrees to enter into this {doc.name}.
        </p>
        <SignatureTable headings={doc.roles.map((r) => r.toUpperCase())} parties={parties} />
      </div>

      <div className="page-break mt-12 border-t border-zinc-200 pt-10">
        <StandardTerms
          markdown={doc.markdown}
          valueOf={(href) => (href.startsWith("#term-") ? (values.get(href.slice(1)) ?? "") : undefined)}
        />
      </div>
    </>
  );
}
