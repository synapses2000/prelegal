import { formatDate, type Party } from "@/lib/nda";

/** Rows of the signature table; Signature is left blank to sign by hand. */
type PartyRow = {
  label: string;
  hint?: string;
  render: (p: Party) => string;
  /** Extra height, leaving room to sign. */
  tall?: boolean;
};

const PARTY_ROWS: PartyRow[] = [
  { label: "Signature", render: () => "", tall: true },
  { label: "Print Name", render: (p) => p.name },
  { label: "Title", render: (p) => p.title },
  { label: "Company", render: (p) => p.company },
  { label: "Notice Address", hint: "Use either email or postal address", render: (p) => p.noticeAddress },
  { label: "Date", render: (p) => formatDate(p.date) },
];

/** The signature table: one column per party, Signature left blank to sign by hand. */
export function SignatureTable({ headings, parties }: { headings: string[]; parties: Party[] }) {
  return (
    <table className="mt-4 w-full border-collapse text-sm">
      <thead>
        <tr>
          <th className="w-1/4 border border-zinc-300 p-2" />
          {headings.map((heading) => (
            <th key={heading} className="border border-zinc-300 p-2">
              {heading}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {PARTY_ROWS.map(({ label, hint, render, tall }) => (
          <tr key={label} className={tall ? "h-14" : undefined}>
            <th scope="row" className="border border-zinc-300 p-2 text-left font-medium">
              {label}
              {hint && (
                <span className="block text-xs font-normal italic text-zinc-500">{hint}</span>
              )}
            </th>
            {parties.map((party, i) => (
              <td key={i} className="border border-zinc-300 p-2 text-center whitespace-pre-line">
                {render(party)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
