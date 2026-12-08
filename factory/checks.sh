#!/usr/bin/env bash
# The repo's checks. Exit 0 only when the branch is fit to review.
#
# The gate runs this script from the main checkout with the job's worktree as
# the working directory. Keep it fast, deterministic and non-interactive: no
# watch modes, no prompts, nothing that rewrites files.
#
# Mirrors .github/workflows/web-ci.yml (version sync, build, installer tests,
# installer lint). Left out on purpose: Playwright E2E (needs browsers, runs in
# GitHub CI on the PR) and firmware builds (`pio run`, needs PlatformIO).
set -euo pipefail

# A fresh worktree has no node_modules. --frozen-lockfile never edits pnpm-lock.yaml.
pnpm install --frozen-lockfile

node scripts/check-version-sync.mjs

# Includes the installer's `prebuild` (docs:components) and each package's tsc typecheck.
pnpm -r --filter "./web/**" --if-present run build

# The prebuild above regenerates web/installer/docs/COMPONENTS.md with a fresh
# "Generated on <timestamp>" footer. Undo that side effect so checks leave the
# worktree clean (a dirty tree blocks the factory's later steps).
git checkout HEAD -- web/installer/docs/COMPONENTS.md

pnpm --filter @ttnleipzig/regenfass-installer test:run

# tsc --noEmit + markdownlint
pnpm --filter @ttnleipzig/regenfass-installer lint
