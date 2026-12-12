import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NdaCreator } from "@/components/NdaCreator";
import { prepareStandardTerms } from "@/lib/nda";

/**
 * The Common Paper template lives in the repo-level templates/ directory.
 * It is the same for every request, so it is read once at module scope and
 * baked into the prerendered page.
 */
const standardTerms = prepareStandardTerms(
  readFileSync(join(process.cwd(), "..", "templates", "Mutual-NDA.md"), "utf8"),
);

export default function Home() {
  return <NdaCreator standardTerms={standardTerms} />;
}
