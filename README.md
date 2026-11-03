# GPU Benchmark Studio

A GPU benchmark graphics editor built with React 19, TypeScript, Vite, Zod and Remotion, with an optional NestJS + PostgreSQL cloud test library. English UI. All example FPS values are **illustrative, not actual measurements**.

## Cloud test library

See [Neon setup](docs/neon-setup.md) for the step-by-step Ukrainian guide and [backend guide](docs/backend-guide.md) for the code structure, API and database model.

Create a Neon Free project, copy `.env.example` to `.env`, fill in the pooled and direct database URLs, then run `npm run db:migrate` and `npm run backend`. Expand **Cloud test library** in the editor to create video projects, save immutable test versions and reopen their complete chart settings. Each card and metric is also stored separately for future summary slides. **Download video project backup** exports all versions as JSON. Local browser autosave continues independently; saving to Neon is explicit.

The library API runs locally on port 4175. Vite forwards `/api/library` to it and other `/api` routes to the renderer. This single-user API requires authentication before any public deployment. No Neon credentials are included in browser code.

Neon CLI setup is also supported: `neon deploy` writes `.env.local`; the backend reads it before `.env` and accepts `DATABASE_URL_UNPOOLED` for migrations. This checkout has already been connected and migrated. With Vite and the library API running, `npm run check:cloud` verifies real cloud writes and cleans up its own temporary test data.

## Conclusions and slides

Open **Conclusions & slides**, choose a video project and select the exact saved test versions to include. Name the group, choose a metric for each test, arrange the order and set **Tests per slide**. Save the group in Neon to preview it, then use **Export slide PNG** to export each page as a 1920 × 1080 image for your video editor.

Groups support up to 100 test versions and 12 distinct model names. A test version can appear once per group; choose the intended version of each game to avoid repeats. The requested 1–8 tests per slide is reduced automatically when more models need vertical space. Bars are scaled **within each test**; FPS and synthetic scores are labeled individually and never averaged together. Optional percentages compare against the lowest valid measurement in that row; zero baselines omit percentages. Model names are matched without case/extra whitespace, and colors follow the first selected appearance of a model. The base font comes from the first selected chart.

Group edits are saved explicitly, with a revision check that prevents overwriting another tab's changes. Saved test snapshots are immutable, so later editor changes cannot alter an existing group's measurements. Video-project backups include groups and their ordered references (format version 2). This first summary export is static PNG; group video animation and combined performance averages are not included.

After pulling this update on another computer, run `npm run db:migrate` before opening groups. The second migration adds only group tables and does not rewrite existing test results.

## Run on Windows

Use **Node.js 24 LTS** (tested with 24.14.1) and npm. From PowerShell in this repository:

```powershell
npm ci
npm run dev
```

Open `http://127.0.0.1:5173`. In a second terminal, start the optional local video renderer:

```powershell
npm run renderer
```

Keep both terminals open. The renderer watches source changes and restarts automatically; finish an active export before editing application source. The renderer listens only on `127.0.0.1:4174`. Vite proxies `/api` to it; use Vite's default port 5173. PNG export works without the renderer. On small screens, switch between Data, Preview and Settings using the tabs.

```powershell
npm test          # validation, math, layouts, editor interactions
npm run build    # strict TypeScript check and production build
npm run preview  # serve the built app on port 4173
npm run studio   # optional Remotion timeline/editor
```

## Create a graphic

1. Choose **Benchmark mode**: Games for FPS or Synthetic tests for custom scores. Enter the benchmark title; resolution and graphics settings may be empty. Add 1–12 GPUs; 2 or more make a comparison. New GPUs start with empty measurements.
2. In Games, enter Average FPS and optional 1% Low. In Synthetic tests, configure 1–8 metric names and colors, then enter their values in each GPU card. Three metrics are provided initially. Switching modes preserves both sets of values. Choose a status for failed launches, untested or unsupported cards. Existing measurements are retained when changing status, but excluded from chart bars and scale.
3. Choose a preset, metrics, sorting, colors and orientation. Arrow buttons edit manual order. Automatic layout selects Simple/Detailed for up to four GPUs and Ranking above four. Explicit presets control spacing while adapting to the row count.
4. Review the live preview, restart the animation, then export PNG, ProRes MOV or H.264 MP4. Set an initial hold under **Motion → Start pause**; this adds to the configured duration. The paused preview displays the current finished chart; any edit stops playback and refreshes it. Both exports use the same SVG chart; PNG always captures the final frame.
5. Place the asset above gameplay in DaVinci Resolve. The transparency checkbox changes the shared preview/export background. MP4 requires an opaque background; choose MOV for alpha.

The **Notes / source** field controls the exported footer; clear it to hide the text. The illustrative-data checkbox shows a notice in the editor. No benchmark numbers are generated automatically.

Enable **Show FPS difference (%)** (or score difference in synthetic mode) to append gains relative to the minimum valid value for each metric. Baseline values have no percentage suffix; comparisons from zero are omitted. **Show metric legend** controls the legend. **Metric heading** edits the right column heading.

Select a chart font or use **Fonts by chart element** to override individual text groups. Embedded Helvetica faces travel with the SVG. Other system fonts must be installed on the rendering device. Legend text remains white.

Valid edits autosave to browser localStorage after 350 ms. Invalid edits remain visible in the editor but do not overwrite the last valid saved project; fix errors before leaving the page. Storage failures are reported. If existing storage is corrupt, autosave pauses until you explicitly choose to save the current project. Export project JSON for a portable backup. Import validates the complete versioned project before replacing the editor. Reset to sample asks before replacing your current work.

Negative/non-finite FPS, missing Average FPS for tested rows, duplicate IDs and empty labels block export. Missing 1% Low displays `N/A`. Suspicious values and Low greater than Average produce warnings without changing measurements. Display precision never changes the stored measurement. All bars share one zero-based scale, including any larger 1% Low value. Non-tested rows sort after valid measurements in either numeric sorting direction.

## CLI exports

Use **Export project** or **Download CLI render job** to save a versioned JSON document. The latter incorporates the transparent-export checkbox. Examples are included in `examples/`:

```powershell
npm run render -- examples/sample-project.json png --transparent
npm run render -- examples/sample-project.json mov --transparent
npm run render -- examples/dense-overlay.json mov
npm run render -- examples/sample-project.json mp4
npm run render -- "C:\Users\you\Downloads\render-job.json" mov
```

Files are written to the gitignored `exports/` directory with a timestamp and descriptive filename. MOV rendering uses ProRes **4444**, PNG intermediate frames and **yuva444p10le**; no audio track. Video color space is explicitly Rec.709. MP4 uses H.264; **Auto** prefers GPU encoding, **GPU** requires it for MP4, and **CPU** disables it. NVIDIA NVENC was tested on RTX 5080. ProRes encoding on Windows uses CPU even when GPU graphics rendering is selected. Output supports landscape/portrait 1080p, 1440p and 4K. 4K ProRes files can be large; check available disk space. The HTTP renderer serializes jobs and reports progress, errors and a download link. Jobs continue if you close the editor; results remain in `exports/`. Status records are held in memory for the most recent 20 jobs.

Remotion downloads Chromium on first render (internet required); subsequent renders use the cached browser. Its platform package includes FFmpeg/FFprobe, so a separate system FFmpeg install is not necessary. If the browser download is blocked, install a compatible Chromium and set its executable in PowerShell before starting the renderer:

```powershell
$env:REMOTION_BROWSER_EXECUTABLE = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
npm run renderer
```

Chromium availability on an older Windows 10 installation depends on the browser build and installed Windows updates. Browser-launch and codec failures are reported; PNG export in the editor is the fallback. This project was validated on the current host, not on a clean Windows 10 machine.

The production preview also forwards `/api`. If changing ports, update the proxy and allowed host/origin lists in `scripts/server.ts`. Do not expose this local renderer to a public network.

## Verify transparency

To test the actual file rather than the preview, use the included Windows x64 alpha checker. It decodes an RGBA frame with the bundled FFmpeg and requires both transparent background and visible graphic pixels:

```powershell
npm run check:alpha -- '.\exports\your-overlay.mov' 2.5
npm run check:alpha -- '.\exports\your-overlay.png'
```

The stream must report ProRes with profile 4444 (FFprobe can report profile `4`) and an alpha-capable `yuva…` pixel format (decoding may report 12-bit). The checker must report minimum alpha `0`, maximum alpha greater than `0` and `PASS`. Use a timestamp after the entrance finishes; an intentionally empty first frame is not a useful check. Remotion's bundled FFmpeg omits the `alphaextract` filter, so the helper reads decoded RGBA bytes directly. The renderer does not merely place black behind an opaque video.

In Resolve 21, put a checkerboard or gameplay on V1, then the overlay on V2. Confirm the footage is visible around the chart. If necessary, check **Clip Attributes → Alpha Mode** (straight/unmatted). Host-side alpha extraction is covered by verification; direct playback in Resolve remains a manual acceptance check.

## Architecture

- `src/models/`: versioned schemas, types and validation warnings.
- `src/data/`: clearly marked sample and declarative presets.
- `src/components/chart/`: shared SVG header, rows, metric bars, labels and footer; accepts an explicit frame, with no Remotion hooks.
- `src/components/editor/`: data inputs, visual controls and export UI.
- `src/utils/`: common scale/sort/layout/animation math and browser exports.
- `src/state/`: validated local persistence.
- `remotion/`: composition wrapper, frame hook and dynamic output metadata.
- `scripts/`: CLI, bounded local rendering service and shared render implementation.

All direct dependencies are pinned and `package-lock.json` is committed with the source. A Zod override deduplicates Remotion's older Zod 4 dependency to the patched direct version. Keep all Remotion packages on the same version when updating. Review [Remotion licensing](https://www.remotion.dev/license) for your usage.

## Scope and limitations

Implemented: shared preview/still/video rendering, up to 12 GPUs, Games and Synthetic modes, custom metrics and legends, percentages, statuses, sorting/reordering, presets, fonts/colors, deterministic animation with initial hold, PNG/MOV/MP4, JSON and local persistence. 1440p/4K are also available. See [CHANGELOG.md](CHANGELOG.md) for recent changes.

- Dense 10–12 GPU landscape charts show a readability warning. Use portrait or split metrics for phone audiences.
- Model names get an adaptive column and may be compressed when exceptionally long. Header text retains its natural proportions; exceptionally long titles can exceed the header area. Long source notes are shortened with an ellipsis.
- Synthetic bars share a common score scale; percentage baselines are independent per metric. Dense combinations of models and metrics can reduce readability.
- No CSV, multi-game collection/batch export, named custom presets, reusable catalogue, image/logo upload, exit animation, cloud sync or native packaging in this MVP.
- A transparent PNG has no solid canvas background; partial opacity on low-FPS bars/grid lines is intentional. The browser preview uses a checkerboard only outside the exported SVG.
- Render output is verified independently of Resolve; clean Windows 10 setup and direct Resolve 21 import need validation on the target machine.

Rendering settings follow [Remotion's transparent video documentation](https://www.remotion.dev/docs/transparent-videos).
