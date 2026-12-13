export interface SemVer {
  major: number
  minor: number
  patch: number
  pre: string[] | null
}

const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/

export function parseSemver(value: string): SemVer | null {
  const match = SEMVER.exec(value)
  if (!match || match[1] === undefined || match[2] === undefined || match[3] === undefined) return null
  const pre = match[4] ? match[4].split('.') : null
  if (pre?.some((part) => /^0\d+$/.test(part))) return null
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    pre,
  }
}

/** Positive when `left` is a newer semver than `right`. */
export function compareSemver(left: string, right: string): number {
  const newer = parseSemver(left)
  const older = parseSemver(right)
  if (!newer || !older) throw new Error(`Invalid semver: ${!newer ? left : right}`)
  if (newer.major !== older.major) return newer.major > older.major ? 1 : -1
  if (newer.minor !== older.minor) return newer.minor > older.minor ? 1 : -1
  if (newer.patch !== older.patch) return newer.patch > older.patch ? 1 : -1
  if (newer.pre === null && older.pre === null) return 0
  if (newer.pre === null) return 1
  if (older.pre === null) return -1
  const length = Math.max(newer.pre.length, older.pre.length)
  for (let index = 0; index < length; index += 1) {
    const leftPart = newer.pre[index]
    const rightPart = older.pre[index]
    if (leftPart === undefined) return -1
    if (rightPart === undefined) return 1
    const leftNumeric = /^[0-9]+$/.test(leftPart)
    const rightNumeric = /^[0-9]+$/.test(rightPart)
    if (leftNumeric && rightNumeric) {
      const diff = Number(leftPart) - Number(rightPart)
      if (diff !== 0) return diff > 0 ? 1 : -1
      continue
    }
    if (leftNumeric !== rightNumeric) return leftNumeric ? -1 : 1
    if (leftPart !== rightPart) return leftPart > rightPart ? 1 : -1
  }
  return 0
}
