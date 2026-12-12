import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  parseEnvFile,
  resolveDevConfig,
  serializeEnvFile,
  TOKEN_MIN_LENGTH,
} from '../../scripts/dev-config.mjs'

function token(seed) {
  return seed.repeat(TOKEN_MIN_LENGTH)
}

describe('development environment configuration', () => {
  it('parses and serializes simple KEY=value files without exposing comments', () => {
    const values = parseEnvFile(
      '# local only\nRELATIX_TOKEN=abc\nRELATIX_PORT="5174"\nOTHER=keep\n',
    )
    assert.deepEqual(values, {
      RELATIX_TOKEN: 'abc',
      RELATIX_PORT: '5174',
      OTHER: 'keep',
    })
    assert.equal(serializeEnvFile(values), 'RELATIX_TOKEN=abc\nRELATIX_PORT=5174\nOTHER=keep\n')
  })

  it('generates and persists secure values when the file is missing', () => {
    const generated = token('g')
    const config = resolveDevConfig({
      environment: {},
      fileContents: '',
      generatedPort: 5175,
      generateToken: () => generated,
    })

    assert.equal(config.token, generated)
    assert.equal(config.port, 5175)
    assert.equal(config.generatedToken, true)
    assert.equal(config.generatedPort, true)
    assert.equal(config.persistChanged, true)
    assert.match(config.persistedValues.RELATIX_TOKEN, /^g+$/)
  })

  it('preserves existing valid token and port', () => {
    const existing = token('e')
    const config = resolveDevConfig({
      environment: {},
      fileContents: `RELATIX_TOKEN=${existing}\nRELATIX_PORT=61234\n`,
      generatedPort: 5175,
      generateToken: () => token('n'),
    })

    assert.equal(config.token, existing)
    assert.equal(config.port, 61234)
    assert.equal(config.generatedToken, false)
    assert.equal(config.generatedPort, false)
    assert.equal(config.persistChanged, false)
  })

  it('replaces invalid file values but never a valid file token', () => {
    const generated = token('r')
    const config = resolveDevConfig({
      environment: {},
      fileContents: 'RELATIX_TOKEN=short\nRELATIX_PORT=99999\n',
      generatedPort: 5176,
      generateToken: () => generated,
    })

    assert.equal(config.token, generated)
    assert.equal(config.port, 5176)
    assert.equal(config.persistedValues.RELATIX_TOKEN, generated)
    assert.equal(config.persistedValues.RELATIX_PORT, '5176')
  })

  it('uses valid shell environment values without overwriting a valid file token', () => {
    const fileToken = token('f')
    const envToken = token('v')
    const config = resolveDevConfig({
      environment: { RELATIX_TOKEN: envToken, RELATIX_PORT: '62001' },
      fileContents: `RELATIX_TOKEN=${fileToken}\nRELATIX_PORT=61000\n`,
      generatedPort: 5177,
      generateToken: () => token('n'),
    })

    assert.equal(config.token, envToken)
    assert.equal(config.port, 62001)
    assert.equal(config.persistedValues.RELATIX_TOKEN, fileToken)
    assert.equal(config.persistedValues.RELATIX_PORT, '61000')
    assert.equal(config.persistChanged, false)
  })

  it('rejects invalid shell environment values', () => {
    assert.throws(
      () => resolveDevConfig({ environment: { RELATIX_TOKEN: 'short' }, fileContents: '' }),
      /RELATIX_TOKEN/,
    )
    assert.throws(
      () =>
        resolveDevConfig({
          environment: { RELATIX_PORT: 'not-a-port' },
          fileContents: `RELATIX_TOKEN=${token('v')}\n`,
        }),
      /RELATIX_PORT/,
    )
  })
})
