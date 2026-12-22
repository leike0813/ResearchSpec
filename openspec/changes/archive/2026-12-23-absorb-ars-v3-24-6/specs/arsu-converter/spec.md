## ADDED Requirements

### Requirement: Revision citation recheck
The academic pipeline SHALL retain the first audit and require a checked manuscript with references and a separate report before formatting after revision.

#### Scenario: An earlier round changed citations
- **WHEN** revision completes and any round changed a citation or reference, or the history is incomplete
- **THEN** the recheck verifies the latest revision and retains the initial audit
- **AND** formatting consumes only the checked manuscript after one coordinator confirmation if acceptance is uncertain or the text or references differ from the accepted version

#### Scenario: No citation changed
- **WHEN** the complete revision history establishes no citation or reference changes
- **THEN** the node records the basis for omitting repeated verification and passes through the unchanged manuscript

### Requirement: Voluntary retraction lookup
The reviewer SHALL disclose only user-supplied DOIs after preview and confirmation.

#### Scenario: List changes
- **WHEN** a user changes the list after preview
- **THEN** the reviewer shows the new DOI list and unreadable lines and obtains fresh confirmation before lookup
- **AND** notes and manuscript text remain local and results remain advisory
