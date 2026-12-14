import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Metadata } from "next";
import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { DocumentCreator } from "@/components/DocumentCreator";
import { prepareStandardTerms } from "@/lib/nda";

/**
 * The Mutual NDA Standard Terms live in the repo-level templates/ directory.
 * It is read once at build time and baked into the statically exported page.
 */
const standardTerms = prepareStandardTerms(
  readFileSync(join(process.cwd(), "..", "templates", "Mutual-NDA.md"), "utf8"),
);

export const metadata: Metadata = {
  title: "Draft an agreement",
  description: "Draft a Common Paper legal agreement with an AI assistant and download it as a PDF.",
};

export default function DraftPage() {
  return (
    <AppShell>
      {/* The creator reads ?id= from the URL, which is only known in the browser. */}
      <Suspense>
        <DocumentCreator ndaStandardTerms={standardTerms} />
      </Suspense>
    </AppShell>
  );
}
