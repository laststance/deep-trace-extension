import { readFileSync } from 'node:fs'
import path from 'node:path'

import { expect, test } from 'vitest'

import { parseTraceMarkdown } from '../parser/traceParser'

const TABLE_BLOCK_PATTERN = /^```markdown\r?\n[\s\S]*?^```$/mu

test('loads every step of the example table in the bundled deep-trace skill', () => {
  // Arrange
  const skill = readFileSync(
    path.join(__dirname, '../../skills/deep-trace/SKILL.md'),
    'utf8',
  )
  const exampleTable = TABLE_BLOCK_PATTERN.exec(skill)?.[0] ?? ''

  // Act
  const steps = parseTraceMarkdown(exampleTable)

  // Assert
  expect(
    steps.map(({ file, line, column, reason }) => ({
      file,
      line,
      column,
      reason,
    })),
  ).toEqual([
    {
      file: 'src/app/AccountMenu.tsx',
      line: 55,
      column: 1,
      reason: 'Start logout — Menu click',
    },
    {
      file: 'src/app/AccountMenu.tsx',
      line: 31,
      column: 1,
      reason: 'POST /api/logout — Logout handler',
    },
    {
      file: 'api/logout.ts',
      line: 32,
      column: 1,
      reason: 'Delete the session — Session ID present',
    },
    {
      file: 'api/logout.ts',
      line: 41,
      column: 1,
      reason: 'Expire the cookie — Logout response',
    },
    {
      file: 'src/app/AccountMenu.tsx',
      line: 40,
      column: 1,
      reason: 'Open the landing page — Logout succeeded',
    },
  ])
})
