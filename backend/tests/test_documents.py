import re

import pytest

from prelegal_backend import documents
from prelegal_backend.main import ROOT

DOCS = documents.load(ROOT)
GENERIC = [d for d in DOCS.values() if d.id != documents.NDA_ID]


def test_catalog_becomes_eleven_documents_with_the_nda_merged():
    assert len(DOCS) == 11
    assert next(iter(DOCS)) == documents.NDA_ID
    assert "pilot-agreement" in DOCS


@pytest.mark.parametrize("doc", GENERIC, ids=lambda d: d.id)
def test_each_template_has_two_roles_and_some_terms(doc):
    assert len(doc.roles) == 2
    assert doc.terms
    assert not set(doc.roles) & set(doc.terms)


@pytest.mark.parametrize("doc", GENERIC, ids=lambda d: d.id)
def test_markdown_has_no_html_and_links_only_to_known_terms(doc):
    assert not re.search(r"<(span|label)\b", doc.markdown)
    assert not doc.markdown.startswith("#")
    anchors = set(re.findall(r"\]\(#(term-[a-z0-9-]+)\)", doc.markdown))
    known = {documents.term_id(t) for t in doc.roles + doc.terms}
    assert anchors and anchors <= known


def test_possessives_and_plurals_merge_into_one_term():
    assert documents.canonical_terms(
        ["Customer", "Customer's", "Customer’s", "Subscription Period", "Subscription Periods", "Fees"]
    ) == {
        "Customer": "Customer",
        "Customer's": "Customer",
        "Customer’s": "Customer",
        "Subscription Period": "Subscription Period",
        "Subscription Periods": "Subscription Period",
        "Fees": "Fees",
    }


def test_parse_template_turns_terms_into_links_and_headings_into_bold():
    text = (
        "# Title\n\n1. <span class=\"header_2\" id=\"1\">Access</span>\n"
        "<span class=\"orderform_link\" id=\"1.1\">Customer's</span> uses it during the "
        "<span class=\"keyterms_link\">Pilot Period</span>."
    )
    doc = documents.parse_template("x", "X", "", text)
    assert doc.roles == ("Customer",)
    assert doc.terms == ("Pilot Period",)
    assert doc.markdown == (
        "1. **Access**\n[Customer's](#term-customer) uses it during the "
        "[Pilot Period](#term-pilot-period)."
    )


def test_document_endpoint(client):
    body = client.get("/api/documents/pilot-agreement").json()
    assert body["name"] == "Pilot Agreement"
    assert body["roles"] == ["Customer", "Provider"]
    assert "Pilot Period" in body["terms"]
    assert "](#term-pilot-period)" in body["markdown"]


def test_unknown_document_is_404(client):
    assert client.get("/api/documents/employment-contract").status_code == 404
