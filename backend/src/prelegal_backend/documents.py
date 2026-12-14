"""The legal documents Prelegal can draft, loaded from catalog.json and templates/.

The Mutual NDA (two catalog entries: standard terms and cover page) is one
document with its own data model in the frontend. Every other template is
"generic": its defined terms are extracted from the `<span class="..._link">`
markup, the party roles among them become the two signing parties, and the
rest become fields on a generated Key Terms page.
"""

import json
import re
from dataclasses import dataclass
from functools import cache
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
NDA_ID = "mutual-nda"
NDA_FILES = {"templates/Mutual-NDA.md", "templates/Mutual-NDA-coverpage.md"}
ROLES = ("Customer", "Provider", "Company", "Partner")

TERM_SPAN = re.compile(r'<span class="\w+_link"[^>]*>([^<]+)</span>')
HEADING_SPAN = re.compile(r'<span class="header_\d"[^>]*>([^<]+)</span>')
OTHER_TAG = re.compile(r"</?(?:span|label)\b[^>]*>")
TITLE = re.compile(r"^#\s+.*\n")
POSSESSIVE = re.compile(r"['’]s$")


@dataclass(frozen=True)
class Document:
    id: str
    name: str
    description: str
    roles: tuple[str, ...] = ()
    terms: tuple[str, ...] = ()
    markdown: str = ""


def term_id(term: str) -> str:
    """The anchor id of a term's row on the Key Terms page."""
    return "term-" + re.sub(r"[^a-z0-9]+", "-", term.lower()).strip("-")


def canonical_terms(raw: list[str]) -> dict[str, str]:
    """Maps each raw term to its canonical form, merging possessives and plurals."""
    stems = {POSSESSIVE.sub("", t) for t in raw}
    singular = {s: s[:-1] if s.endswith("s") and s[:-1] in stems else s for s in stems}
    return {t: singular[POSSESSIVE.sub("", t)] for t in raw}


def parse_template(id: str, name: str, description: str, text: str) -> Document:
    """Extracts roles, terms and renderable markdown from a generic template."""
    canonical = canonical_terms(TERM_SPAN.findall(text))
    ordered = list(dict.fromkeys(canonical.values()))
    roles = tuple(r for r in ROLES if r in ordered)
    terms = tuple(t for t in ordered if t not in ROLES)
    markdown = TERM_SPAN.sub(lambda m: f"[{m[1]}](#{term_id(canonical[m[1]])})", text)
    markdown = HEADING_SPAN.sub(r"**\1**", markdown)
    markdown = TITLE.sub("", OTHER_TAG.sub("", markdown), count=1).strip()
    return Document(id, name, description, roles, terms, markdown)


@cache
def load(root: Path = ROOT) -> dict[str, Document]:
    """All documents keyed by id, the Mutual NDA first."""
    catalog = json.loads((root / "catalog.json").read_text())["templates"]
    nda = next(t for t in catalog if t["filename"] == "templates/Mutual-NDA.md")
    documents = {NDA_ID: Document(NDA_ID, "Mutual Non-Disclosure Agreement", nda["description"])}
    for entry in catalog:
        if entry["filename"] in NDA_FILES:
            continue
        id = Path(entry["filename"]).stem.lower()
        text = (root / entry["filename"]).read_text()
        documents[id] = parse_template(id, entry["name"], entry["description"], text)
    return documents
