# Agent Development Guide

## Commands

- **Dev:** `pnpm dev`
- **Test:** `pnpm test` (node's test runner, `src/lib/*.test.ts`)
- **Browser check:** `pnpm smoke [url]` (the page pressed and dragged in headless Chrome, at laptop, large monitor and phone sizes: `scripts/smoke.ts`. Against a running server, `http://localhost:3000` unless given. Before a push that changes the page)
- **Lint:** `pnpm lint`
- **Typecheck:** `pnpm exec tsc --noEmit`
- **The list in the terminal:** `pnpm top`

## Directory Structure

- Data and logic, unit-tested: `src/lib/`
- The page: `src/app/`
- Vendored glass kit, copied verbatim, not to be edited: `src/components/liquid-glass/`

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
