# Testing

Tests must prove observable editor behavior, including failure paths. Source coverage is a useful signal, not proof that every VS Code interaction works.

## Commands

```sh
pnpm test              # Vitest, mocked vscode module
pnpm test:coverage     # Same run with V8 coverage (coverage/lcov.info, coverage/coverage-final.json)
pnpm test:integration  # Integration tests in a real VS Code window
pnpm check             # Complete local gate, without the integration tests
```

## Test layers

| Layer                  | Location                                         | What it proves                                                                              |
| ---------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| Pure logic             | `src/test/traceParser.test.ts`, `stepAnnotation` | Table parsing, header aliases, lens titles, truncation, Tab hints                           |
| Bundled skill          | `src/test/bundledSkill.test.ts`                  | The example table in `skills/deep-trace/SKILL.md` loads as a trace                          |
| Bundled skill copy     | `src/test/bundledSkillCheck.test.ts`             | `pnpm check:skill` accepts an identical copy and names every kind of mismatch               |
| State                  | `src/test/traceSessionStore.test.ts`             | Step movement, clamping, persistence and restore through workspace state                    |
| Services with `vscode` | `src/test/*Service.test.ts`, provider tests      | Breakpoints, definitions, CodeLens placement and keybinding context keys against a fake API |
| Extension wiring       | `src/test/extension.test.ts`                     | Registered commands and the messages, reveals and breakpoints they produce                  |
| Real VS Code window    | `src/test/integration/traceNavigation.test.ts`   | Rendered CodeLens placement, `prev` / `next` clicks, and `Tab` / `Shift+Tab` keybindings    |

`vscode` is not an installable module. `src/test/support/fakeVscode.ts` is an in-memory fake that records messages, opened editors, context keys, registered commands, tree reveals, breakpoints and clipboard input; test files load it with `vi.mock('vscode', async () => import('./support/fakeVscode.js'))`. Extend the fake only with API surface the code actually uses. `breakpointService.test.ts` keeps its own smaller fake for the debug API.

CI runs the suite on Linux, Windows and macOS. Codecov receives one Linux report to avoid duplicate uploads. The upload passes the organization `CODECOV_TOKEN` and sets `fail_ci_if_error`; a fork PR cannot read that secret.

## Integration tests

`pnpm test:integration` downloads the latest stable VS Code into `.vscode-test/` and runs the tests inside it with Mocha. The extension API cannot press a key or read what the editor draws, so `src/test/integration/support/workbenchPage.ts` does both through the Chrome DevTools Protocol. `.vscode-test.mjs` opens that port on a free local port for each run.

On macOS and Windows a VS Code window opens and takes focus, and the tests use the system clipboard; they restore its text at the end. On Linux without a display, run `xvfb-run -a pnpm test:integration`, as the Integration workflow does.

## Manual verification

Before a release, press `F5` to open an Extension Development Host, run **Load Trace from Clipboard** with the sample table in [README.md](README.md#supported-trace-format), and check that **Set / Clear Trace Breakpoints** leave manually added breakpoints untouched.

## Regression expectations

Use `test`, observable names, literal expected values, and Arrange/Act/Assert. Assert what a user would notice (messages, opened locations, breakpoints, context keys) rather than private fields. Await asynchronous work and dispose what the test creates.
