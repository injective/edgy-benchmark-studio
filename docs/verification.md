# Verification record

## Conclusion groups — 3 November 2026

- `npm test`: 69 passing tests across 9 files, including exact-version references, metric validation, cross-project rejection, duplicate prevention, stale-revision protection, backup inclusion, per-row percentages, missing values, pagination and summary UI save/open flows.
- `npm run build` and `npm run backend:build` pass. The existing embedded-font large-bundle warning remains.
- Migration 0001 adds two tables only. Applied successfully to the temporary `codex-conclusion-groups` Neon branch, then to production. The local production connection and existing test data were preserved.
- `npm run check:cloud` passes all checks against the running Vite → NestJS → Neon pipeline, now including conclusion group create/read/update, slide order, chosen metrics, version pinning, stale-revision rejection and format-v2 backups. Temporary test data are cleaned up.
- Browser verification opened an illustrative seven-test group as three slides. Exported the first slide through the real UI; decoded PNG dimensions are 1920 × 1080 (170,486 bytes). Inspected labels, white legends, per-model colors and percentage suffixes. The illustrative dataset was removed afterward; the exported example remains in ignored `exports/`.

## Cloud library — 3 November 2026

- `npm test`: 61 passing tests across 7 files. New integration tests apply the SQL migration in PGlite and verify separate device measurements, game/synthetic metrics, complete snapshots, immutable versions, query filters, backups and transaction rollback on a simulated metric-write failure.
- UI tests cover saving the entire editor, restoring original fonts/colors, missing Neon configuration, reconnecting, invalid inputs and failed saves.
- `npm run backend:build` and `npm run build` pass. The existing embedded-font bundle warning remains.
- Started the compiled NestJS server. Without credentials, `/api/library/status` returns `{ configured: false, ready: false }`; foreign origins return 403 and malformed saves return 400.
- Browser check: the Cloud test library expands in the existing editor, displays the missing-configuration instructions and reconnect button, and leaves the chart preview intact.
- Initial checks did not have credentials. Subsequently connected the owner's Neon project `still-wildflower-99324815`, branch `production`, with the CLI. The deployment plan required no service changes; deploy pulled the server-only variables into ignored `.env.local`.
- `npm run db:migrate`: `Database migrations applied successfully.`
- `npm run check:cloud`: all six checks pass through the running Vite proxy and NestJS API against Neon: readiness, game snapshot round-trip, immutable versions, per-card/synthetic metrics and numeric precision, full backup, and scoped temporary-data cleanup. Existing user results were not modified.
- PostgreSQL emits a driver warning about future TLS mode semantics; the current connection verifies certificates and the checks succeed. No credentials were printed or committed.

## 3 November 2026

- `npm test`: 53 passing tests in 5 files, including synthetic-mode switching and data retention, custom legends, per-element fonts, live color updates, percentage baselines, optional fields and initial hold timing at 30/60 FPS.
- `npm run build`: TypeScript and Vite pass. The main bundle includes the embedded Helvetica font collection and produces Vite's large-chunk warning.
- Development export checks included a GPU-required NVENC MP4 on RTX 5080, Rec.709 metadata with exact decoded yellow/green/black samples, an embedded Helvetica Light PNG, percentage labels verified in a frame decoded from API-exported MP4, and a two-model synthetic PNG with three named metrics per model.
- Generated media remain in ignored `exports/`; none are included in the source commit.

## Original MVP verification

Validated on the development host on 30 October 2026 (Europe/Kyiv), Node.js 24.14.1.

- `npm run build`: strict TypeScript and Vite production build pass. Vite reports a large primary chunk due to the interactive player; PNG's server-side SVG serializer is loaded on demand.
- `npm test`: 36 tests pass across measurement validation, source precision, import/export round trips, sorting, deterministic motion, 1/2/4/10/12-GPU SVG layouts in both orientations, equal bars, missing/failed values, editor operations, persistence failures and bounded Windows filenames.
- Dependency install audit: zero known vulnerabilities after deduplicating Zod to 4.6.7. Versions are pinned and the lockfile is included.
- Browser: narrow layout with panel tabs and desktop 1440×1000 three-panel layout visually checked. Portrait preview checked. No application console errors observed (Remotion emits its licensing reminder).
- Browser PNG button: downloaded an actual 1920×1080 RGBA PNG. Decoded alpha check found both alpha 0 and alpha 255 pixels, with over 1.8 million fully transparent background pixels.
- CLI dense video: rendered 12 GPUs with both metrics, grow animation, 3 seconds / 30 FPS, 90 frames, 1920×1080. FFprobe reports ProRes profile 4 (4444), decoded `yuva444p12le`; RGBA check found alpha range 0–255 and both background/graphic pixels. Final frame visually inspected.
- Editor MOV button: local API accepted job, reported progress, completed export and displayed the file download link. Portrait output was 1080×1920.
- No direct DaVinci Resolve 21 import or clean Windows 10 installation test was performed. Follow README's Resolve layering check on the target machine.

Generated verification files are local-only in the gitignored `exports/` directory. Sample values in all checks are illustrative, not measurements.
