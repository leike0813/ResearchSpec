# Review Workspace Discussion Specification

## Purpose

Enable an author to discuss a frozen passage with the current coordinator while reading, and turn selected conclusions into editable annotations.

## Requirements

### Requirement: Discuss a frozen passage in place
The local generic reader SHALL offer discussion from a selection, a paragraph and a located review card. The reader SHALL preserve the quote, context, side and target of each question across navigation and follow-up. It SHALL keep the default annotation view, filters, reading position and drafts usable during discussion, including in the narrow drawer and with keyboard navigation.

#### Scenario: Reader navigates while waiting
- **WHEN** a question is queued, collected and answered while the author reads elsewhere
- **THEN** the reader distinguishes these states and signals the reply without stealing focus or scrolling the manuscript
- **AND** the original quote can be located and reused for follow-up

#### Scenario: Connection is interrupted
- **WHEN** communication fails
- **THEN** unsent input stays available, the page attempts reconnection and annotation remains available
- **AND** expired or replaced discussions offer recovery guidance without attaching old feedback to a new snapshot

### Requirement: Explicit conversion preserves author intent
Only an explicitly saved comment SHALL enter the annotation draft from discussion. Conversation content SHALL stay out of review submissions, manuscript changes and formal confirmations.

#### Scenario: Convert an earlier answer
- **WHEN** the author edits and saves a reply as a comment after moving to a different passage
- **THEN** a user comment appears at the original target and can be undone
- **AND** cancelling conversion creates no comment

### Requirement: Coordinator handles one question at a time
The host coordinator SHALL prioritize native background completion, retain a blocking wait when wake-up is unavailable, and answer in the same session. The service SHALL validate anchors against the current publication, reject conflicting questions and replies, and remain silent while idle. Ending discussion or losing all page contact for fifteen minutes SHALL release its waiter without ending the review grant or submitting a result.

#### Scenario: Author reads for a long time
- **WHEN** the page stays connected with no questions for over fifteen minutes
- **THEN** the next question reaches the waiter without periodic model prompts

#### Scenario: Review stays open
- **WHEN** discussion ends or a new snapshot is published
- **THEN** no late reply can affect a new discussion and normal result receipts remain available
