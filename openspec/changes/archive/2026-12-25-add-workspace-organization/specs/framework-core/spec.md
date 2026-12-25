## MODIFIED Requirements

### Requirement: Current Workspace Contract

ResearchSpec SHALL operate only on schema `"2"` workspaces with config, installation manifest, the four stable specifications of the built-in academic-research collection, projected profiles, changes, run instances with frozen graphs, nodes and handoffs in the existing managed layout. Collection identity SHALL NOT introduce another workspace version or require a selector.

#### Scenario: Fresh workspace is initialized

- **WHEN** a user initializes an empty project
- **THEN** ResearchSpec creates only config, manifest, stable spec skeletons, projected graph profiles,
  changes and empty runs root
- **AND** it does not create runs, registries, ledgers, receipts, playbooks or draft-patches until a
  run is explicitly confirmed

#### Scenario: Old or unknown workspace is encountered

- **WHEN** ordinary discovery finds an earlier schema or another unsupported marker
- **THEN** ResearchSpec reports an unsupported workspace without compatibility parsing or writes

#### Scenario: User updates the installation
- **WHEN** existing research specs contain project data
- **THEN** template discovery and projection updates leave that data unchanged and never treat specs as generated installation assets

#### Scenario: Explicit conversion of historical records
- **WHEN** the user explicitly requests workspace migration
- **THEN** only the dedicated converter SHALL inspect supported historical contracts and prepare a current workspace
- **AND** ordinary runtime operations SHALL never use historical records as active authority
