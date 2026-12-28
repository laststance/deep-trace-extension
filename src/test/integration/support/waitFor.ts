const POLL_INTERVAL_MS = 50
const WAIT_TIMEOUT_MS = 10_000

/**
 * Repeats an assertion until it passes, because VS Code redraws the editor in several steps
 * and exposes no event for a finished redraw.
 * Called by {@link WorkbenchPage} and the integration tests.
 *
 * @param attempt - Throws while the expected state is not reached yet.
 * @returns The value of the first attempt that does not throw.
 * @throws The error of the last attempt when the state is not reached within 10 seconds.
 * @example await waitFor(() => assert.equal(document.lineAt(0).text, 'receive order'))
 */
export async function waitFor<Result>(
  attempt: () => Promise<Result> | Result,
): Promise<Result> {
  const deadline = Date.now() + WAIT_TIMEOUT_MS

  // Retry until an attempt passes or the deadline does
  for (;;) {
    try {
      return await attempt()
    } catch (error: unknown) {
      if (Date.now() >= deadline) {
        throw error
      }
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS))
  }
}
