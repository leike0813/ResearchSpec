## Why

ARS v3.24.6 corrects citation identity checks and requires a review of references modified during revision. The pipeline currently sends the last revision straight to formatting.

## What Changes

- Pin the release, refresh affected extraction slices and publish an incremental ARSU audit.
- Preserve the initial audit and insert a citation recheck before pipeline formatting.
- Adapt voluntary DOI disclosure, reviewer evidence and format delivery instructions.

## Capabilities

### Modified Capabilities

- `arsu-converter`: ARS semantic admission and pipeline material contracts.

## Impact

New academic-pipeline runs plan an initial citation report and a separate checked manuscript. Existing frozen profiles retain their bindings. No new CLI, external client or upstream runtime.
