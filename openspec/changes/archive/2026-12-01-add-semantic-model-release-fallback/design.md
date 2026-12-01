# Design

## Context

Hybrid preparation already stages the model under the user cache lock and publishes it as a complete directory within one ten-minute budget. The model and catalog index identities depend on the pinned revision, file sizes, and existing index inputs.

## Goals

Keep preparation usable when either download route fails, preserve ready caches, and make failed transfers diagnosable.

## Decisions

- Use a dedicated, non-Latest GitHub prerelease with one asset per file. This preserves streaming and lets preparation switch sources for an individual file. Verify the public assets before enabling the backup in the CLI.
- Keep Hugging Face first on a new preparation. After a source delivers a verified file, prefer it for the remaining files. Each file has one attempt per source, with a 30-second inactivity timeout and the existing shared deadline.
- Check size and SHA-256 during transfer. Treat the digest as a download acceptance check and keep the existing cache identity and static cache checks.

## Risks and Trade-offs

GitHub's download route varies by network. The original route and the existing offline result cover failure of the backup. A stalled or invalid transfer can restart the current file from zero while retaining earlier verified files.
