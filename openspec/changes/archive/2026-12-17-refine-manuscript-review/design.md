# Design

## Context

The shared offline template reads a frozen block list. Both Markdown and Pandoc currently discard math placement and table boundaries. Block IDs also anchor the paired comparison, so joining adjacent text by guessing would move annotations.

## Goals / Non-Goals

Keep the manuscript in view while inspecting evidence and writing notes. Preserve the existing result and consent boundaries. PDF editing, compilation in the browser, live collaboration and rewriting the revision-master workbench are outside this change.

## Decisions

- Evaluate the layout using a self-contained prototype beside the shipped page. Keep sample feedback in memory and label its export as a sample. This avoids changing actual review results while the interaction is under consideration.
- In production, capture optional layout groups in the frozen document alongside existing block identities. Validate references on preparation and import. Render older snapshots in original block order if layout is absent. Preserve the source text for quotes and keep comparison sides separate.
- Prepare math with KaTeX under bounded, untrusted settings. Retain safe static math and original TeX. Restrict imported math to validated inert nodes. Resolve image references inside the approved asset set with explicit ambiguity and missing-resource fallbacks.
- Keep an editor buffer separate from saved notes. Index anchors by block for local updates and keep navigation history independent of undo. Panes become drawers on narrow screens.

## Risks / Trade-offs

- Typesetting differs by browser and installed math fonts. Check real expressions at several sizes and retain a source view.
- New optional fields require updated strict validators. Release the reader and matched capability assets before generating new documents. Verify old snapshots, existing drafts, comparison pairing and revision-master's shared block reader.

## Review delivery and alignment

The coordinator offers browser review before handing off a draft or proposed substantive edits and waits for the user's choice. Ask for network scope on every launch, including a restart. Local mode uses loopback. LAN mode binds one assigned private IPv4 address, uses a fresh unguessable page path and independent submission secret, and rejects unrelated origins. HTTP lacks encryption. Share the complete URL only within a trusted network. Browser storage depends on the selected origin.

The v2 reader accepts Markdown, plain text, Quarto, HTML, single-file or project LaTeX, DOCX and PDF. Convert frozen inputs locally, report unavailable tools and never infer reliable source offsets from conversion. For bilingual review retain two frozen manuscripts, language tags and explicit ordered groups of block IDs on each side. Each comment refers to one side through its existing block ID. The embedded workspace preserves the language and group. Keep editorial comparisons distinct. No translation service runs in the browser.
