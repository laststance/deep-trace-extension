import { describe, expect, test } from 'vitest'

import { DEFAULT_TRACE_COLUMN, parseTraceMarkdown } from '../parser/traceParser'

const SAMPLE_TRACE_MARKDOWN = `
| file | line | col | reason |
| --- | --- | --- | --- |
| src/extension.ts | 12 | 4 | Activate the extension |
| src/parser/traceParser.ts | 44 | 2 | Parse trace rows |
`

const TRACE_WITHOUT_COLUMN = `
| path | line | reason |
| --- | --- | --- |
| src/views/traceTreeProvider.ts | 18 | Render the tree item |
`

const FENCED_TRACE_MARKDOWN = `
\`\`\`markdown
| file | line | reason |
| --- | --- | --- |
| src/services/navigationService.ts | 33 | Reveal the active step |
\`\`\`
`

describe('parseTraceMarkdown', () => {
  test('parses a standard deep trace markdown table', () => {
    const parsedSteps = parseTraceMarkdown(SAMPLE_TRACE_MARKDOWN)

    expect(parsedSteps).toHaveLength(2)
    expect(parsedSteps[0]).toMatchObject({
      file: 'src/extension.ts',
      line: 12,
      column: 4,
      reason: 'Activate the extension',
    })
  })

  test('defaults the column when the markdown table omits it', () => {
    const parsedSteps = parseTraceMarkdown(TRACE_WITHOUT_COLUMN)

    expect(parsedSteps).toHaveLength(1)
    expect(parsedSteps[0]?.column).toBe(DEFAULT_TRACE_COLUMN)
  })

  test('accepts a fenced markdown block', () => {
    const parsedSteps = parseTraceMarkdown(FENCED_TRACE_MARKDOWN)

    expect(parsedSteps).toHaveLength(1)
    expect(parsedSteps[0]?.file).toBe('src/services/navigationService.ts')
  })

  test('keeps the first step when the separator row has one dash per cell', () => {
    // Arrange
    const oneDashTrace = `
|file|line|reason|
|-|-|-|
|src/app.ts|2|The app boots|
|src/app.ts|4|The router starts|
`

    // Act
    const parsedSteps = parseTraceMarkdown(oneDashTrace)

    // Assert
    expect(parsedSteps.map((step) => step.reason)).toEqual([
      'The app boots',
      'The router starts',
    ])
  })

  test('keeps the first step when an aligned separator row has two dashes per cell', () => {
    // Arrange
    const twoDashTrace = `
| file | line | reason |
| :-- | --: | :--: |
| src/app.ts | 2 | The app boots |
| src/app.ts | 4 | The router starts |
`

    // Act
    const parsedSteps = parseTraceMarkdown(twoDashTrace)

    // Assert
    expect(parsedSteps.map((step) => step.reason)).toEqual([
      'The app boots',
      'The router starts',
    ])
  })

  test('keeps every step when the table has no separator row', () => {
    // Arrange
    const traceWithoutSeparator = `
| file | line | reason |
| src/app.ts | 2 | The app boots |
| src/app.ts | 4 | The router starts |
| src/app.ts | 6 | The page renders |
`

    // Act
    const parsedSteps = parseTraceMarkdown(traceWithoutSeparator)

    // Assert
    expect(parsedSteps.map((step) => step.reason)).toEqual([
      'The app boots',
      'The router starts',
      'The page renders',
    ])
  })

  test('finds no steps when the table has only a header and a separator row', () => {
    // Arrange
    const emptyTrace = `
| file | line | reason |
| --- | --- | --- |
`

    // Act
    const parsedSteps = parseTraceMarkdown(emptyTrace)

    // Assert
    expect(parsedSteps).toEqual([])
  })

  test('reads the position from a character header and the description from a title header', () => {
    // Arrange
    const characterAndTitleTrace = `
| file | line | character | title |
| --- | --- | --- | --- |
| src/app.ts | 2 | 5 | The app boots |
`

    // Act
    const parsedSteps = parseTraceMarkdown(characterAndTitleTrace)

    // Assert
    expect(parsedSteps[0]).toMatchObject({
      column: 5,
      reason: 'The app boots',
      title: 'The app boots',
    })
  })

  test('shows the reason instead of the title when a table has both columns', () => {
    // Arrange
    const reasonAndTitleTrace = `
| file | line | reason | title |
| --- | --- | --- | --- |
| src/app.ts | 2 | The app boots | bootstrap() |
`

    // Act
    const parsedSteps = parseTraceMarkdown(reasonAndTitleTrace)

    // Assert
    expect(parsedSteps[0]?.reason).toBe('The app boots')
  })

  test('throws a helpful error when the file column is missing', () => {
    const missingFileTrace = `
| line | reason |
| --- | --- |
| 21 | Missing the file column |
`

    expect(() => parseTraceMarkdown(missingFileTrace)).toThrowError(
      'The trace table must include a file or path column.',
    )
  })

  test('throws a helpful error when the line column is missing', () => {
    const missingLineTrace = `
| file | reason |
| --- | --- |
| src/extension.ts | Missing the line column |
`

    expect(() => parseTraceMarkdown(missingLineTrace)).toThrowError(
      'The trace table must include a line column.',
    )
  })
})
