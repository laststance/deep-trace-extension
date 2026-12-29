import { execFile } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'

import { describe, expect, test, type TestContext } from 'vitest'

const SOURCE_URL = 'https://github.com/laststance/skills'
const SKILL = 'Trace the code.\nPrint a table.\n'
// Each test starts about ten git processes, which is slow on Windows runners.
const TIMEOUT_MS = 60_000

const run = promisify(execFile)

/**
 * Builds a stand-in for laststance/skills and a project that bundles the same skill.
 * Every test calls it for its own folders, so the tests can run side by side.
 *
 * @param context - The calling test. Its own cleanup hook is needed, because the global one can attach to another concurrent test.
 */
async function createRepositories({ onTestFinished }: TestContext) {
  const folder = mkdtempSync(path.join(tmpdir(), 'skill-check-test-'))
  onTestFinished(() =>
    rmSync(folder, { recursive: true, force: true, maxRetries: 3 }),
  )
  const source = path.join(folder, 'source')
  const project = path.join(folder, 'project')

  /** Sends git to a local folder instead of GitHub, and ignores the developer's own git settings. */
  const environment = (redirectTo: string): NodeJS.ProcessEnv => ({
    ...process.env,
    GIT_CONFIG_GLOBAL: path.join(folder, 'gitconfig'),
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_COUNT: '1',
    GIT_CONFIG_KEY_0: `url.${pathToFileURL(redirectTo).href}.insteadOf`,
    GIT_CONFIG_VALUE_0: SOURCE_URL,
  })

  const git = async (...args: string[]): Promise<string> => {
    const { stdout } = await run('git', args, {
      cwd: source,
      env: environment(source),
    })
    return stdout.trim()
  }

  const write = (root: string, name: string, content: string): void => {
    const file = path.join(root, 'skills/deep-trace', name)
    mkdirSync(path.dirname(file), { recursive: true })
    writeFileSync(file, content)
  }

  const repositories = {
    unreachable: path.join(folder, 'unreachable'),
    writeSourceFile: (name: string, content: string): void =>
      write(source, name, content),
    writeBundledFile: (name: string, content: string): void =>
      write(project, name, content),
    replaceBundledFolderWithFile: (): void => {
      const bundled = path.join(project, 'skills/deep-trace')
      rmSync(bundled, { recursive: true })
      writeFileSync(bundled, SKILL)
    },
    /** Commits everything in the stand-in and returns the commit. */
    commitSource: async (): Promise<string> => {
      await git('add', '--all')
      await git('commit', '--quiet', '--message=skill')
      return git('rev-parse', 'HEAD')
    },
    writeReadme: (shownCommit: string, linkedCommit: string): void =>
      writeFileSync(
        path.join(project, 'README.md'),
        `An exact copy (commit [\`${shownCommit}\`](${SOURCE_URL}/tree/${linkedCommit}/skills/deep-trace)).\n`,
      ),
    /** Runs the check as `pnpm check:skill` does, inside the project. */
    runCheck: async (
      args: string[] = [],
      redirectTo = source,
    ): Promise<{ exitCode: number; output: string }> => {
      const script = path.join(project, 'scripts/check-bundled-skill.mjs')
      return new Promise((resolve) => {
        execFile(
          process.execPath,
          [script, ...args],
          { env: environment(redirectTo) },
          (error, stdout, stderr) =>
            resolve({
              exitCode: error === null ? 0 : Number(error.code),
              output: stdout + stderr,
            }),
        )
      })
    },
  }

  mkdirSync(source)
  mkdirSync(path.join(project, 'scripts'), { recursive: true })
  writeFileSync(
    path.join(folder, 'gitconfig'),
    '[core]\n\tautocrlf = false\n[user]\n\tname = Test\n\temail = test@example.com\n',
  )
  cpSync(
    path.join(__dirname, '../../scripts/check-bundled-skill.mjs'),
    path.join(project, 'scripts/check-bundled-skill.mjs'),
  )
  repositories.writeSourceFile('SKILL.md', SKILL)
  repositories.writeBundledFile('SKILL.md', SKILL)
  await git('init', '--quiet', '--initial-branch=main')
  return repositories
}

describe.concurrent(
  'check that the bundled skill matches laststance/skills',
  { timeout: TIMEOUT_MS },
  () => {
    test('accepts a copy that is identical to the commit in README.md', async (context) => {
      // Arrange
      const repositories = await createRepositories(context)
      const commit = await repositories.commitSource()
      repositories.writeReadme(commit.slice(0, 7), commit)

      // Act
      const { exitCode, output } = await repositories.runCheck()

      // Assert
      expect(output).toBe(
        `skills/deep-trace is identical to laststance/skills at ${commit}.\n`,
      )
      expect(exitCode).toBe(0)
    })

    test('rejects a copy with one changed character and shows the diff and the repair steps', async (context) => {
      // Arrange
      const repositories = await createRepositories(context)
      const commit = await repositories.commitSource()
      repositories.writeReadme(commit.slice(0, 7), commit)
      repositories.writeBundledFile(
        'SKILL.md',
        'Trace the code.\nPrint a tables.\n',
      )

      // Act
      const { exitCode, output } = await repositories.runCheck()

      // Assert
      expect(exitCode).toBe(1)
      expect(output).toContain(
        'skills/deep-trace differs from laststance/skills',
      )
      expect(output).toContain('\n-Print a table.\n+Print a tables.\n')
      expect(output).toContain(
        '2. Copy its skills/deep-trace folder over the one in this repository',
      )
      expect(output).toContain(
        '3. In README.md, set the source commit to the commit you copied',
      )
    })

    test('rejects a file that exists only in the bundled copy', async (context) => {
      // Arrange
      const repositories = await createRepositories(context)
      const commit = await repositories.commitSource()
      repositories.writeReadme(commit.slice(0, 7), commit)
      repositories.writeBundledFile('scripts/copy.sh', 'pbcopy\n')

      // Act
      const { exitCode, output } = await repositories.runCheck()

      // Assert
      expect(exitCode).toBe(1)
      expect(output).toContain('+pbcopy')
    })

    test('rejects a copy that misses a file of the source', async (context) => {
      // Arrange
      const repositories = await createRepositories(context)
      repositories.writeSourceFile('scripts/copy.sh', 'pbcopy\n')
      const commit = await repositories.commitSource()
      repositories.writeReadme(commit.slice(0, 7), commit)

      // Act
      const { exitCode, output } = await repositories.runCheck()

      // Assert
      expect(exitCode).toBe(1)
      expect(output).toContain('-pbcopy')
    })

    test('rejects a file in place of the bundled folder', async (context) => {
      // Arrange
      const repositories = await createRepositories(context)
      const commit = await repositories.commitSource()
      repositories.writeReadme(commit.slice(0, 7), commit)
      repositories.replaceBundledFolderWithFile()

      // Act
      const { exitCode, output } = await repositories.runCheck()

      // Assert
      expect(output).toBe('skills/deep-trace is missing or is not a folder.\n')
      expect(exitCode).toBe(1)
    })

    test('rejects a README.md that names an older commit than the copied one', async (context) => {
      // Arrange
      const repositories = await createRepositories(context)
      repositories.writeSourceFile('SKILL.md', 'Older text.\n')
      const olderCommit = await repositories.commitSource()
      repositories.writeSourceFile('SKILL.md', SKILL)
      await repositories.commitSource()
      repositories.writeReadme(olderCommit.slice(0, 7), olderCommit)

      // Act
      const { exitCode, output } = await repositories.runCheck()

      // Assert
      expect(exitCode).toBe(1)
      expect(output).toContain('-Older text.')
    })

    test('says so when laststance/skills does not have the commit in README.md', async (context) => {
      // Arrange
      const repositories = await createRepositories(context)
      await repositories.commitSource()
      repositories.writeReadme(
        '1111111',
        '1111111111111111111111111111111111111111',
      )

      // Act
      const { exitCode, output } = await repositories.runCheck()

      // Assert
      expect(output).toBe(
        'README.md names commit 1111111111111111111111111111111111111111, which https://github.com/laststance/skills does not have.\n',
      )
      expect(exitCode).toBe(1)
    })

    test('reports a failed download as such, not as a difference between the copies', async (context) => {
      // Arrange
      const repositories = await createRepositories(context)
      const commit = await repositories.commitSource()
      repositories.writeReadme(commit.slice(0, 7), commit)

      // Act
      const { exitCode, output } = await repositories.runCheck(
        [],
        repositories.unreachable,
      )

      // Assert
      expect(exitCode).toBe(1)
      expect(output).toContain(
        'Could not download https://github.com/laststance/skills, so the skill was not compared.',
      )
      expect(output).not.toContain('differs')
    })

    test('rejects a README.md whose visible commit and link disagree', async (context) => {
      // Arrange
      const repositories = await createRepositories(context)
      const commit = await repositories.commitSource()
      repositories.writeReadme('1111111', commit)

      // Act
      const { exitCode, output } = await repositories.runCheck()

      // Assert
      expect(output).toBe(
        `README.md shows commit 1111111 but links to ${commit}.\n`,
      )
      expect(exitCode).toBe(1)
    })

    test('finds a change made only in laststance/skills when it compares with main', async (context) => {
      // Arrange
      const repositories = await createRepositories(context)
      const copiedCommit = await repositories.commitSource()
      repositories.writeReadme(copiedCommit.slice(0, 7), copiedCommit)
      repositories.writeSourceFile(
        'SKILL.md',
        'Trace the code.\nPrint a shorter table.\n',
      )
      await repositories.commitSource()

      // Act
      const againstReadme = await repositories.runCheck()
      const againstMain = await repositories.runCheck(['--latest'])

      // Assert
      expect(againstReadme.exitCode).toBe(0)
      expect(againstMain.exitCode).toBe(1)
      expect(againstMain.output).toContain('-Print a shorter table.')
    })
  },
)
