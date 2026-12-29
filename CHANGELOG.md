# Changelog

## [0.1.3] - 2026-12-29

### Changed

- The bundled `deep-trace` skill replies with only a Mermaid sequence diagram, the trace table and one sentence. It no longer writes explanations, a second table or a summary
- A table for a question, a file or a function has at most 60 rows. A pull request or a diff has no limit
- `/deep-trace` accepts a question about the code, such as `/deep-trace How does login work?`

### Removed

- The skill no longer copies the table to the clipboard. Use the copy button of the code block

## [0.1.2] - 2026-12-28

### Fixed

- Keep the first step when the table's separator row has fewer than three dashes per cell, and keep every step when it has no separator row
- Accept the documented `character` and `title` header aliases

### Changed

- When a table has several header aliases for the same field, use the first one in the order `README.md` lists. Before, the last matching column won

## [0.1.1] - 2026-09-26

### Changed

- Lower the minimum VS Code version to 1.100.0 so the extension installs in forks such as Cursor (VS Code 1.128.0 base). The bundled `chatSkills` skill is only picked up by hosts that support it

## [0.1.0] - 2026-09-26

### Added

- Inline step annotation: the current step's description is shown right above its line, with prev/next actions
- Bundle the `deep-trace` agent skill via the `chatSkills` contribution point
- Tab / Shift+Tab moves between steps while the cursor is on the current step line (`deepTrace.tabNavigation`)

### Changed

- Require VS Code 1.138.0 or later (`engines.vscode` now matches `@types/vscode`)

## [0.0.1] - 2026-03-12

### Added

- Initial release
- Load deep-trace Markdown tables from clipboard
- Step-by-step forward/backward navigation
- Go to Definition from trace steps
- Activity bar panel with tree view
- Marketplace-ready package metadata, privacy notes, and publishing preflight script
