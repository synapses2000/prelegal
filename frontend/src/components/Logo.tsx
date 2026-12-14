/** The Prelegal wordmark. */
export function Logo({ inverted = false }: { inverted?: boolean }) {
  return (
    <span className="flex items-center gap-2 text-lg font-semibold tracking-tight">
      <span aria-hidden className="grid size-7 place-items-center rounded-md bg-[#ecad0a] text-sm font-bold text-[#032147]">
        P
      </span>
      <span className={inverted ? "text-white" : "text-[#032147]"}>Prelegal</span>
    </span>
  );
}
