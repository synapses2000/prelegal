"use client";

import { useId, useState, type ReactNode } from "react";
import {
  DEFAULT_YEARS,
  MAX_YEARS,
  type Duration,
  type NdaData,
  type Party,
} from "@/lib/nda";

const inputClass =
  "mt-1 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500";

const hintClass = "block text-xs font-normal text-zinc-500";

function Fieldset({
  legend,
  hint,
  children,
}: {
  legend: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="space-y-4 rounded-lg border border-zinc-200 bg-white p-4">
      <legend className="px-1 text-sm font-semibold text-zinc-900">{legend}</legend>
      {hint && <p className={hintClass}>{hint}</p>}
      {children}
    </fieldset>
  );
}

/** A labelled text input, textarea or date input. */
function TextField({
  label,
  hint,
  value,
  onChange,
  type = "text",
  rows,
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "date";
  /** Render a textarea with this many rows. */
  rows?: number;
}) {
  return (
    <label className="block text-sm font-medium text-zinc-800">
      {label}
      {hint && <span className={hintClass}>{hint}</span>}
      {rows ? (
        <textarea
          rows={rows}
          className={inputClass}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          type={type}
          className={inputClass}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </label>
  );
}

/** Parses a whole number of years in range, or returns null. */
function parseYears(text: string): number | null {
  if (!/^\d+$/.test(text)) return null;
  const years = Number(text);
  return years >= 1 && years <= MAX_YEARS ? years : null;
}

/**
 * A term: a fixed number of years, or the open-ended alternative. The years
 * box keeps whatever the user is typing (even blank) and commits it once it
 * is a valid number; on blur it shows the last committed value again.
 */
function DurationInput({
  legend,
  hint,
  value,
  openLabel,
  onChange,
}: {
  legend: string;
  hint: string;
  value: Duration;
  openLabel: string;
  onChange: (value: Duration) => void;
}) {
  const name = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const years = value.kind === "years" ? value.years : DEFAULT_YEARS;

  return (
    <fieldset className="text-sm text-zinc-800">
      <legend className="font-medium">{legend}</legend>
      <span className={hintClass}>{hint}</span>
      <div className="mt-2 flex items-center gap-2">
        <input
          type="radio"
          id={`${name}-years`}
          name={name}
          checked={value.kind === "years"}
          onChange={() => onChange({ kind: "years", years })}
        />
        <input
          type="number"
          min={1}
          max={MAX_YEARS}
          aria-label={`${legend}: number of years`}
          className="w-20 rounded-md border border-zinc-300 px-2 py-1 disabled:bg-zinc-100 disabled:text-zinc-400"
          value={draft ?? String(years)}
          disabled={value.kind !== "years"}
          onChange={(e) => {
            setDraft(e.target.value);
            const parsed = parseYears(e.target.value);
            if (parsed !== null) onChange({ kind: "years", years: parsed });
          }}
          onBlur={() => setDraft(null)}
        />
        <label htmlFor={`${name}-years`}>year(s) from Effective Date</label>
      </div>
      <label className="mt-2 flex items-center gap-2">
        <input
          type="radio"
          name={name}
          checked={value.kind === "open"}
          onChange={() => onChange({ kind: "open" })}
        />
        {openLabel}
      </label>
    </fieldset>
  );
}

const PARTY_FIELDS: {
  key: keyof Party;
  label: string;
  hint?: string;
  type?: "date";
  rows?: number;
}[] = [
  { key: "name", label: "Print name" },
  { key: "title", label: "Title" },
  { key: "company", label: "Company" },
  { key: "noticeAddress", label: "Notice address", hint: "Email or postal address", rows: 2 },
  { key: "date", label: "Date", type: "date" },
];

/** Form collecting every value that goes on the NDA cover page. */
export function NdaForm({
  data,
  onChange,
}: {
  data: NdaData;
  onChange: (data: NdaData) => void;
}) {
  const set = <K extends keyof NdaData>(key: K, value: NdaData[K]) =>
    onChange({ ...data, [key]: value });
  const setParty = (index: number, key: keyof Party, value: string) =>
    set(
      "parties",
      data.parties.map((p, i) => (i === index ? { ...p, [key]: value } : p)) as [
        Party,
        Party,
      ],
    );

  return (
    <form className="space-y-5" onSubmit={(e) => e.preventDefault()}>
      <Fieldset legend="Agreement">
        <TextField
          label="Purpose"
          hint="How Confidential Information may be used"
          rows={3}
          value={data.purpose}
          onChange={(v) => set("purpose", v)}
        />
        <TextField
          label="Effective date"
          type="date"
          value={data.effectiveDate}
          onChange={(v) => set("effectiveDate", v)}
        />
        <DurationInput
          legend="MNDA term"
          hint="The length of this MNDA"
          value={data.mndaTerm}
          openLabel="Continues until terminated"
          onChange={(v) => set("mndaTerm", v)}
        />
        <DurationInput
          legend="Term of confidentiality"
          hint="How long Confidential Information is protected"
          value={data.confidentialityTerm}
          openLabel="In perpetuity"
          onChange={(v) => set("confidentialityTerm", v)}
        />
      </Fieldset>

      <Fieldset legend="Governing law & jurisdiction">
        <TextField
          label="Governing law"
          hint="State, e.g. Delaware"
          value={data.governingLaw}
          onChange={(v) => set("governingLaw", v)}
        />
        <TextField
          label="Jurisdiction"
          hint="City or county and state, e.g. New Castle, DE"
          value={data.jurisdiction}
          onChange={(v) => set("jurisdiction", v)}
        />
      </Fieldset>

      <Fieldset legend="Modifications">
        <TextField
          label="MNDA modifications"
          hint="Optional changes to the Standard Terms"
          rows={3}
          value={data.modifications}
          onChange={(v) => set("modifications", v)}
        />
      </Fieldset>

      {data.parties.map((party, index) => (
        <Fieldset key={index} legend={`Party ${index + 1}`}>
          {PARTY_FIELDS.map(({ key, ...field }) => (
            <TextField
              key={key}
              {...field}
              value={party[key]}
              onChange={(v) => setParty(index, key, v)}
            />
          ))}
        </Fieldset>
      ))}
    </form>
  );
}
