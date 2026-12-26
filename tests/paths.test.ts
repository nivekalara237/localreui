// Unit tests of the login path helpers. Run with `npm test` (node --test, no dependency).
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  currentReturnPath,
  MAX_RETURN_PATH,
  readLoginError,
  readLogoutOutcome,
  safeReturnPath,
  withoutLoginParameters,
} from '../src/auth/paths.ts'

describe('safeReturnPath', () => {
  it('keeps a path of the interface with its query and fragment', () => {
    assert.equal(safeReturnPath('/products/auth-gateway?tab=1#install'), '/products/auth-gateway?tab=1#install')
  })
  it('refuses anything that could leave the site', () => {
    for (const value of ['//evil.example/x', '/\\evil.example', 'https://evil.example', 'evil', '', null, undefined])
      assert.equal(safeReturnPath(value), '/')
  })
  it('never returns to the login page itself', () => {
    assert.equal(safeReturnPath('/login?next=/x'), '/')
  })
  it('refuses control characters and paths longer than the server accepts', () => {
    assert.equal(safeReturnPath('/a\nb'), '/')
    assert.equal(safeReturnPath(`/${'a'.repeat(MAX_RETURN_PATH)}`), '/')
  })
})

describe('currentReturnPath', () => {
  it('removes the base path and the login parameters', () => {
    const location = { pathname: '/ui/products/x', search: '?login_error=denied&q=1', hash: '#top' }
    assert.equal(currentReturnPath(location, '/ui'), '/products/x?q=1#top')
  })
  it('gives "/" for the root of the interface', () => {
    assert.equal(currentReturnPath({ pathname: '/ui', search: '', hash: '' }, '/ui'), '/')
    assert.equal(currentReturnPath({ pathname: '/', search: '', hash: '' }, ''), '/')
  })
  it('does not cut a path that only starts like the base path', () => {
    assert.equal(currentReturnPath({ pathname: '/uix/a', search: '', hash: '' }, '/ui'), '/uix/a')
  })
})

describe('login parameters', () => {
  it('reads the known codes, and an unknown one as failed', () => {
    assert.equal(readLoginError('?login_error=denied'), 'denied')
    assert.equal(readLoginError('?login_error=expired'), 'expired')
    assert.equal(readLoginError('?login_error=<script>'), 'failed')
    assert.equal(readLoginError('?q=1'), null)
  })
  it('removes them from a query', () => {
    assert.equal(withoutLoginParameters('?login_error=failed'), '')
    assert.equal(withoutLoginParameters('?a=1&next=%2Fx&b=2'), '?a=1&b=2')
    assert.equal(withoutLoginParameters('?logout=done&a=1&logout_error=failed'), '?a=1')
  })
})

describe('logout parameters', () => {
  it('reads the outcome of a logout at the issuer', () => {
    assert.equal(readLogoutOutcome('?logout=done'), 'done')
    assert.equal(readLogoutOutcome('?logout_error=failed'), 'failed')
    assert.equal(readLogoutOutcome('?logout_error=other'), 'failed')
    assert.equal(readLogoutOutcome('?logout=other'), null)
    assert.equal(readLogoutOutcome('?q=1'), null)
  })
})
