# Spec Delta

## ADDED Requirements

### Requirement: Preserve manuscript layout
The workspace SHALL retain the reading order and placement of inline and display math, local figures and table cells while preserving their annotation identities.

#### Scenario: Mixed content
- **WHEN** a sentence or table cell contains inline math
- **THEN** the expression stays inline and can receive a whole-object comment without splitting the visual paragraph or row

#### Scenario: Display math and examples
- **WHEN** display math occurs alongside code containing dollar delimiters
- **THEN** the equation is typeset separately, code stays literal and unrenderable math retains readable source

#### Scenario: Captured image
- **WHEN** a reference resolves unambiguously to a captured asset through a relative or encoded local path
- **THEN** the image can be enlarged and annotated with its frozen asset identity

### Requirement: Contextual editing
The reviewer SHALL be able to cancel a new note without leaving an empty submission entry and undo edits to review decisions and comments.

#### Scenario: Abandoned note
- **WHEN** the reviewer cancels the editor opened for a selection
- **THEN** no blank comment blocks submission and focus returns to the manuscript

#### Scenario: Accidental removal
- **WHEN** the reviewer deletes a note and undoes that action
- **THEN** its body and original anchor are restored

### Requirement: Reading continuity
Reviewers SHALL be able to hide side panes, navigate review items in sequence and return to their prior reading position.

#### Scenario: Follow a note
- **WHEN** a reviewer jumps to a distant note, inspects it and invokes return
- **THEN** the previously visible passage is in view again

### Requirement: Offer review before manuscript handoff
The coordinator SHALL offer annotation or dialogue at the first substantive revision judgment and before handing over a new or revised draft for review, even without an explicit request for a browser. Reuse an applicable review preference. Minor wording corrections may stay in dialogue.

#### Scenario: Draft without suggestions
- **WHEN** a draft is ready and the user has not selected a review method
- **THEN** the coordinator offers browser annotation and dialogue before closing the task, even with no Agent items, and waits before preparing a browser review

### Requirement: Review project manuscript formats
The workspace SHALL accept frozen Markdown, plain text, QMD, HTML, LaTeX files or projects, DOCX and PDF. Conversion limitations SHALL be visible to the reviewer.

#### Scenario: Rendered manuscript
- **WHEN** a document requires local conversion
- **THEN** the prepared review exposes selectable content or a readable fallback and reports missing conversion prerequisites without running manuscript code

### Requirement: Bilingual reviews preserve alignment
The workspace SHALL show explicitly paired passages in source and translation order. Both sides SHALL accept annotations and the exported snapshot SHALL retain language and alignment for each anchor.

#### Scenario: Paired passages
- **WHEN** a reviewer comments on both languages of a passage
- **THEN** each comment retains its distinct block and both map back to the same frozen pair

#### Scenario: Missing alignment
- **WHEN** a bilingual pairing omits, repeats or misattributes a block
- **THEN** preparation or import rejects the pairing rather than inferring a translation
