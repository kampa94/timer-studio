import { execFileSync } from 'node:child_process'
import { compareSemver } from '../src/domain/semver.ts'

function readVersion(ref: string): string {
  const text = execFileSync('git', ['show', `${ref}:package.json`], { encoding: 'utf8' })
  const parsed = JSON.parse(text) as { version?: unknown }
  if (typeof parsed.version !== 'string') throw new Error(`package.json at ${ref} has no version`)
  return parsed.version
}

const baseRef = process.argv[2]
const headRef = process.argv[3]
if (!baseRef || !headRef) {
  console.error('Usage: node scripts/check-version-bump.ts <base-ref> <head-ref>')
  process.exit(2)
}

try {
  const base = readVersion(baseRef)
  const head = readVersion(headRef)
  if (compareSemver(head, base) <= 0) {
    console.error(`Version ${head} must be strictly greater than ${base} on main.`)
    process.exit(1)
  }
  console.log(`${head} > ${base}`)
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exit(1)
}
