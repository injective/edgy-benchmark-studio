# Verification record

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
