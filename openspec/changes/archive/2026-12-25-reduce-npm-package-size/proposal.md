# Proposal

## Why

The 39.91 MB npm archive includes seven optional bridge executables and duplicates resources across plugin, conversion and review trees. Every installation pays that cost.

## What Changes

- Distribute the extension payload once, keep attribution and reuse shared review templates. Keep conversion evidence in the checkout.
- **BREAKING** First explicit Zotero setup on a supported platform requires network access without a reusable installation. Request only the host binary. Explicit update may acquire it when adding Zotero.
- Test the installed tarball with controlled network responses.

## Capabilities

### New Capabilities

### Modified Capabilities

- `mvp-release-readiness` covers the smaller offline distribution and release checks.
- `literature-system-adapters` covers acquisition, reuse and failure behavior.

## Impact

Changes npm file selection, resource resolution, CLI setup, release verification and user guidance. Existing project ownership protections and offline plugin use remain in force.
