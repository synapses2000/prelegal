/** A generic document from `GET /api/documents/{id}` (see backend documents.py). */
export type DocumentInfo = {
  id: string;
  name: string;
  description: string;
  roles: string[];
  terms: string[];
  /** Standard terms, with each defined term linked to `#` + `termId(term)`. */
  markdown: string;
};

/** The anchor id of a term on the Key Terms page; matches `term_id` in the backend. */
export const termId = (term: string) =>
  "term-" + term.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export async function fetchDocument(id: string): Promise<DocumentInfo> {
  const response = await fetch(`/api/documents/${id}`);
  if (!response.ok) throw new Error(`Document request failed: ${response.status}`);
  return response.json();
}
