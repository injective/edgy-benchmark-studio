# Changelog

## Conclusion groups and slides — 2026-11-03

- Added named cloud conclusion groups with ordered references to exact saved test versions and a selectable game/synthetic metric for each row.
- Added Conclusions & slides workspace, automatic pagination, optional percentage comparisons, consistent per-model colors, white legends and 1920 × 1080 PNG slide export using the same SVG as the preview.
- Added group revision checks, same-video/metric validation and group data in format-v2 video-project backups. Existing saved measurements remain unchanged.
- Added and tested an additive migration on a temporary Neon branch before applying it to production. Added backend/UI/layout tests and real cloud checks for group create/read/update, stale revisions and backups.

## Cloud library — 2026-11-03

- Added a local NestJS API with PostgreSQL/Drizzle persistence, Neon environment configuration, versioned SQL migrations and sanitized connection errors.
- Added video projects and immutable saved test versions. Each snapshot restores the complete chart configuration; individual device results and game/synthetic metrics are independently queryable with separate resolution and graphics-settings fields.
- Added the Cloud test library editor panel for creating video projects, saving/opening versions, searching saved tests and downloading a complete video-project JSON backup.
- Preserved local autosave and local GPU rendering. Cloud saves are explicit; summary-slide generation is a later feature.
- Added readable formatting, a Ukrainian Neon setup guide and a backend learning guide. Added PostgreSQL integration tests and library UI tests.
- Connected the created Neon project through CLI-managed `neon.ts` / ignored `.neon` context, with `.env.local` support and both direct-connection variable names. Applied migrations and verified real cloud save/restore with a reusable, self-cleaning `check:cloud` script.

## 2026-11-03

### Added

- Games and synthetic benchmark modes. Synthetic charts support 1–8 named, colored metrics per model, editable legends, missing results, sorting by the first metric and independent percentage comparisons.
- Optional percentage gains relative to the lowest measured result for each metric. Baseline models show only their value; zero baselines do not produce percentages.
- Helvetica and Helvetica Neue faces, including Light, italic, condensed and Cyrillic variants, embedded in the SVG for consistent preview and export. Separate font selectors for the channel, title, test details, column headings, model names and legend.
- GPU color presets and locally saved custom colors; configurable metric heading, optional legend and editable source footer.
- Adjustable initial hold of 0–10 seconds, defaulting to one second, added to the video duration.
- MP4/H.264 export and Auto/GPU/CPU rendering controls. NVIDIA NVENC can encode MP4; ProRes 4444 encoding remains on CPU on Windows.

### Changed

- Museum-inspired yellow, green and black editor and chart styling. Chart canvas and header use square corners; the previous Acme style and pre-museum source snapshots are retained.
- Chart width adapts to model names with a common bar origin. Header text keeps natural font proportions and is no longer truncated by a fixed character count.
- Resolution and graphics settings may be empty; their separator appears only when both are populated.
- The chart channel label is `https://www.youtube.com/@edgy.channel`.

### Fixed

- Paused previews update immediately after edits, including colors and font changes. Editing during playback returns to the current completed chart.
- Export transparency follows the preview setting. MP4 prevents transparent output.
- Video export explicitly uses Rec.709 and rebuilds the composition for every job. The local renderer watches source changes so old schemas do not discard new settings.
- Source notes control the exported footer even for illustrative projects; an empty source hides the footer.

### Verification

- `npm test`: 53 passing tests covering validation, chart math, editor interactions, synthetic metrics and preview updates.
- `npm run build`: TypeScript validation and production build pass.
- Real exports checked during development: GPU-required MP4 on RTX 5080, decoded Rec.709 color samples, Helvetica Light PNG, percentage labels in an API-rendered MP4 and a two-model, three-metric synthetic PNG.
