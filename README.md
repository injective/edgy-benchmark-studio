# GPU Benchmark Studio

A GPU benchmark graphics editor built with React 19, TypeScript, Vite, Zod and Remotion, with an optional NestJS + PostgreSQL cloud test library. English UI. All example FPS values are **illustrative, not actual measurements**.

## Cloud test library

See [Neon setup](docs/neon-setup.md) for the step-by-step Ukrainian guide and [backend guide](docs/backend-guide.md) for the code structure, API and database model.

Create a Neon Free project, copy `.env.example` to `.env`, fill in the pooled and direct database URLs, then run `npm run db:migrate` and `npm run backend`. Expand **Cloud test library** in the editor to create video projects, save immutable test versions and reopen their complete chart settings. Each card and metric is also stored separately for future summary slides. **Download video project backup** exports all versions as JSON. Local browser autosave continues independently; saving to Neon is explicit.

The library API runs locally on port 4175. Vite forwards `/api/library` to it and other `/api` routes to the renderer. This single-user API requires authentication before any public deployment. No Neon credentials are included in browser code.

Neon CLI setup is also supported: `neon deploy` writes `.env.local`; the backend reads it before `.env` and accepts `DATABASE_URL_UNPOOLED` for migrations. This checkout has already been connected and migrated. With Vite and the library API running, `npm run check:cloud` verifies real cloud writes and cleans up its own temporary test data.

## AI 3D Studio (local prototype)

Needs a local PostgreSQL on `127.0.0.1:5432`. Run `npm run ai:setup` once (creates `.env.local-ai`, the `edgy_local` database and its tables), then `npm run start:local-ai` and open [AI 3D Studio](http://127.0.0.1:5173/ai-studio). This profile never reads the Neon settings, so the test library is empty while it runs. With plain `npm start` the AI workspace is disabled. Edit the card description (JSON, millimetres), choose **Build preview**, check the four views, then **Render video from this preview** for a 10-second 720p MP4 (`animation.type`: `turntable` or `exploded`). Needs Blender (`BLENDER_BIN` overrides the macOS path) and `ffmpeg`. The card is a generic illustrative template, not a specific product.

Optionally add up to 8 JPEG or PNG photos and press **Describe from photos**: a local Ollama model (`AI_MODEL`, default `muse-glimmer:30b-mlx`) proposes fan count and colors. Millimetres are never measured from photos; check them by hand.

## Chart settings and export

The benchmark editor keeps **Export graphics** visible in the right panel. Click **Chart settings** above it to open a wide settings window:

- **Composition**: presets, layout, visible metrics, legend, percentages, sorting, canvas and output size.
- **Appearance**: chart style, fonts (including per-element faces), colors, background and precision.
- **Motion**: initial pause, animation, duration and frame rate.

A live chart preview stays beside the controls on larger screens. On phones, categories run across the top and the preview follows the controls. Changes apply immediately and use the existing autosave. Close with **Done**, the close button, Escape or the backdrop; closing keeps the edits and returns focus to the settings button. The mobile editor's third panel is now labeled **Export**.

## PC configuration slides

Open **PC configuration**, or go directly to [the PC configuration workspace](http://127.0.0.1:5173/pc-config). The route works after reloading and with browser Back / Forward. Benchmark editing uses `/`, and summaries use `/conclusions`.

Enter a preset name and your hardware: processor, graphics card, RAM, motherboard, PSU, storage, cooling and operating system. Each component has an editable label, model, details, color and visibility checkbox. Add up to 12 components, remove extras and reorder them with the arrows. Empty values display **Not specified**; hide unused components. At least one visible model must be entered to export.

**PC slide layout** switches between **Museum Grid** (the chart-style header and two-column grid) and **Hardware Manifest** (a tall side panel, large title and numbered component list). Layout is saved with each visual preset. Existing presets default to Museum Grid. You may save an empty design as a reusable template; exporting requires at least one visible model.

Edit the slide title, subtitle, channel and footer. Title, label and value fonts are independent and include the same embedded Helvetica / Helvetica Neue faces used by charts. Background, header, header text, accent, main text and secondary text colors are editable. Changing the global accent also updates components still using the previous accent; individual component colors remain customizable. The live slide uses square edges and the existing museum palette.

The two cloud libraries are independent:

- **PC configuration presets** save component labels, models, details, order and visibility. Loading a configuration keeps the current layout, text, fonts, colors and animation.
- **Visual presets** save layout, slide text, fonts, global colors, component color palette and animation. Loading a design keeps all hardware entries. Palette colors repeat in component order when the configuration has more components.

Each library has its own name, selector, Save changes and Save as new controls, plus its own revision conflict check. Save the configuration after changing hardware; save the visual preset after changing appearance. Saving one never updates the other. Cloud saves are explicit; the combined slide draft is also saved locally. **Download complete slide JSON** backs up the current hardware and design together.

**Preview PC animation** plays the staggered reveal or fade selected in **PC entrance animation**. Edits return to the completed slide. Export the final frame with **Export PC PNG**, or render **MP4 / ProRes MOV** and use **Download PC video** when ready. Choose 1080p / 1440p / 4K, 30 / 60 FPS, duration and a separate initial pause. Output has a solid background. Auto / GPU / CPU and the shared renderer queue work as they do for test charts; ProRes encoding uses CPU.

Run `npm start` for all services. On another checkout, run `npm run db:migrate` once to apply the PC preset migrations. The `pc_preset_libraries` table stores separate hardware and visual documents. Existing combined records remain in `pc_presets` as an archive: migration copies their designs and any nonempty hardware configurations into the new libraries without rewriting saved tests or groups. `npm run check:pc-presets` checks cloud create / list / reopen / update / copy / revision protection through the frontend proxy and removes only its uniquely identified temporary records.

The implementation separates the document model (`src/models/pc-config.ts`), editor (`src/components/pc/PcConfigurationWorkspace.tsx`), shared SVG (`PcConfigSlide.tsx`), Remotion composition (`remotion/PcConfigComposition.tsx`) and NestJS preset service (`backend/src/library/pc-libraries.service.ts`). The projection helpers in `src/models/pc-preset-libraries.ts` extract and apply hardware and visual documents independently; each database revision tracks only that preset. Rendering still receives the complete slide document. Export resolution, codec and duration are job options.

## Conclusions and slides

The preview updates automatically as you select tests or edit the group, including **All metrics**. Saving is only needed to keep those changes in the cloud. The last opened project and saved group are remembered for this browser tab and restored after reloading; unsaved draft edits are not restored after a full reload.

New conclusion groups show percentage differences by default. **Show difference within each test (%)** toggles them. Each metric uses its lowest positive result as the baseline: the baseline has no suffix, while higher results show `(+X%)`. Preview, PNG and video use the same calculation.

For a selected test, choose **All metrics** to include every parameter (for example all three Geekbench AI scores, or Average FPS and 1% Low FPS together). One program block contains a group of labeled metric bars for each graphics card. Each metric has its own scale and percentage baseline. A program stays together on one slide; the compact layout fits six tests for two graphics cards, including triple-metric programs. New groups default to six tests per slide. Groups with many cards or metrics may still use fewer tests to keep labels readable. Preview, PNG and video share this layout. The choice is saved with the cloud group; existing single-metric groups continue to work.

Open **Conclusions & slides**, choose a video project and select the exact saved test versions to include. Name the group, choose a metric for each test, arrange the order and set **Tests per slide**. Save the group in Neon to preview it, then use **Export slide PNG** for a finished image of the current slide, or **Render video** for an animated MP4 / MOV. Choose **Current slide** or **All slides, in order** for video. **Preview animation** plays the same composition used by the renderer.

Groups support up to 100 test versions and 12 distinct model names. A test version can appear once per group; choose the intended version of each game to avoid repeats. The requested 1–8 tests per slide is reduced automatically when more models need vertical space. Bars are scaled **within each test**; FPS and synthetic scores are labeled individually and never averaged together. Optional percentages compare against the lowest valid measurement in that row; zero baselines omit percentages. Model names are matched without case/extra whitespace, and colors follow the first selected appearance of a model. The base font comes from the first selected chart.

Group edits are saved explicitly, with a revision check that prevents overwriting another tab's changes. Saved test snapshots are immutable, so later editor changes cannot alter an existing group's measurements. Video-project backups include groups and their ordered references (format version 2). Combined performance averages are not included.

Summary exports support 1080p, 1440p and 4K. Video supports 30 / 60 FPS, 3–30 seconds per slide, and a separate 0–10 second pause before each slide's animation (default: 1 second). The displayed total includes these pauses. Export settings apply to the current view and do not change saved test snapshots or cloud groups. PNG captures the final chart without animation. Both video formats use a solid background; MOV uses ProRes 4444. Auto prefers GPU for supported MP4 encoding; GPU requires hardware encoding, while CPU forces software encoding. ProRes encoding runs on CPU.

Start all services with `npm start`, render, wait for completion and click **Download video**. Video files are also written to `exports/`. Summary and individual-test videos share one rendering queue, so wait for an active render to finish before starting another. Rendering continues if you leave the summary view; keep the renderer terminal running.

After pulling this update on another computer, run `npm run db:migrate` before opening groups. The second migration adds only group tables and does not rewrite existing test results.

## Run on Windows

Для запуску потрібні **Node.js 24 LTS** (перевірено на 24.14.1) та npm. Усі команди виконуй із кореня проєкту:

```powershell
cd C:\webstorm-projects\edgy-benchmark-studio
```

Після першого завантаження репозиторію або зміни залежностей встанови їх командою `npm ci`. Для хмарної бібліотеки потрібен налаштований `.env.local` або `.env`; дивись [інструкцію Neon](docs/neon-setup.md). Після оновлення зі змінами структури бази виконай `npm run db:migrate`. Щодня встановлення залежностей і міграції повторювати не потрібно.

### Запуск усього однією командою

```powershell
npm start
```

Ця команда запускає **фронтенд, бекенд і рендерер разом в одному терміналі**. Повідомлення кожного процесу позначені `frontend`, `backend` або `renderer`. Залиш термінал відкритим; `Ctrl+C` зупиняє всі три процеси. Якщо один із них завершується, решта також зупиняються.

Якщо вже запускав ці сервіси окремо, спочатку зупини їх через `Ctrl+C` у відповідних терміналах, щоб звільнити порти. Потім виконай `npm start` і відкрий http://127.0.0.1:5173.

### Окремий запуск процесів

Окремі команди також доступні. `npm run backend` запускає лише NestJS API бібліотеки: фронтенд і рендерер він не запускає.

| Процес | Команда | Адреса / порт | Для чого потрібен |
| --- | --- | --- | --- |
| Фронтенд | `npm run dev` | http://127.0.0.1:5173 | Інтерфейс, редагування, прев'ю й PNG-експорт |
| Бекенд NestJS | `npm run backend` | `127.0.0.1:4175` | Збереження та відкриття тестів у Neon, групи висновків і резервні копії |
| Рендерер відео | `npm run renderer` | `127.0.0.1:4174` | Експорт відео MOV / MP4 через кнопки редактора |

Відкрий окремий термінал для кожного потрібного процесу й залиш їх працювати.

**Термінал 1 — фронтенд:**

```powershell
npm run dev
```

**Термінал 2 — бекенд:**

```powershell
npm run backend
```

**Термінал 3 — рендерер, коли потрібен відеоекспорт:**

```powershell
npm run renderer
```

Після запуску відкрий http://127.0.0.1:5173 у браузері.

- Для повного робочого процесу зі збереженням у хмару й відеоекспортом використовуй **`npm start`** або запускай усі три процеси окремо.
- Для роботи з Neon, групами підсумків і PNG-слайдами достатньо **фронтенду та бекенду**.
- Для локального редагування, анімованого прев'ю та PNG одного графіка достатньо **фронтенду**. Без бекенду працює локальне автозбереження, але хмарна бібліотека недоступна.
- Neon працює в хмарі: окремо запускати PostgreSQL на комп'ютері не потрібно. MCP та Neon CLI також не потрібно запускати для щоденної роботи застосунку.

Бекенд перед запуском компілюється, але не перезапускається автоматично після змін його коду чи `.env.local` / `.env`: зупини запуск через `Ctrl+C` та повтори `npm start` (або лише `npm run backend`, якщо запускаєш процеси окремо). Рендерер відстежує зміни коду й перезапускається автоматично; перед редагуванням дочекайся завершення активного відеоекспорту.

Vite перенаправляє `/api/library` на бекенд (4175), а інші `/api` — на рендерер (4174). Усі процеси слухають лише локальний комп'ютер. На вузькому екрані перемикай панелі редактора вкладками Data, Preview і Settings.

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

## FPS from video

Runs in the local profile (`npm run start:local-ai`) and needs FFmpeg and Tesseract (`brew install tesseract` on macOS). Open `/fps`, add a recording that has an FPS overlay, drag a rectangle around the number (and around 1% low if shown) and press **Count FPS**. The result is the average of the numbers the overlay displayed, not of every game frame. The app keeps its own copy of each video until you delete it.

## Video transcripts

The `/transcripts` workspace (local profile only) turns a YouTube link into text. It takes the
author's subtitles when the video has them, otherwise it recognises the audio locally with
[TinyASR](https://huggingface.co/TelegramMessenger/TinyASR) (Ukrainian, English, Russian).
Run `npm run transcribe:setup` once, then `npm run start:local-ai`. Tools are installed under
`~/.local/share/edgy-studio/asr`. Transcribe only videos you have the right to download.
