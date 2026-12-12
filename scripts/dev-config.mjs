import { randomBytes } from 'node:crypto'

export const DEV_ENV_FILE = '.env.development.local'
export const TOKEN_MIN_LENGTH = 32

export function parseEnvFile(content = '') {
  const values = {}
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) {
      continue
    }

    const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)=(.*)$/.exec(line)
    if (!match) {
      continue
    }

    const key = match[1]
    let value = match[2]
    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1)
    }
    values[key] = value
  }
  return values
}

export function serializeEnvFile(values) {
  const lines = Object.entries(values).map(([key, value]) => `${key}=${value}`)
  return `${lines.join('\n')}\n`
}

export function isValidToken(value) {
  return (
    typeof value === 'string' &&
    value.length >= TOKEN_MIN_LENGTH &&
    !/[\s\u0000-\u001f\u007f]/.test(value)
  )
}

export function isValidPort(value) {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value >= 1 && value <= 65535
  }
  if (typeof value !== 'string' || !/^\d{1,5}$/.test(value)) {
    return false
  }
  return isValidPort(Number(value))
}

function normalizePort(value) {
  return typeof value === 'number' ? value : Number(value)
}

export function resolveDevConfig({
  environment = process.env,
  fileContents = '',
  generatedPort = 5173,
  generateToken = () => randomBytes(32).toString('hex'),
} = {}) {
  const parsed = parseEnvFile(fileContents)
  const persisted = { ...parsed }
  const envToken = environment.RELATIX_TOKEN
  const fileToken = parsed.RELATIX_TOKEN

  let token
  let generatedToken = false
  if (envToken !== undefined) {
    if (!isValidToken(envToken)) {
      throw new Error(
        'RELATIX_TOKEN in the shell environment is invalid; it must be at least 32 characters with no whitespace.',
      )
    }
    token = envToken
    if (!isValidToken(persisted.RELATIX_TOKEN)) {
      persisted.RELATIX_TOKEN = token
    }
  } else if (isValidToken(fileToken)) {
    token = fileToken
  } else {
    token = generateToken()
    if (!isValidToken(token)) {
      throw new Error('Unable to generate a valid Relatix development token.')
    }
    persisted.RELATIX_TOKEN = token
    generatedToken = true
  }

  const envPort = environment.RELATIX_PORT
  const filePort = parsed.RELATIX_PORT

  let port
  let generatedPortValue = false
  if (envPort !== undefined) {
    if (!isValidPort(envPort)) {
      throw new Error('RELATIX_PORT in the shell environment must be an integer from 1 to 65535.')
    }
    port = normalizePort(envPort)
    if (!isValidPort(persisted.RELATIX_PORT)) {
      persisted.RELATIX_PORT = String(port)
    }
  } else if (isValidPort(filePort)) {
    port = normalizePort(filePort)
  } else {
    if (!isValidPort(generatedPort)) {
      throw new Error('Unable to allocate a valid Relatix development port.')
    }
    port = normalizePort(generatedPort)
    persisted.RELATIX_PORT = String(port)
    generatedPortValue = true
  }

  const persistChanged = JSON.stringify(persisted) !== JSON.stringify(parsed)

  return {
    token,
    port,
    persistedValues: persisted,
    persistChanged,
    generatedToken,
    generatedPort: generatedPortValue,
  }
}
