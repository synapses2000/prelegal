import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Metadata } from "next";
import { NdaCreator } from "@/components/NdaCreator";
import { prepareStandardTerms } from "@/lib/nda";

/**
 * The Common Paper template lives in the repo-level templates/ directory.
 * It is read once at build time and baked into the statically exported page.
 */
const standardTerms = prepareStandardTerms(
  readFileSync(join(process.cwd(), "..", "templates", "Mutual-NDA.md"), "utf8"),
);

export const metadata: Metadata = {
  title: "Mutual NDA Creator",
  description: "Create a Common Paper Mutual Non-Disclosure Agreement and download it as a PDF.",
};

export default function NdaPage() {
  return <NdaCreator standardTerms={standardTerms} />;
}
