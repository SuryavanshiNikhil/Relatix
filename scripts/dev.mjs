import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const backendPython = path.join(root, 'backend', '.venv', 'Scripts', 'python.exe')

if (!existsSync(backendPython)) {
  console.error('Backend virtual environment is missing.')
  console.error('Run: py -3.13 -m venv backend\\.venv')
  console.error(
    'Then: backend\\.venv\\Scripts\\python.exe -m pip install -r backend\\requirements.lock',
  )
  process.exit(1)
}

const electronViteCli = path.join(
  root,
  'node_modules',
  'electron-vite',
  'bin',
  'electron-vite.js',
)

const child = spawn(process.execPath, [electronViteCli, 'dev'], {
  cwd: root,
  stdio: 'inherit',
  windowsHide: true,
})

child.on('exit', (code) => {
  process.exit(code ?? 0)
})
