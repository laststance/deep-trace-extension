import assert from 'node:assert/strict'

import { waitFor } from './waitFor'

const SHIFT_MODIFIER = 8
const TAB_KEY_CODE = 9
const ACTION_SETTLE_MS = 500
const RESPONSE_TIMEOUT_MS = 5_000

/**
 * Reads the CodeLenses of the active editor and the code line drawn right below them.
 * Actions count only as links, because VS Code briefly draws them as plain text while it refreshes.
 */
const READ_ANNOTATION_SCRIPT = `(() => {
  const plainText = (element) => element.textContent.replace(/\\u00a0/g, ' ').trim()
  const editor = document.querySelector('.editor-group-container.active .monaco-editor')
  const lens = editor?.querySelector('.codelens-decoration')
  if (!lens?.firstElementChild) return 'null'
  const lensBottom = lens.getBoundingClientRect().bottom
  const [lineBelow] = [...editor.querySelectorAll('.view-line')]
    .map((line) => ({ text: plainText(line), top: line.getBoundingClientRect().top }))
    .filter((line) => line.top >= lensBottom - 1)
    .sort((first, second) => first.top - second.top)
  return JSON.stringify({
    description: plainText(lens.firstElementChild),
    actions: [...lens.querySelectorAll('a')].map((link) => {
      const box = link.getBoundingClientRect()
      return { id: link.id, label: plainText(link), x: box.x + box.width / 2, y: box.y + box.height / 2 }
    }),
    lineBelow: lineBelow?.text ?? '',
  })
})()`

type AnnotationAction = { id: string; label: string; x: number; y: number }

/** What the active editor draws above the current step line. */
type RenderedAnnotation = {
  description: string
  actions: AnnotationAction[]
  lineBelow: string
}

type ProtocolResponse = {
  id?: number
  error?: { message: string }
  result?: { result?: { value?: string } }
}

/**
 * Drives the VS Code window that hosts the tests over the Chrome DevTools Protocol.
 *
 * Why: the extension API cannot press a key or read what the editor draws, so
 * keybinding dispatch and CodeLens placement are only observable from the window itself.
 * Connected once by the integration tests, through the port set in `.vscode-test.mjs`.
 */
export class WorkbenchPage {
  private lastRequestId = 0

  private constructor(private readonly socket: WebSocket) {}

  /**
   * Attaches to the workbench window of the VS Code instance that runs the tests.
   *
   * @param port - The value VS Code received as `--remote-debugging-port`.
   * @throws When no workbench window appears or the connection fails.
   * @example const page = await WorkbenchPage.connect('9222')
   */
  public static async connect(port: string): Promise<WorkbenchPage> {
    const socketUrl = await waitFor(async () => {
      const response = await fetch(`http://127.0.0.1:${port}/json/list`)
      const targets: { type: string; webSocketDebuggerUrl: string }[] =
        JSON.parse(await response.text())
      const workbench = targets.find((target) => target.type === 'page')
      assert.ok(workbench, 'VS Code shows no workbench window.')
      return workbench.webSocketDebuggerUrl
    })
    const socket = new WebSocket(socketUrl)
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve, { once: true })
      socket.addEventListener(
        'error',
        () => {
          reject(new Error(`Unable to connect to ${socketUrl}.`))
        },
        { once: true },
      )
    })
    return new WorkbenchPage(socket)
  }

  /**
   * Reads the inline annotation as the active editor draws it.
   *
   * @returns `undefined` while the active editor draws no CodeLens.
   */
  public async readAnnotation(): Promise<RenderedAnnotation | undefined> {
    const response = await this.send('Runtime.evaluate', {
      expression: READ_ANNOTATION_SCRIPT,
      returnByValue: true,
    })
    const annotation: RenderedAnnotation | null = JSON.parse(
      response.result?.result?.value ?? 'null',
    )
    return annotation ?? undefined
  }

  /**
   * Clicks an annotation action with the mouse once VS Code stops redrawing it.
   *
   * @param label - The visible text, `prev` or `next`.
   * @throws When the action does not appear.
   */
  public async clickAnnotationAction(label: string): Promise<void> {
    const action = await waitFor(async () => {
      const drawnAction = await this.readAnnotationAction(label)
      await new Promise((resolve) => setTimeout(resolve, ACTION_SETTLE_MS))
      const settledAction = await this.readAnnotationAction(label)
      // Every redraw assigns a new ID, and a click on a replaced link does nothing
      assert.deepEqual(settledAction, drawnAction)
      return settledAction
    })
    const click = { x: action.x, y: action.y, button: 'left', clickCount: 1 }
    await this.send('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      ...click,
    })
    await this.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      ...click,
    })
  }

  /**
   * Presses Tab in the window, so VS Code resolves it through its keybindings.
   */
  public async pressTab(): Promise<void> {
    await this.pressTabWithModifiers(0)
  }

  /**
   * Presses Shift+Tab in the window, so VS Code resolves it through its keybindings.
   */
  public async pressShiftTab(): Promise<void> {
    await this.pressTabWithModifiers(SHIFT_MODIFIER)
  }

  /**
   * Closes the connection after the last test and leaves VS Code running.
   */
  public close(): void {
    this.socket.close()
  }

  private async readAnnotationAction(label: string): Promise<AnnotationAction> {
    const annotation = await this.readAnnotation()
    const action = annotation?.actions.find((item) => item.label === label)
    assert.ok(action, `The annotation shows no "${label}" action.`)
    return action
  }

  private async pressTabWithModifiers(modifiers: number): Promise<void> {
    const key = {
      key: 'Tab',
      code: 'Tab',
      windowsVirtualKeyCode: TAB_KEY_CODE,
      modifiers,
    }
    await this.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...key })
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', ...key })
  }

  /**
   * Sends one protocol request and waits for its response, so callers can await each step.
   * Called by every method that reads or drives the window.
   *
   * @throws When VS Code reports an error, closes the connection, or stays silent for 5 seconds.
   */
  private async send(
    method: string,
    params: Record<string, unknown>,
  ): Promise<ProtocolResponse> {
    this.lastRequestId += 1
    const requestId = this.lastRequestId
    // Aborting this removes every listener below, whatever the outcome
    const listeners = new AbortController()
    const options = { signal: listeners.signal }
    try {
      const response = await new Promise<ProtocolResponse>(
        (resolve, reject) => {
          this.socket.addEventListener(
            'message',
            (event) => {
              const message: ProtocolResponse = JSON.parse(String(event.data))
              // Skip protocol events and the responses to other requests
              if (message.id === requestId) {
                resolve(message)
              }
            },
            options,
          )
          this.socket.addEventListener(
            'close',
            () => {
              reject(new Error(`${method} failed: the connection closed.`))
            },
            options,
          )
          AbortSignal.timeout(RESPONSE_TIMEOUT_MS).addEventListener(
            'abort',
            () => {
              reject(new Error(`${method} failed: VS Code did not respond.`))
            },
            options,
          )
          this.socket.send(JSON.stringify({ id: requestId, method, params }))
        },
      )
      if (response.error) {
        throw new Error(`${method} failed: ${response.error.message}`)
      }
      return response
    } finally {
      listeners.abort()
    }
  }
}
