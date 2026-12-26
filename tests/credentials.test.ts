// Unit tests of the pure credential helpers. Run with `npm test` (node --test, no dependency).
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  authorizationFor,
  basicAuthorization,
  describePublisher,
  isInsecureTransport,
  isValidUsername,
  parseSchemes,
  readAuthCapabilities,
  retryAfterSeconds,
  sessionIssuerName,
  isPublishedBy,
} from '../src/auth/credentials.ts'

describe('parseSchemes', () => {
  it('reads both schemes the server announces', () => {
    assert.deepEqual(parseSchemes('Basic realm="Local Registry", charset="UTF-8", Bearer'), ['basic', 'bearer'])
  })
  it('reads Bearer alone (token-only server)', () => {
    assert.deepEqual(parseSchemes('Bearer'), ['bearer'])
    assert.deepEqual(parseSchemes('Bearer realm="x", error="invalid_token"'), ['bearer'])
  })
  it('ignores scheme names inside quoted values and parameters', () => {
    assert.deepEqual(parseSchemes('Basic realm="Bearer, Basic"'), ['basic'])
    assert.deepEqual(parseSchemes('Negotiate, basic=1'), [])
  })
  it('is empty without a header', () => {
    assert.deepEqual(parseSchemes(null), [])
    assert.deepEqual(parseSchemes(''), [])
  })
})

describe('basicAuthorization', () => {
  it('encodes user:password in base64 (RFC 7617 example)', () => {
    assert.equal(basicAuthorization('Aladdin', 'open sesame'), 'Basic QWxhZGRpbjpvcGVuIHNlc2FtZQ==')
  })
  it('encodes in UTF-8', () => {
    // RFC 7617 §2.1 example: "test" / "123£" with charset="UTF-8".
    assert.equal(basicAuthorization('test', '123£'), 'Basic dGVzdDoxMjPCow==')
    assert.equal(Buffer.from(basicAuthorization('élise', 'mötdepasse').slice(6), 'base64').toString('utf8'), 'élise:mötdepasse')
  })
  it('keeps colons of the password', () => {
    assert.equal(Buffer.from(basicAuthorization('alice', 'a:b').slice(6), 'base64').toString('utf8'), 'alice:a:b')
  })
  it('rejects a user name with a colon or empty', () => {
    assert.equal(isValidUsername('al:ice'), false)
    assert.equal(isValidUsername(''), false)
    assert.equal(isValidUsername('alice'), true)
  })
})

describe('authorizationFor', () => {
  it('builds a Bearer header from a trimmed token', () => {
    assert.equal(authorizationFor({ scheme: 'bearer', token: '  abc  ' }), 'Bearer abc')
  })
})

describe('isInsecureTransport', () => {
  const page = 'http://localhost:3000/'
  it('warns for http on another machine', () => {
    assert.equal(isInsecureTransport('http://registry.corp.example:8077', page), true)
    assert.equal(isInsecureTransport('/api', 'http://192.168.1.20:3000/'), true)
  })
  it('does not warn for https or a local address', () => {
    assert.equal(isInsecureTransport('https://registry.corp.example', page), false)
    assert.equal(isInsecureTransport('http://localhost:8077', page), false)
    assert.equal(isInsecureTransport('http://127.0.0.1:8077', page), false)
    assert.equal(isInsecureTransport('http://[::1]:8077', page), false)
    assert.equal(isInsecureTransport('/api', page), false)
  })
})

describe('describePublisher', () => {
  it('reads a user', () => {
    assert.deepEqual(describePublisher('basic:alice'), { kind: 'user', name: 'alice' })
  })
  it('reads an OAuth2 or OIDC account, cutting on the first two ":" only', () => {
    assert.deepEqual(describePublisher('oauth2:keycloak:15eb5ec7-2bac-4385-a767-1cb88f4b165f'), {
      kind: 'account',
      issuer: 'keycloak',
      subject: '15eb5ec7-2bac-4385-a767-1cb88f4b165f',
    })
    assert.deepEqual(describePublisher('oauth2:gitlab:project_path:platform/app:ref_type:branch:ref:main'), {
      kind: 'account',
      issuer: 'gitlab',
      subject: 'project_path:platform/app:ref_type:branch:ref:main',
    })
    assert.equal(describePublisher('oauth2:keycloak:').kind, 'unknown')
  })
  it('reads a token id', () => {
    assert.deepEqual(describePublisher('e2186dbdb1bb'), { kind: 'token', id: 'e2186dbdb1bb' })
  })
  it('keeps anything else as is', () => {
    assert.deepEqual(describePublisher('basic:'), { kind: 'unknown', value: 'basic:' })
    assert.deepEqual(describePublisher('E2186DBDB1BB'), { kind: 'unknown', value: 'E2186DBDB1BB' })
  })
})

describe('readAuthCapabilities', () => {
  it('reads an enabled session and its schemes', () => {
    assert.deepEqual(readAuthCapabilities({ auth: { schemes: ['basic', 'bearer'], session: true } }), {
      schemes: ['basic', 'bearer'],
      session: true,
      oidc: [],
    })
  })
  it('keeps the header login when the server says nothing (older server)', () => {
    assert.deepEqual(readAuthCapabilities({ uploads: {} }), { schemes: [], session: false, oidc: [] })
    assert.deepEqual(readAuthCapabilities(null), { schemes: [], session: false, oidc: [] })
    assert.deepEqual(readAuthCapabilities('<html>'), { schemes: [], session: false, oidc: [] })
  })
  it('accepts only a true boolean, and only known schemes without duplicates', () => {
    assert.deepEqual(readAuthCapabilities({ auth: { schemes: ['Bearer', 'digest', 'bearer', 3], session: 'true' } }), {
      schemes: ['bearer'],
      session: false,
      oidc: [],
    })
  })
})

describe('retryAfterSeconds', () => {
  it('reads seconds', () => {
    assert.equal(retryAfterSeconds('30'), 30)
  })
  it('reads an HTTP date', () => {
    const now = Date.parse('Tue, 22 Dec 2026 10:00:00 GMT')
    assert.equal(retryAfterSeconds('Tue, 22 Dec 2026 10:00:45 GMT', now), 45)
    assert.equal(retryAfterSeconds('Tue, 22 Dec 2026 09:00:00 GMT', now), 0)
  })
  it('gives null when absent or unreadable', () => {
    assert.equal(retryAfterSeconds(null), null)
    assert.equal(retryAfterSeconds('soon'), null)
  })
})

describe('readAuthCapabilities oidc', () => {
  const provider = { name: 'keycloak', label: 'Keycloak', redirect: true, selfLogin: true, login: '/auth/oidc/keycloak/login' }
  it('reads the issuers of a session server, in order', () => {
    const second = { name: 'dex', label: '', redirect: true, selfLogin: false, login: '/auth/oidc/dex/login' }
    assert.deepEqual(readAuthCapabilities({ auth: { schemes: [], session: true, oidc: [provider, second] } }).oidc, [
      provider,
      { ...second, label: 'dex' },
    ])
  })
  it('offers no issuer without sessions', () => {
    assert.deepEqual(readAuthCapabilities({ auth: { schemes: [], session: false, oidc: [provider] } }).oidc, [])
  })
  it('skips entries whose login path could leave the API, or that offer no way to log in', () => {
    const bad = ['https://evil.example/login', '//evil.example/login', 'auth/oidc/x', '/a/../b', 42].map((login) => ({
      ...provider,
      name: String(login),
      login,
    }))
    const none = { ...provider, name: 'none', redirect: false, selfLogin: false }
    assert.deepEqual(readAuthCapabilities({ auth: { session: true, oidc: [...bad, none, provider, provider] } }).oidc, [provider])
  })
  it('keeps the logout path only when it stays on the API', () => {
    const withLogout = { ...provider, logout: '/auth/oidc/keycloak/logout' }
    assert.deepEqual(readAuthCapabilities({ auth: { session: true, oidc: [withLogout] } }).oidc, [withLogout])
    for (const logout of ['https://evil.example/logout', '//evil.example', '', 7])
      assert.deepEqual(readAuthCapabilities({ auth: { session: true, oidc: [{ ...provider, logout }] } }).oidc, [provider])
  })
})

describe('sessionIssuerName', () => {
  it('reads the issuer of an OIDC subject, splitting on the first two colons only', () => {
    assert.equal(sessionIssuerName('oauth2:keycloak:5f0c9d2e'), 'keycloak')
    assert.equal(sessionIssuerName('oauth2:dex:Cg:x:y'), 'dex')
  })
  it('gives null for any other subject', () => {
    for (const subject of ['basic:alice', 'token:e2186dbdb1bb', 'oauth2:keycloak:', 'oauth2::x', ''])
      assert.equal(sessionIssuerName(subject), null)
  })
})

describe('isPublishedBy', () => {
  it('matches the subject of the caller, or its token id', () => {
    assert.equal(isPublishedBy('oauth2:keycloak:fce6', { subject: 'oauth2:keycloak:fce6' }), true)
    assert.equal(isPublishedBy('basic:alice', { subject: 'basic:alice' }), true)
    assert.equal(isPublishedBy('9973c0d75992', { subject: 'token:9973c0d75992', tokenId: '9973c0d75992' }), true)
  })
  it('does not match someone else, or nothing', () => {
    assert.equal(isPublishedBy('oauth2:keycloak:other', { subject: 'oauth2:keycloak:fce6' }), false)
    assert.equal(isPublishedBy('oauth2:dex:fce6', { subject: 'oauth2:keycloak:fce6' }), false)
    assert.equal(isPublishedBy('', { subject: '', tokenId: '' }), false)
    assert.equal(isPublishedBy('9973c0d75992', { subject: 'basic:alice', tokenId: '' }), false)
  })
})
