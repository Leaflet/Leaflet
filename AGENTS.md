# Leaflet

Leaflet aims to stay simple, lightweight and fast. Prefer the smallest change that solves the problem, keep new API
minimal, and consider whether a feature belongs in a plugin rather than core. Check that existing code doesn't already
cover it, and keep the added code proportional.

**Before opening a PR:** we only merge small fixes for regressions, problems someone else has already reported, or things
ordinary users clearly run into. PRs for edge cases found by auditing the code are closed, even if the bug is real and the
fix is correct, so don't open them. State how the problem came up in a real app and never make up a scenario; if there
isn't one, tell the person you're working for that the PR will likely be closed. New contributors can only have one
PR open at a time. See "Considerations for Accepting Patches" in `CONTRIBUTING.md`.

Plain ES modules with JSDoc types; there is no compile step for `src`. The API reference is generated from the JSDoc
comments, so treat comments on public options, methods and events as user-facing docs. Target Baseline 2022 browsers
(Safari 15.4+), which lint enforces. Indent with tabs.

## Commands

- `npm test -- spec/suites/path/to/FooSpec.js`: run one spec file (specs run in real browsers through Vitest).
  `npm test` runs them all in headless Chromium; set `TEST_BROWSER=firefox` or `webkit` for other browsers.
- `npm run lint`: ESLint (`npm run lintfix` fixes what it can).
- `npm run typecheck`: tsc over the JSDoc types. `npm run test:types` checks the type tests in `spec/types`.
- `npm run lint:docs`: flags public API without a JSDoc description and other reference problems.
- `npm run build`: bundle into `dist/` and emit the type declarations.
- `npm run debug`: serve the repo for manual testing with the pages in `debug/`.

Run lint, typecheck and the relevant specs before calling a change done; also run `lint:docs` when the public API
changes.

**Website and releases:** the steps and scripts (like `npm run pin-release`) are only in `CONTRIBUTING.md`, in
"Improving Documentation" and "Releasing". Read those sections before any work on `docs/`, the changelog or a release.
