import { describe, expect, it } from 'vitest'
import { compareSemver, parseSemver } from './semver'

describe('semver', () => {
  it('orders releases and prereleases', () => {
    expect(compareSemver('1.1.0', '1.0.0')).toBe(1)
    expect(compareSemver('1.0.1', '1.0.0')).toBe(1)
    expect(compareSemver('2.0.0', '1.9.9')).toBe(1)
    expect(compareSemver('1.0.0', '1.0.0')).toBe(0)
    expect(compareSemver('1.0.0', '1.0.1')).toBe(-1)
    expect(compareSemver('1.1.0', '1.1.0-beta')).toBe(1)
    expect(compareSemver('1.0.0-alpha', '1.0.0-alpha.1')).toBe(-1)
    expect(compareSemver('1.0.0-alpha.2', '1.0.0-alpha.10')).toBe(-1)
    expect(compareSemver('1.0.0-alpha.1', '1.0.0-alpha.beta')).toBe(-1)
    expect(compareSemver('1.0.0+build.1', '1.0.0+build.2')).toBe(0)
  })

  it('rejects versions that are not semver', () => {
    expect(parseSemver('1.0')).toBeNull()
    expect(parseSemver('01.0.0')).toBeNull()
    expect(parseSemver('1.0.0-01')).toBeNull()
    expect(() => compareSemver('1.1.0', 'latest')).toThrow(/Invalid semver/)
  })
})
