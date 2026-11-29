# Exceptions to built-in-only testing: Playwright Test, ajv and yaml

Tests use Node.js built-ins only, but Hexlet requires a browser e2e test against the real server and API tests that prove the live server matches the contract. So `e2e/` uses Playwright Test (`@playwright/test`, Chromium), and backend contract tests use `ajv` + `ajv-formats` to validate responses against `openapi.yaml`. Node.js has no YAML parser, so the contract tests also use `yaml` to read `openapi.yaml`, as a parser only. Nothing else may use these libraries.

## Considered Options

- **The `playwright` library under `node:test`**: keeps one test runner, but loses the auto-retrying assertions, so every wait is written by hand and the tests become flaky.
- **Hand-written expected bodies in API tests**: built-ins only, but the expectations can drift from `openapi.yaml` without failing, so they don't prove the server matches the contract.
- **A fake clock in `server.ts` for e2e**: rejected as a test hook in production code. E2E runs on the real clock and picks dates relative to today; rules that depend on time are tested with an injected clock in use cases and API tests.

## Consequences

`mise run check` downloads Chromium once per Playwright version and takes longer on push. CI caches the browsers and gets a 15-minute timeout.
