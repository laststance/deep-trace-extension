import { once } from 'node:events'
import { createServer } from 'node:net'

import { defineConfig } from '@vscode/test-cli'

/**
 * Reserves an unused port so a run never attaches to another Chromium process.
 * Called once per `pnpm test:integration`, before VS Code starts.
 *
 * @example await findFreePort() // 51234
 */
async function findFreePort() {
  const server = createServer().listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address()
  server.close()
  await once(server, 'close')
  return port
}

const remoteDebuggingPort = String(await findFreePort())

/**
 * Runs the compiled integration tests inside a real VS Code window.
 * The debugging port lets them press real keys and read the rendered editor.
 */
export default defineConfig({
  files: 'out/test/integration/**/*.test.js',
  version: 'stable',
  workspaceFolder: 'src/test/integration/workspace',
  launchArgs: [`--remote-debugging-port=${remoteDebuggingPort}`],
  env: { DEEP_TRACE_REMOTE_DEBUGGING_PORT: remoteDebuggingPort },
  mocha: { ui: 'tdd', timeout: 30_000 },
})
