# Tasks

## 1. Implementation

- [x] 1.1 Separate framework templates from capability authoring and retain installed resource integrity.
- [x] 1.2 Regenerate the five packages and review the active vendor and ARSU records.
- [x] 1.3 Check browser builds once in CI and narrow the PR converter and website build scope.

## 2. Verification

- [x] 2.1 Verify both instruction modes, template drift, vendor checks and installed tarball.
- [x] 2.2 Simulate a browser-only edit and check that vendor outputs stay stable.

## Verification evidence

- `tests/procedures.test.ts` exercises all five handoffs in standalone and
  graph modes. `pnpm release:verify` checked both templates in the installed
  tarball. An isolated registry with one corrupted page and one missing
  page reported both integrity failures.
- In a temporary checkout, editing a shortcut label in `App.tsx` made
  `pnpm review-workspace:check` fail. Rebuilding only the generic page
  changed its HTML and the digest file alongside the source. Regenerating
  both vendors still passed their checks and the ARSU aggregate check.
- Local path selection checks covered a frontend-only diff and a mixed
  frontend and capability diff. Hosted workflow execution remains unverified.
