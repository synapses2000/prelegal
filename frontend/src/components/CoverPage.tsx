import type { ReactNode } from "react";
import {
  coverAnchor,
  fieldValue,
  formatDate,
  type CoverPageFieldId,
  type NdaData,
  type Party,
} from "@/lib/nda";

/** A filled-in value, or a highlighted bracketed placeholder if empty. */
function Value({ value, placeholder }: { value: string; placeholder: string }) {
  return value ? (
    <span className="whitespace-pre-line">{value}</span>
  ) : (
    <span className="placeholder">[{placeholder}]</span>
  );
}

/** A cover-page field: its anchor (linked from the Standard Terms) and value. */
function FieldValue({
  data,
  id,
  placeholder,
}: {
  data: NdaData;
  id: CoverPageFieldId;
  placeholder: string;
}) {
  return (
    <span id={coverAnchor(id)} className="scroll-mt-4">
      <Value value={fieldValue(data, id)} placeholder={placeholder} />
    </span>
  );
}

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="mt-5">
      <h3 className="font-semibold">{title}</h3>
      {hint && <p className="text-xs italic text-zinc-500">{hint}</p>}
      <div className="mt-1">{children}</div>
    </section>
  );
}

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

/** The NDA Cover Page, mirroring templates/Mutual-NDA-coverpage.md. */
export function CoverPage({ data }: { data: NdaData }) {
  return (
    <div>
      <h1 className="text-center text-2xl font-bold">
        Mutual Non-Disclosure Agreement
      </h1>
      <h2 className="mt-6 text-sm font-bold uppercase tracking-wide">
        Using this Mutual Non-Disclosure Agreement
      </h2>
      <p className="mt-2">
        This Mutual Non-Disclosure Agreement (the &ldquo;MNDA&rdquo;) consists
        of: (1) this Cover Page (&ldquo;<strong>Cover Page</strong>&rdquo;) and
        (2) the Common Paper Mutual NDA Standard Terms Version 1.0 (&ldquo;
        <strong>Standard Terms</strong>&rdquo;) identical to those posted at{" "}
        <a
          className="underline"
          href="https://commonpaper.com/standards/mutual-nda/1.0"
        >
          commonpaper.com/standards/mutual-nda/1.0
        </a>
        . Any modifications of the Standard Terms should be made on the Cover
        Page, which will control over conflicts with the Standard Terms.
      </p>

      <Section title="Purpose" hint="How Confidential Information may be used">
        <FieldValue data={data} id="purpose" placeholder="Purpose" />
      </Section>

      <Section title="Effective Date">
        <FieldValue data={data} id="effective-date" placeholder="Effective Date" />
      </Section>

      <Section title="MNDA Term" hint="The length of this MNDA">
        <FieldValue data={data} id="mnda-term" placeholder="MNDA Term" />
      </Section>

      <Section
        title="Term of Confidentiality"
        hint="How long Confidential Information is protected"
      >
        <FieldValue
          data={data}
          id="term-of-confidentiality"
          placeholder="Term of Confidentiality"
        />
      </Section>

      <Section title="Governing Law & Jurisdiction">
        <p>
          Governing Law:{" "}
          <FieldValue data={data} id="governing-law" placeholder="Fill in state" />
        </p>
        <p>
          Jurisdiction:{" "}
          <FieldValue
            data={data}
            id="jurisdiction"
            placeholder="Fill in city or county and state"
          />
        </p>
      </Section>

      <Section title="MNDA Modifications">
        {data.modifications.trim() ? (
          <span className="whitespace-pre-line">{data.modifications.trim()}</span>
        ) : (
          <span className="text-zinc-500">None.</span>
        )}
      </Section>

      <div className="signature-block">
        <p className="mt-6">
          By signing this Cover Page, each party agrees to enter into this MNDA
          as of the Effective Date.
        </p>

        <table className="mt-4 w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className="w-1/4 border border-zinc-300 p-2" />
              <th className="border border-zinc-300 p-2">PARTY 1</th>
              <th className="border border-zinc-300 p-2">PARTY 2</th>
            </tr>
          </thead>
          <tbody>
            {PARTY_ROWS.map(({ label, hint, render, tall }) => (
              <tr key={label} className={tall ? "h-14" : undefined}>
                <th
                  scope="row"
                  className="border border-zinc-300 p-2 text-left font-medium"
                >
                  {label}
                  {hint && (
                    <span className="block text-xs font-normal italic text-zinc-500">
                      {hint}
                    </span>
                  )}
                </th>
                {data.parties.map((party, i) => (
                  <td
                    key={i}
                    className="border border-zinc-300 p-2 text-center whitespace-pre-line"
                  >
                    {render(party)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
