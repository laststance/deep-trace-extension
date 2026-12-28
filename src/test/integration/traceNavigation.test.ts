import assert from 'node:assert/strict'
import path from 'node:path'

import * as vscode from 'vscode'

import { waitFor } from './support/waitFor'
import { WorkbenchPage } from './support/workbenchPage'

const THREE_STEP_TRACE = [
  '| file | line | column | reason |',
  '| --- | --- | --- | --- |',
  '| order.txt | 2 | 1 | The order is validated |',
  '| order.txt | 4 | 1 | The card is charged |',
  '| shipping.txt | 2 | 1 | The label is printed |',
].join('\n')

/** What a user sees on a step: the open file, the cursor line, and the annotation. */
type VisibleStep = {
  file: string
  cursorLine: number
  description: string
  actions: string[]
  lineBelowAnnotation: string
}

const FIRST_STEP: VisibleStep = {
  file: 'order.txt',
  cursorLine: 2,
  description: '1/3  The order is validated',
  actions: ['next'],
  lineBelowAnnotation: 'validate order',
}

const SECOND_STEP: VisibleStep = {
  file: 'order.txt',
  cursorLine: 4,
  description: '2/3  The card is charged',
  actions: ['prev', 'next'],
  lineBelowAnnotation: 'charge card',
}

const THIRD_STEP: VisibleStep = {
  file: 'shipping.txt',
  cursorLine: 2,
  description: '3/3  The label is printed',
  actions: ['prev'],
  lineBelowAnnotation: 'print label',
}

suite('Trace navigation in a real VS Code window', () => {
  let page: WorkbenchPage
  let clipboardBeforeTests: string

  suiteSetup(async () => {
    clipboardBeforeTests = await vscode.env.clipboard.readText()
    page = await WorkbenchPage.connect(
      process.env['DEEP_TRACE_REMOTE_DEBUGGING_PORT'] ?? '',
    )
  })

  setup(async () => {
    await vscode.env.clipboard.writeText(THREE_STEP_TRACE)
    await vscode.commands.executeCommand('deepTrace.loadFromClipboard')
  })

  teardown(async () => {
    await vscode.workspace
      .getConfiguration('deepTrace')
      .update('tabNavigation', undefined, vscode.ConfigurationTarget.Global)
    await vscode.commands.executeCommand('workbench.action.files.revert')
    await vscode.commands.executeCommand('workbench.action.closeAllEditors')
  })

  suiteTeardown(async () => {
    page.close()
    await vscode.env.clipboard.writeText(clipboardBeforeTests)
  })

  /**
   * Asserts that the window settles on this step, then lets VS Code apply its Tab context keys.
   */
  async function expectStep(expectedStep: VisibleStep): Promise<void> {
    await waitFor(async () => {
      const editor = vscode.window.activeTextEditor
      const annotation = await page.readAnnotation()
      assert.ok(editor, 'No editor is open.')
      assert.ok(annotation, 'The editor shows no annotation.')
      const visibleStep: VisibleStep = {
        file: path.basename(editor.document.fileName),
        cursorLine: editor.selection.active.line + 1,
        description: annotation.description,
        actions: annotation.actions.map((action) => action.label),
        lineBelowAnnotation: annotation.lineBelow,
      }
      assert.deepEqual(visibleStep, expectedStep)
    })
    await flushContextKeys()
  }

  /**
   * Asserts that a one-based line of the active document settles on exactly this text.
   */
  async function expectLine(line: number, text: string): Promise<void> {
    await waitFor(() => {
      const document = vscode.window.activeTextEditor?.document
      assert.equal(document?.lineAt(line - 1).text, text)
    })
  }

  /**
   * Moves the cursor to the start of a one-based line, as a click there would.
   */
  async function moveCursorToLine(line: number): Promise<void> {
    const editor = vscode.window.activeTextEditor
    assert.ok(editor)
    const didMoveCursor = new Promise<void>((resolve) => {
      const listener = vscode.window.onDidChangeTextEditorSelection(() => {
        listener.dispose()
        resolve()
      })
    })
    const position = new vscode.Position(line - 1, 0)
    editor.selection = new vscode.Selection(position, position)
    await didMoveCursor
    await flushContextKeys()
  }

  /**
   * Returns after VS Code has applied every context key the extension set so far,
   * because VS Code handles `setContext` calls in the order it receives them.
   */
  async function flushContextKeys(): Promise<void> {
    await vscode.commands.executeCommand(
      'setContext',
      'deepTrace.test.flushed',
      true,
    )
  }

  test('loading a trace draws the first description and a next action right above the step line', async () => {
    // Assert
    await expectStep(FIRST_STEP)
  })

  test('Tab on the step line moves the cursor and the annotation to the next step', async () => {
    // Arrange
    await expectStep(FIRST_STEP)

    // Act
    await page.pressTab()

    // Assert
    await expectStep(SECOND_STEP)
  })

  test('Tab opens the next step in another file and Shift+Tab returns to the previous file', async () => {
    // Arrange
    await expectStep(FIRST_STEP)
    await page.pressTab()
    await expectStep(SECOND_STEP)

    // Act & Assert
    await page.pressTab()
    await expectStep(THIRD_STEP)
    await page.pressShiftTab()
    await expectStep(SECOND_STEP)
  })

  test('Tab indents the line when the cursor is not on the step line', async () => {
    // Arrange
    await expectStep(FIRST_STEP)
    await moveCursorToLine(3)

    // Act
    await page.pressTab()

    // Assert
    await expectLine(3, '    reserve stock')
    await expectStep({ ...FIRST_STEP, cursorLine: 3 })
  })

  test('Tab indents the last step line because no next step exists', async () => {
    // Arrange
    await expectStep(FIRST_STEP)
    await page.pressTab()
    await expectStep(SECOND_STEP)
    await page.pressTab()
    await expectStep(THIRD_STEP)

    // Act
    await page.pressTab()

    // Assert
    await expectLine(2, '    print label')
    await expectStep(THIRD_STEP)
  })

  test('Tab indents the step line when deepTrace.tabNavigation is off', async () => {
    // Arrange
    await expectStep(FIRST_STEP)
    await vscode.workspace
      .getConfiguration('deepTrace')
      .update('tabNavigation', false, vscode.ConfigurationTarget.Global)

    // Act
    await page.pressTab()

    // Assert
    await expectLine(2, '    validate order')
    await expectStep(FIRST_STEP)
  })

  test('clicking next and prev in the annotation moves between steps', async () => {
    // Arrange
    await expectStep(FIRST_STEP)

    // Act & Assert
    await page.clickAnnotationAction('next')
    await expectStep(SECOND_STEP)
    await page.clickAnnotationAction('prev')
    await expectStep(FIRST_STEP)
  })
})
