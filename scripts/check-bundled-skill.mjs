import { spawnSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const repositoryRoot = fileURLToPath(new URL('..', import.meta.url))
const sourceUrl = 'https://github.com/laststance/skills'
const skillPath = 'skills/deep-trace'
const sourceLinkPattern =
  /\[`([0-9a-f]{7,40})`\]\(https:\/\/github\.com\/laststance\/skills\/tree\/([0-9a-f]{40})\/skills\/deep-trace\)/g

/** A problem to report by its message alone, without a stack trace. */
class CheckError extends Error {}

/**
 * Runs git and returns its result, so each caller decides which exit codes are failures.
 *
 * @param {string[]} args Arguments passed without shell interpolation.
 * @param {string} cwd Folder to run in.
 * @returns {{status: number | null, stdout: string, stderr: string}}
 */
function git(args, cwd) {
  const result = spawnSync('git', args, {
    cwd,
    encoding: 'utf8',
    // English messages, and a failure instead of a password prompt.
    env: { ...process.env, LC_ALL: 'C', GIT_TERMINAL_PROMPT: '0' },
    timeout: 120_000,
  })
  if (result.error) throw result.error
  return result
}

/**
 * Reads the commit of laststance/skills that README.md names as the source of the bundled skill.
 *
 * @returns {string} The full commit SHA.
 * @throws {CheckError} When README.md has no such link, several, or one whose text names another commit.
 */
function commitInReadme() {
  const readme = readFileSync(join(repositoryRoot, 'README.md'), 'utf8')
  const links = [...readme.matchAll(sourceLinkPattern)]
  if (links.length !== 1) {
    throw new CheckError(
      `README.md must link the source commit of the bundled skill once, as [\`<short SHA>\`](${sourceUrl}/tree/<full SHA>/${skillPath}). Found ${links.length} links.`,
    )
  }
  const [, shownSha, linkedSha] = links[0]
  if (!linkedSha.startsWith(shownSha)) {
    throw new CheckError(
      `README.md shows commit ${shownSha} but links to ${linkedSha}.`,
    )
  }
  return linkedSha
}

/**
 * Puts the skill folder of laststance/skills at one commit or branch into `source` in the work folder.
 *
 * @param {string} revision Full commit SHA or branch name.
 * @param {string} workFolder Empty temporary folder.
 * @throws {CheckError} When the revision does not exist, has no such skill, or the download fails.
 */
function fetchSource(revision, workFolder) {
  const clone = join(workFolder, 'clone')
  mkdirSync(clone)
  git(['init', '--quiet'], clone)
  const fetched = git(
    ['fetch', '--quiet', '--depth=1', sourceUrl, revision],
    clone,
  )
  if (fetched.stderr.includes('not our ref')) {
    throw new CheckError(
      `README.md names commit ${revision}, which ${sourceUrl} does not have.`,
    )
  }
  if (fetched.status !== 0) {
    throw new CheckError(
      `Could not download ${sourceUrl}, so the skill was not compared. Run the check again.\n${fetched.stderr.trim()}`,
    )
  }
  // Keep the bytes as committed, also where git converts line endings by default.
  const checkedOut = git(
    ['-c', 'core.autocrlf=false', 'checkout', 'FETCH_HEAD', '--', skillPath],
    clone,
  )
  if (checkedOut.status !== 0) {
    throw new CheckError(`${sourceUrl} has no ${skillPath} at ${revision}.`)
  }
  renameSync(join(clone, skillPath), join(workFolder, 'source'))
}

/**
 * Compares the whole bundled skill folder with its source, file by file.
 *
 * @param {string} revision Full commit SHA or branch name of laststance/skills.
 * @returns {string} The diff from the source to the bundled copy; empty when they are identical.
 */
function diffWithSource(revision) {
  const bundled = join(repositoryRoot, skillPath)
  if (!existsSync(bundled)) throw new CheckError(`${skillPath} is missing.`)

  const workFolder = mkdtempSync(join(tmpdir(), 'bundled-skill-'))
  try {
    fetchSource(revision, workFolder)
    cpSync(bundled, join(workFolder, 'bundled'), { recursive: true })
    const diff = git(
      [
        'diff',
        '--no-index',
        '--no-color',
        '--no-ext-diff',
        'source',
        'bundled',
      ],
      workFolder,
    )
    // Exit code 1 means "different"; anything above is a failure of git itself.
    if (diff.status !== 0 && diff.status !== 1) {
      throw new CheckError(`git diff failed.\n${diff.stderr.trim()}`)
    }
    return diff.stdout
  } finally {
    rmSync(workFolder, { recursive: true, force: true, maxRetries: 3 })
  }
}

/**
 * Explains how to make the two copies equal again.
 *
 * @returns {string} Steps a maintainer can follow without reading this script.
 */
function repairSteps() {
  return [
    'To repair it:',
    `1. Make the change in ${sourceUrl} first, if it is only here.`,
    `2. Copy its ${skillPath} folder over the one in this repository, and delete files that only exist here.`,
    '3. In README.md, set the source commit to the commit you copied, in the text and in the link.',
    '4. Run pnpm check:skill --latest.',
  ].join('\n')
}

const comparesWithLatest = process.argv.includes('--latest')

try {
  const commit = commitInReadme()
  const revision = comparesWithLatest ? 'main' : commit
  const diff = diffWithSource(revision)
  if (diff === '') {
    process.stdout.write(
      `${skillPath} is identical to laststance/skills at ${revision}.\n`,
    )
  } else {
    process.stderr.write(
      `${skillPath} differs from laststance/skills at ${revision}.\n\n${diff}\n${repairSteps()}\n`,
    )
    process.exitCode = 1
  }
} catch (error) {
  if (!(error instanceof CheckError)) throw error
  process.stderr.write(`${error.message}\n`)
  process.exitCode = 1
}
