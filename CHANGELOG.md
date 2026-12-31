# Changelog

## AI 3D Studio foundation — 2026-12-29

- FPS from video: upload a recording with an FPS overlay, mark the counter on a frame and get the average, range and (if the overlay shows it) 1% low. Needs FFmpeg and Tesseract.
- Add the `/ai-studio` workspace, a local database profile, migration 0004, a durable job queue with leases, a demo worker and local artifact storage.
- Add the editable GPU Blender template with preview stills, `.blend` / `.glb` export and turntable or exploded-view MP4.
- Add reference photos and a local vision-model proposal for the card description.
- Add custom fan positions, shroud lettering, rounded corners, swept blades, brighter lighting and an XFX dual-fan preset.
- Show only the newest AI Studio job; earlier ones are in a collapsed history list.
- Add a Transcripts workspace: a YouTube link becomes text from the author's subtitles or local TinyASR recognition, saved to the database and/or files. Run `npm run transcribe:setup` once.
- Fix the renderer failing to start when `dist/` exists.

## Square corners throughout the studio — 2026-12-03

- Remove rounded corners from panels, buttons, fields, dialogs, badges, palettes and mobile layouts. Use square native slider handles and color swatches.
- Remove SVG rectangle radii from benchmark bars, legends and header accents so PNG and video match the square-corner preview.

## Focused export panel and chart settings dialog — 2026-12-03

- Keep Export graphics in the benchmark sidebar and move design controls into a wide, categorized Chart settings dialog with a live preview.
- Size the dialog to 90% of the viewport width, capped at 1920px.
- Add responsive category navigation, native modal keyboard/focus behavior, Escape/backdrop closing and immediate updates using the existing project state and autosave.
- Rename the mobile settings panel to Export and add regression coverage for live editing, category switching, closing and focus restoration.


## Summary percentage defaults — 2026-11-10

- Enable percentage comparisons by default for new summary groups while preserving the checkbox and existing saved preferences. Each metric compares against its own lowest valid result; the baseline has no percentage suffix.

## Six tests per conclusion slide — 2026-11-10

- Fit six tests for two cards on one slide, including grouped triple metrics, with a shorter header and adaptive spacing.
- Keep complete programs together and share the layout between preview, PNG and video. New groups default to six tests per slide.
- Keep all program titles at the same font size without stretching, wrap long names onto two lines, and reserve each test's minimum readable height. Widen the title area to leave a 6px gap before the chart.
- Verified the saved six-test synthetic summary through the video composition and added pagination/bar-boundary coverage.


## Separate PC hardware and visual presets — 2026-11-03

- Split the PC workspace into independent hardware and visual cloud libraries with separate names, saves, copies and revision checks.
- Switching designs preserves hardware; switching configurations preserves appearance. Empty visual templates remain supported.
- Added a versioned migration that retains original combined presets, copies appearance without hardware values, and imports nonempty hardware configurations separately. Existing local slide drafts remain usable.
- Added migration, payload isolation and cross-library editing tests; updated the cloud verification command and README.


## PC design variants — 2026-11-03

- Added Hardware Manifest: a header-free composition with a colored side panel, large type, numbered hardware list and staggered horizontal reveal.
- Added a persistent layout selector and backward compatibility for existing Museum Grid presets. Empty designs can be saved as reusable cloud templates.
- Saved the user's current seven-component design as Museum Grid and a separate Hardware Manifest variant. Verified both PNG layouts and the new video composition.

## PC configuration workspace — 2026-11-03

- Added `/pc-config` with a dedicated editable hardware slide, 1–12 reorderable components, visibility, per-component colors, title / label / value fonts, editable slide text and museum palette controls. Added browser history navigation for all three workspaces.
- Added explicit Neon preset create / reopen / edit / save-as-new flows, local draft persistence, JSON backup and revision conflict protection. Stored the complete hardware and visual document together in a new `pc_presets` table.
- Added a shared SVG / Remotion composition, staggered or fade animation, static PNG and MP4 / ProRes MOV export with resolution, frame rate, pause, duration and rendering-device controls.
- Tested the generated Drizzle migration and preset operations on a temporary Neon branch before production. Verified the production API end to end and real PNG / GPU video output; removed verification records and the temporary branch.
- Added model, SVG parity, database, editing, draft restoration and direct-route tests, plus the reusable `check:pc-presets` command.

## Grouped summary metrics — 2026-11-03

- Display All metrics as one program block, grouping all labeled metric bars under each graphics card. Preserve independent metric scales and percentage baselines.
- Allocate block height by device and metric count and keep each program on one slide in preview, PNG and video.
- Corrected the user's Geekbench 7 Vulkan comparison with a synthetic saved version and updated Summary references, preserving the original historical snapshot and scores.

## Summary preview visibility — 2026-11-03

- Keep the summary chart visible and update it immediately when changing metrics, titles, rows per slide or selected tests. Load selected snapshots for new drafts without requiring a cloud save.
- Restore the last opened video project and saved group after reloading the browser tab. Show unsaved changes explicitly and stop animation when the chart changes.
- Added regression tests for live preview, failed saves and restoring the selected group.

## All metrics in summary slides — 2026-11-03

- Added **All metrics** for each selected conclusion test, including all three Geekbench AI scores. Each metric is a labeled row with independent scaling and percentage comparisons in PNG, animated preview and video.
- Expanded metrics before pagination and preserved the selection in cloud groups and backups. Existing groups remain compatible; no database migration is needed.
- Added PostgreSQL save/restore, selection UI, three-metric chart and video pagination tests.

## Summary image and video exports — 2026-11-03

- Added animated MP4 / ProRes MOV exports for the current conclusion slide or all slides in order, using the same chart and per-test percentages as PNG and preview.
- Added animation preview, 1080p / 1440p / 4K output, 30 / 60 FPS, per-slide duration, initial pause and Auto / GPU / CPU controls. PNG now follows the selected output resolution.
- Reused the individual-test renderer and job queue, with validated summary snapshots, progress and download links. Fixed renderer bundling of shared TypeScript models that use Node-compatible .js imports.
- Added validation, timing, final-frame parity and export-control tests. No database migration is required.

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
