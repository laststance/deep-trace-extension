# Releasing

This extension is prepared for the Visual Studio Marketplace. The package is built with `@vscode/vsce` and contains only the compiled extension entry points, Marketplace metadata, the bundled `deep-trace` skill, README, CHANGELOG, LICENSE, and extension media assets.

## Preflight

Run this before creating or uploading a VSIX:

```bash
pnpm verify
```

`pnpm verify` runs `pnpm check` (format, documentation links, lint, types, tests with coverage, Fallow and VSIX packaging) followed by `pnpm audit --prod`. Update `version` in `package.json` and add a CHANGELOG.md entry first.

## Package locally

```bash
pnpm package
```

The generated file is:

```text
deep-trace-navigation-<version>.vsix
```

## Publish

The [Release workflow](../.github/workflows/release.yml) publishes the same VSIX to both the VS Code Marketplace and Open VSX. It signs in with trusted publishing (OIDC), so no store token exists in the repo or in Actions secrets.

1. Open a pull request titled `chore(release): <version>` that updates `version` in `package.json` and adds the CHANGELOG.md entry. The `Protect main` ruleset blocks direct pushes.
2. Squash-merge it and keep the title. The title starts the release, and it must name the version in `package.json`.
3. The workflow runs `pnpm verify`, waits for Test to succeed on the merged commit, and then waits for approval.
4. Approve the `release` environment on the run page. The upload starts right away, and a store never accepts the same version twice, so check the commit first.
5. The workflow publishes to the VS Code Marketplace, then to Open VSX, and creates the `v<version>` tag and GitHub Release with the VSIX attached.

Both stores validate an upload before they list it, which takes about five minutes.

If a job fails, use **Re-run failed jobs** on the run page. A store that already has the version is skipped, and the same commit always builds the same VSIX.

### Verify the provenance

Each VSIX carries a build provenance attestation that ties it to the commit and the workflow run:

```bash
gh attestation verify deep-trace-navigation-<version>.vsix --repo laststance/deep-trace-extension
```

### Check the sign-in without publishing

```bash
gh workflow run release.yml --ref main
```

A manual run signs in to both stores with the version they already have, so it uploads nothing. It also needs the approval. Use it after changing the workflow or the settings below.

### Trusted publishing settings

Both stores trust exactly one workflow file in one environment. Renaming either one stops publishing until the store settings match again.

| Setting          | Value                  |
| ---------------- | ---------------------- |
| Repository owner | `laststance`           |
| Repository       | `deep-trace-extension` |
| Workflow         | `release.yml`          |
| Environment      | `release`              |

- VS Code Marketplace: [publisher management page](https://marketplace.visualstudio.com/manage) → `laststance` → **Trusted Publishing**
- Open VSX: [Trusted Publishers](https://open-vsx.org/user-settings/trusted-publishers). Only an owner of the `laststance` namespace can register one; see [Namespace Access](https://github.com/eclipse-openvsx/openvsx/wiki/Namespace-Access)

The `release` environment allows only `main` and requires a maintainer's approval.

### Publish from a maintainer machine

Use this only when the workflow cannot publish. `.env.1password` holds `op://` references, and the [1Password CLI](https://developer.1password.com/docs/cli/) injects `VSCE_PAT` and `OVSX_PAT` for the duration of the command. Microsoft [retires global Personal Access Tokens on January 27, 2027](https://devblogs.microsoft.com/devops/retirement-of-global-personal-access-tokens-in-azure-devops/), so `VSCE_PAT` stops working then.

```bash
git fetch origin && git switch --detach origin/main
git log -1 # must show the merged release commit
pnpm package
pnpm publish:stores:dry-run
pnpm publish:stores
```

`scripts/publish-stores.mjs` stops at the first failed upload. An upload can succeed even when the command reports an error, so check whether the VS Code Marketplace already lists the new version before you resume. If it does, run only the Open VSX upload:

```bash
op run --env-file=.env.1password -- pnpm exec ovsx publish deep-trace-navigation-<version>.vsix
```

Then create the GitHub Release. `--target` puts the tag on the published commit even if `main` has moved:

```bash
gh release create v<version> deep-trace-navigation-<version>.vsix --target "$(git rev-parse HEAD)" --title v<version> --notes-file <notes>
```

## Marketplace notes

- Publisher: `laststance`
- Extension ID: `laststance.deep-trace-navigation`
- VS Code compatibility: `^1.100.0`
- Runtime dependencies: none
- Package icon: `media/icon.png` (PNG, not SVG)
- Excluded by `.vscodeignore`: source files, tests, docs, contributor guides, CI and tool configuration, coverage, logs, local editor settings, source maps, existing VSIX files, and local agent files
