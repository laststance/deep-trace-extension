[![Test](https://github.com/laststance/deep-trace-extension/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/laststance/deep-trace-extension/actions/workflows/test.yml)
[![Integration](https://github.com/laststance/deep-trace-extension/actions/workflows/integration.yml/badge.svg?branch=main)](https://github.com/laststance/deep-trace-extension/actions/workflows/integration.yml)
[![Build](https://github.com/laststance/deep-trace-extension/actions/workflows/build.yml/badge.svg?branch=main)](https://github.com/laststance/deep-trace-extension/actions/workflows/build.yml)
[![TypeCheck](https://github.com/laststance/deep-trace-extension/actions/workflows/typecheck.yml/badge.svg?branch=main)](https://github.com/laststance/deep-trace-extension/actions/workflows/typecheck.yml)
[![Lint](https://github.com/laststance/deep-trace-extension/actions/workflows/lint.yml/badge.svg?branch=main)](https://github.com/laststance/deep-trace-extension/actions/workflows/lint.yml)
[![Format](https://github.com/laststance/deep-trace-extension/actions/workflows/format.yml/badge.svg?branch=main)](https://github.com/laststance/deep-trace-extension/actions/workflows/format.yml)
[![Fallow](https://github.com/laststance/deep-trace-extension/actions/workflows/fallow.yml/badge.svg?branch=main)](https://github.com/laststance/deep-trace-extension/actions/workflows/fallow.yml)
[![Security](https://github.com/laststance/deep-trace-extension/actions/workflows/security.yml/badge.svg?branch=main)](https://github.com/laststance/deep-trace-extension/actions/workflows/security.yml)
[![Socket](https://github.com/laststance/deep-trace-extension/actions/workflows/socket.yml/badge.svg?branch=main)](https://github.com/laststance/deep-trace-extension/actions/workflows/socket.yml)
[![Codecov](https://codecov.io/gh/laststance/deep-trace-extension/branch/main/graph/badge.svg)](https://codecov.io/gh/laststance/deep-trace-extension)
[![OpenSSF Scorecard](https://img.shields.io/ossf-scorecard/github.com/laststance/deep-trace-extension?label=openssf%20scorecard)](https://scorecard.dev/viewer/?uri=github.com/laststance/deep-trace-extension)
[![VS Code Marketplace](https://img.shields.io/badge/VS%20Code%20Marketplace-Install-007ACC?logo=visualstudiocode&logoColor=white)](https://marketplace.visualstudio.com/items?itemName=laststance.deep-trace-navigation)
[![Open VSX](https://img.shields.io/open-vsx/v/laststance/deep-trace-navigation?label=Open%20VSX)](https://open-vsx.org/extension/laststance/deep-trace-navigation)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

<img src="docs/images/deep-trace-demo.gif" width="100%" alt="Three steps in VS Code: ask /deep-trace a question in chat, copy the table from the reply, then load it into Deep Trace and follow the code step by step.">

# Deep Trace Navigation

Replay deep-trace Markdown tables as native VS Code editor navigation steps.

## Features

- **Load trace from clipboard** — Paste a deep-trace Markdown table and instantly navigate through execution steps.
- **Step-by-step navigation** — Move forward and backward through trace entries with Next / Previous commands.
- **Inline step annotation** — The current step's description is shown right above its line, with `prev` / `next` actions.
- **Tab navigation** — While the cursor is on the current step line, `Tab` / `Shift+Tab` moves to the next / previous step.
- **Go to Definition** — Jump directly to the source location of the current trace step.
- **Trace Breakpoints** — Set or clear debugger breakpoints for every trace target line.
- **Bundled `deep-trace` agent skill** — Ask the chat agent to `/deep-trace` a PR, a file or a question, and it replies with a sequence diagram and a trace table you can load straight into this extension.
- **Activity bar panel** — Dedicated sidebar view showing the full trace as a tree.

## Usage

1. Copy a deep-trace Markdown table to your clipboard.
2. Open the **Deep Trace** panel in the activity bar.
3. Click **Load Trace from Clipboard** (or run the command from the palette).
4. Use **Next Step** / **Previous Step** to walk through the execution path.

## Bundled agent skill

This extension contributes the [`deep-trace`](https://github.com/laststance/skills/tree/main/skills/deep-trace) skill through the `chatSkills` contribution point, so it is available in VS Code chat (agent mode) without a separate install.

1. In chat, run `/deep-trace` with a PR number, a file path, a function name or a question, such as `/deep-trace How does login work?`.
2. The skill replies with a Mermaid sequence diagram and a trace table.
3. Copy the table, then run **Deep Trace: Load Trace from Clipboard** to step through it.

`skills/deep-trace/SKILL.md` is an exact copy from [laststance/skills](https://github.com/laststance/skills) (commit [`0302d9a`](https://github.com/laststance/skills/tree/0302d9a9a53453a545b10dc0c65e99f697799772/skills/deep-trace)).

### Claude Code and Codex extensions

The Claude Code and Codex extensions for VS Code read skills from their own folders, so they do not see the bundled one. Install the same skill from [laststance/skills](https://github.com/laststance/skills):

```sh
npx skills add laststance/skills --skill deep-trace --global --agent claude-code --agent codex
```

Then ask in the extension's chat, copy the table and run **Deep Trace: Load Trace from Clipboard**:

| Extension   | Prompt                             |
| ----------- | ---------------------------------- |
| Claude Code | `/deep-trace How does login work?` |
| Codex       | `$deep-trace How does login work?` |

Run `npx skills update deep-trace --global` to get a newer version of the skill.

## Supported trace format

Deep Trace Navigation reads Markdown tables from your clipboard. At minimum, the table needs a file/path column and a line column.

```markdown
| file                      | line | column | reason                          |
| ------------------------- | ---- | ------ | ------------------------------- |
| src/extension.ts          | 322  | 1      | VS Code activates the extension |
| src/parser/traceParser.ts | 23   | 1      | The clipboard table is parsed   |
```

Accepted header aliases:

- `file` or `path`
- `line` or `ln`
- `column`, `col`, or `character`
- `reason`, `why`, `summary`, or `title`

If a table has several aliases for the same field, the first one in this list wins.

## Commands

| Command                                          | Description                                        |
| ------------------------------------------------ | -------------------------------------------------- |
| `Deep Trace: Load Trace from Clipboard`          | Parse and load a trace table from the clipboard    |
| `Deep Trace: Next Step`                          | Navigate to the next trace step                    |
| `Deep Trace: Previous Step`                      | Navigate to the previous trace step                |
| `Deep Trace: Reveal Current Step`                | Reveal the current step in the editor              |
| `Deep Trace: Go to Definition from Current Step` | Jump to the definition of the current step         |
| `Deep Trace: Set Trace Breakpoints`              | Add debugger breakpoints to each unique trace line |
| `Deep Trace: Clear Trace Breakpoints`            | Remove breakpoints previously added by Deep Trace  |

## Settings

| Setting                   | Default | Description                                                                                                                   |
| ------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `deepTrace.tabNavigation` | `true`  | Use `Tab` / `Shift+Tab` to move between steps while the cursor is on the current step line. Elsewhere `Tab` indents as usual. |

The inline annotation is rendered as a CodeLens, so it requires `editor.codeLens` to be enabled.

Its color and size follow your color theme's CodeLens style. If the annotation is hard to read, override it in your `settings.json` (this also affects other CodeLenses such as reference counts):

```jsonc
"workbench.colorCustomizations": {
  "editorCodeLens.foreground": "#e5c07b"
},
"editor.codeLensFontSize": 13
```

## Requirements

- VS Code 1.100.0 or later (including forks such as Cursor)

## Privacy

Deep Trace Navigation does not send trace data anywhere. Clipboard contents are parsed locally inside VS Code, and the active trace session is stored only in VS Code workspace state so it can be restored in the same workspace.

## Contribute and release

Start with [CONTRIBUTING.md](CONTRIBUTING.md), [TESTING.md](TESTING.md) and [ARCHITECTURE.md](ARCHITECTURE.md).

```sh
pnpm install --frozen-lockfile
pnpm check
```

Use the Node.js version in `.node-version` and the pnpm version pinned in `package.json`. `pnpm check` runs formatting, documentation links, lint, types, tests with coverage, Fallow, and VSIX packaging. [docs/releasing.md](docs/releasing.md) covers publishing to the VS Code Marketplace and Open VSX. Tracked follow-ups live in [GitHub Issues](https://github.com/laststance/deep-trace-extension/issues).

Workflows are separated into [Test](.github/workflows/test.yml), [Integration](.github/workflows/integration.yml), [Build](.github/workflows/build.yml), [TypeCheck](.github/workflows/typecheck.yml), [Lint](.github/workflows/lint.yml), [Format](.github/workflows/format.yml), [Fallow](.github/workflows/fallow.yml), [Security](.github/workflows/security.yml), [Socket](.github/workflows/socket.yml) and [OpenSSF Scorecard](.github/workflows/scorecard.yml). Test runs on Linux, Windows and macOS; Integration runs the extension in the latest stable VS Code on Linux; Codecov receives the Linux coverage report. Security includes CodeQL, dependency review and a production dependency audit.

Socket scans same-repository PRs, pushes to main, its weekly schedule and manual runs, using the `SOCKET_SECURITY_API_TOKEN` Actions secret. Fork PRs skip that secret-dependent workflow. See [Socket token setup](https://docs.socket.dev/docs/create-socket-api-key-for-cicd) for maintainer configuration.

This is an independent [Laststance](https://github.com/laststance) project. Report vulnerabilities through [SECURITY.md](SECURITY.md) and follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## License

[MIT](LICENSE).
