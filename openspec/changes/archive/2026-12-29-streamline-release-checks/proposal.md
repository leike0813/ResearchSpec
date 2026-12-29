# Proposal

## Why

Six CI cells repeated platform-independent work and rebuilt the same converter code 43 times on one successful run. Shared browser timing and a blocking same-release Zotero warning also delayed unrelated changes.

## What Changes

- Keep the required host checks, separate browser acceptance and centralize static, converter and package checks.
- Use focused platform tests on pull requests and certify the complete runtime matrix on pushes. Reuse the exact main package in the manual release process.
- Preserve user edits on a retained Zotero release and keep conflicting upgrades blocked.
- Verify browser saves against the requested reading point.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `mvp-release-readiness` defines which checks run per platform and which evidence can be shared.
- `literature-system-adapters` defines degraded refresh and blocking release changes.

## Impact

GitHub Actions, maintainer commands and documentation, test selection, package verification and adapter diagnostics. Existing required check names, CLI options, dependency locks and publication authorization remain intact.
