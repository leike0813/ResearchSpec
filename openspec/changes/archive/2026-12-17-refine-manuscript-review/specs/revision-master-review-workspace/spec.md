# Spec Delta

## MODIFIED Requirements

### Requirement: Direct local HTML delivery and complete source access

The Agent SHALL serve the frozen review in the selected network scope with acknowledged exports. Offline HTML SHALL open directly and support explicit download. Show excerpts and all locations for the selected item, with directory access to complete frozen review and manuscript sources. Apply safe capture, rendering, host permission and fallback rules for Markdown, QMD, single-file LaTeX and LaTeX projects.

#### Scenario: The user opens the handoff

- **WHEN** the user directly opens the prepared HTML file
- **THEN** the intended stage and frozen candidate are available without importing another file
- **AND** the Agent retains the corresponding trusted snapshot independently

#### Scenario: A location is unknown or a rendering tool is unavailable

- **WHEN** an item cannot be located reliably or its source cannot be rendered through an available tool
- **THEN** the source remains readable, its limitation is visible, and no invented location is presented
