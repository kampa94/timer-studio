# Instructions for coding agents

## Version

Every pull request must bump `version` in `package.json` and in `package-lock.json`.

The value must be a semver strictly greater than the version on `main`.

- New feature: bump the minor version (`1.0.0` → `1.1.0`).
- Fix: bump the patch version (`1.1.0` → `1.1.1`).

Also update `src/version.test.ts`, which expects the current version. Do not open a pull request without this bump. `.github/workflows/version-bump.yml` fails the PR when the head version is not greater than `main`.
