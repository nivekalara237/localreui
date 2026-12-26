import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { describe, it } from 'node:test'
import { Sha256 } from '../src/publish/sha256Stream.ts'

const reference = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')

describe('Sha256', () => {
  it('matches the known digests', () => {
    assert.equal(new Sha256().hex(), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')
    assert.equal(
      new Sha256().update(new TextEncoder().encode('abc')).hex(),
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    )
  })
  it('gives the same digest whatever the cut, around the block and padding edges', () => {
    for (const size of [1, 55, 56, 63, 64, 65, 119, 120, 128, 1000, 70_001]) {
      const bytes = new Uint8Array(randomBytes(size))
      for (const cut of [1, 3, 64, 100, 4096]) {
        const hash = new Sha256()
        for (let offset = 0; offset < size; offset += cut) hash.update(bytes.subarray(offset, offset + cut))
        assert.equal(hash.hex(), reference(bytes), `size ${size}, cut ${cut}`)
      }
    }
  })
})
