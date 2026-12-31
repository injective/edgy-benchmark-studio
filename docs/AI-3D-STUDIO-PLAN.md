# EDGY Benchmark Studio — AI 3D Studio: architecture, installation & development plan

**Дата:** 29.12.2026  
**Статус:** пропозиція для обговорення та погодження; реалізацію не розпочато.  
**Власник продукту:** Вадим Середа.  
**Репозиторій:** `injective/edgy-benchmark-studio`  
**Проаналізований стан:** гілка `main`, commit `3033256` (`feat: move chart settings into a wide live-preview dialog`). На момент читання `git status --short` був порожнім.

> Основне рішення: не створювати незалежний desktop-застосунок. Розвивати поточний React/Vite + NestJS застосунок новим модулем AI 3D Studio. Перший реліз — локальний, без платних AI API, з окремим worker. Межі компонентів, модель даних та права доступу проектувати так, щоб пізніше додати cloud і hybrid без переробки основного UI та workflow.

## Стан реалізації

Оновлюється під час кожної імплементації: що зроблено й до чого треба повернутися.

### Зроблено

- 29.12.2026 — план додано в `docs/`; обрано локальну PostgreSQL для прототипу з підготовкою до перенесення в Neon (§6.4).
- 29.12.2026 — перевірено на коміті `3033256`: `npm test` (96/96), `tsc --noEmit`, `npm run backend:build` проходять.
- 29.12.2026 — Phase 0 розпочата на гілці `feature/ai-3d-studio`; результати в `docs/ai-studio-verification.md`.
- 29.12.2026 — виправлено запуск renderer при наявному `dist/` (`package.json`).
- 29.12.2026 — встановлено Blender 5.2.6 LTS (arm64), headless-тест Eevee та Cycles Metal пройдений.
- 29.12.2026 — Muse Glimmer 30B MLX завантажена й пройшла text, vision і tool-call smoke; Phase 0 завершена, крім SearXNG.
- 29.12.2026 — Phase 1: вкладка `/ai-studio`, локальний профіль (`npm run ai:setup`, `npm run start:local-ai`), міграція 0004, доступ за workspace, черга з lease, fake worker, локальне сховище артефактів.
- 29.12.2026 — Blender-шаблон карти (початок Phase 3): `GpuSceneSpec` у JSON, preview з 4 ракурсів, `.blend`, `.glb`, MP4 turntable та exploded; міграція 0005; затвердження preview перед відео.
- 30.12.2026 — фото карти (до 8, JPEG/PNG), аналіз через Muse у черзі, пропозиція `GpuSceneSpec` із позначкою, що побачено, а що припущено; міграція 0006.
- 30.12.2026 — шаблон під двовентиляторну XFX: позиції вентиляторів, напис, заокруглені кути, нові лопаті й освітлення, preset на вкладці.
- 30.12.2026 — вкладка показує один останній результат, попередні у згорнутій історії.
- 30.12.2026 — розділ «Transcripts» (поза початковим планом): посилання YouTube → субтитри автора або TinyASR → БД і/або .txt/.srt; та сама черга й worker.
- 31.12.2026 — транскрипція перевірена на реальному відео (~23 хв, українська, TinyASR): готово за ~1,5 хв, з них розпізнавання 33 с; текст зв’язний, помиляється переважно в технічних термінах і назвах.

### Повернутися

- SearXNG — перевірити на етапі пошуку (Docker daemon не запущений).
- Пам'ять: з Muse swap 6.7 ГБ; перед Blender і TRELLIS модель обов'язково вивантажувати.
- Vision перевірити на реальних фото карти: поки лише на рендерах. Лопаті Muse не рахує надійно (раз відповіла 7 замість 9), кольори під освітленням неточні.
- Пошук референсів і джерела (решта Phase 2): SearXNG, провенанс, match confidence.
- Qwen 3.5 (fallback) не завантажений.
- Локальна база: прототип використовує наявний PostgreSQL 18.4 (x86_64), не Docker.
- Версія PostgreSQL у Neon невідома: на цьому Mac немає `.env` (потрібно для §6.4).
- Ollama слухає на всіх інтерфейсах; за планом має бути лише loopback.
- Перенесення AI-даних у Neon — після прототипу (§6.4).
- Перед Neon: worker опитує базу кожні 2 с, це треба замінити.
- Таблиці `ai_references` (Phase 2) і `ai_scene_versions` (Phase 3) ще не створені.
- Стани `awaiting_review` і `preview_ready` та крок approve — разом зі справжнім pipeline.
- Браузерні запити захищені лише Host/Origin; локальний токен сесії з §6.1 не зроблений.
- Спільний lease ресурсів із Remotion-рендерером (§5.3) не зроблений.
- `start:local-ai` не перевірений на Windows.
- Транскрипції: помилки TinyASR у технічних термінах (CUDA → «куди», ROP → «роб», SO-DIMM → «Соодім») — можливий словник виправлень; показувати текст на сторінці, коли збережено лише у файли; визначення мови через tinylid; абзаци (tinypar); локальні аудіо та відеофайли; що робити з текстом далі (визначить користувач).
- Видалення завдань і файлів із вкладки та власні назви в історії.
- XFX-preset: пропорції оцінені на око з одного переднього фото. Потрібні виміри (довжина, висота, товщина, вентилятор) і точна назва моделі.
- XFX-preset: задня пластина, торець, кронштейн і порти умовні, потрібні фото ззаду та з торця. Наліпки на маточинах не відтворюються.
- У `GpuSceneSpec` немає evidence/джерел для розмірів (§8.2) — разом із Phase 2.
- QA лише візуальна та `manifest.json`; перевірка перетинів і автокорекція не зроблені.
- Фіксовано 720p/24 і Eevee; ProRes/alpha та вищі роздільності — пізніше.
- Перед рендером Ollama поки не вивантажується (LLM у pipeline ще немає).
- Blender MCP (§8) не підключений.

---

## Зміст

1. [Аудит наявного репозиторію](#1-аудит-наявного-репозиторію)
2. [Ціль продукту та межі MVP](#2-ціль-продукту-та-межі-mvp)
3. [Архітектурні рішення](#3-архітектурні-рішення)
4. [Компоненти та структура коду](#4-компоненти-та-структура-коду)
5. [AI pipeline та керування пам'яттю](#5-ai-pipeline-та-керування-памяттю)
6. [Дані, multi-tenancy, логін та RBAC](#6-дані-multi-tenancy-логін-та-rbac)
7. [HTTP API, черга, worker і артефакти](#7-http-api-черга-worker-і-артефакти)
8. [UI та робота із Blender](#8-ui-та-робота-із-blender)
9. [Налаштування MacBook](#9-налаштування-macbook)
10. [Етапи розробки та Definition of Done](#10-етапи-розробки-та-definition-of-done)
11. [Тестова стратегія та безпека](#11-тестова-стратегія-та-безпека)
12. [Перехід на RTX 5080, cloud, hybrid](#12-перехід-на-rtx-5080-cloud-hybrid)
13. [Ризики та рішення для погодження](#13-ризики-та-рішення-для-погодження)
14. [Джерела та статус перевірки](#14-джерела-та-статус-перевірки)

---

## 1. Аудит наявного репозиторію

### 1.1. Що вже є (підтверджено читанням файлів)

| Частина | Поточний стан | Що робимо з цим |
|---|---|---|
| Frontend | React 19.3.1, TypeScript 7.0.2, Vite 8.3.5, Zod 4.6.7; версії з package.json | Перевикористовуємо без зміни фреймворку |
| UI | Власний CSS, museum style, square controls; англійська мова UI | Новий workspace у тому ж стилі; без Tailwind/shadcn міграції |
| Navigation | `src/app/App.tsx`: Workspace = editor / conclusions / pc; ручний History API, visited flags і popstate | Додамо `ai-studio`, шлях `/ai-studio`; збережемо Back/Forward та поточні чернетки |
| Backend | NestJS 12.3.2, Express, порт 4175, глобальний prefix `api` | Додамо окремі Nest-модулі; не створюємо другий публічний API |
| Database | Drizzle 0.45.4, PostgreSQL через pg, optional Neon; міграції 0000–0003 | Перевикористовуємо Drizzle/PostgreSQL; для локального профілю запускаємо локальну БД |
| Existing library | `video_projects`, `saved_tests`, `devices`, `test_results`, `result_metrics`, `conclusion_groups`, `conclusion_group_items`, PC presets/libraries | Зберігаємо дані та revision checks; scope за workspace додамо окремою контрольованою міграцією |
| Chart / video rendering | Remotion 4.0.539, `scripts/renderer.ts`, `scripts/server.ts` на 4174 | Не замінюємо; окрема Blender-черга, узгоджений економний доступ до ресурсів |
| API routing | `vite.config.ts`: `/api/library` → 4175, решта `/api` → 4174 | Явно додати `/api/ai-studio` та майбутні `/api/auth`, `/api/workspaces` → 4175 **до** загального prefix `/api` |
| Local state | `src/state/persistence.ts` і окремі localStorage/sessionStorage keys для workspace | AI job history у БД; localStorage тільки transient UI preferences, не бінарні файли та не токени |
| Validation / testing | Zod, Vitest, React Testing Library, PGlite в backend tests | Нові unit, integration, contract, worker smoke та UI тести |
| Запуск | `npm start` запускає frontend, backend, renderer через concurrently; `npm run backend` компілює backend | Поточні команди зберігаємо. Новий режим `start:local-ai` і `ai:worker` після реалізації |
| Deployment & auth | API і renderer слухають 127.0.0.1; Host/Origin allowlist; auth та workspace scope відсутні | Це не готовий multi-user сервер. Потрібен окремий етап public hardening |

Точкові файли для інтеграції:

- `src/app/App.tsx`, `src/app/App.test.tsx` — навігація, заголовок, збереження внутрішнього стану workspace, тести.
- `src/main.tsx`, `src/app/styles.css`, `acme.css`, `museum.css`, `square-controls.css` — існуюча візуальна система.
- `src/components/pc/PcConfigurationWorkspace.tsx` — приклад незалежного workspace.
- `src/state/library-api.ts` — приклад клієнта типізованого API.
- `src/models/pc-render.ts`, `src/models/project.ts` — приклади спільних Zod-контрактів.
- `backend/src/app.module.ts`, `backend/src/main.ts`, `backend/src/api-error.filter.ts` — підключення модуля, обмеження доступу, помилки. Поточний загальний error filter незнайомі помилки трактує як проблеми Neon; виправити для AI, не розкриваючи секрети.
- `backend/src/database/schema.ts`, `database.service.ts`, `backend/migrations/`, `drizzle.config.ts` — schema, connection та контрольовані міграції.
- `scripts/server.ts` — Map із job states, глобальний busy, прогрес та download; зразок Async HTTP API, **але не** durable queue. Перезапуск втрачає job records. Немає tenant ownership, cancel або worker lease.
- `docs/backend-guide.md`, `docs/neon-setup.md`, `docs/verification.md` — існуючий стиль документації і попередні перевірки.
- `package.json`, `package-lock.json`, `backend/tsconfig.json` — різні build paths frontend/backend; не змішувати server-only imports з browser bundle.

### 1.2. Висновок аудиту

Наявний застосунок майже ідеально підходить для розширення: backend та БД уже є, існує модель довгих render tasks і загальна система експорту. Перехід на Electron, Next.js, іншу БД, microservices або нову дизайн-систему зараз зайвий. Не робимо breaking refactor existing editor.

**Важливо:** поточний «Cloud test library» означає, що NestJS може використовувати Neon, але це не означає, що застосунок уже SaaS. У `library.service.ts` / `conclusions.service.ts` та PC preset services записи ще не ізольовані за користувачами/організаціями; `devices.normalizedName` є глобально унікальним. Поточна модель безпеки навмисно single-user. Не відкриваємо API чи renderer в Інтернет як є.

### 1.3. Стан MacBook (read-only перевірка)

- Архітектура: arm64, macOS 26.7.3; Node v24.21.0, npm 11.19.0.
- `node_modules` існує; baseline build/test у цій сесії **не запускався**, бо доступ до Mac read-only.
- Знайдено CLI: Homebrew, Ollama, uv, Docker, ffmpeg, psql, Python 3.14. Не підтверджено працездатність кожного процесу чи GPU backend.
- `/Applications/Ollama.app` і `/Applications/Docker.app` існують; Blender за стандартним шляхом `/Applications/Blender.app` не знайдено.
- Серед локальних manifests Ollama були `gpt-oss:20b` і `qwen3-coder:480b-cloud`; Muse Glimmer та Qwen 3.5 9B не знайдені в стандартному каталозі. Cloud-тег не є локальною моделлю для цього MVP.
- Colima та docker-compose як окремі CLI не знайдені. Docker Compose plugin ще треба перевірити.
- За `df -h`: близько 102 GiB доступного простору. Пам'ять 32 GB — надана користувачем конфігурація; sysctl із цієї сесії був обмежений.
- Перевірені лише безпечні метадані; `.env` credentials, сторонні персональні файли та production data не читалися.

---

## 2. Ціль продукту та межі MVP

### 2.1. Користувацький сценарій

Новий workspace **AI 3D Studio**:

1. Указуємо назву моделі, вендора, завантажуємо 1–8 власних фото, опційно креслення.
2. Описуємо потрібний результат: `Create a 10-second turntable and show rotating fans` або `Create an exploded animation`.
3. AI запланує пошук офіційних specs, фотографій і teardown. Показує посилання та оцінки впевненості; відділяє підтверджені розміри від припущень.
4. Vision Agent аналізує завантажені й відібрані референси. Користувач може відхилити неправильні.
5. Оркестратор обирає procedural GPU template або Image-to-3D. Моделі не завантажуються вручну на кожному етапі.
6. Створення Blender scene, preview з кількох ракурсів, обмежені ітерації перевірки.
7. За бажанням користувач запускає фінальний рендер. Отримує editable .blend, .glb (коли доступний) та .mp4; у майбутньому PNG sequence/ProRes MOV з alpha для DaVinci.
8. Історія job, specs, артефактів та перевірок зберігається. Retry не повинен без потреби перегенеровувати mesh.

### 2.2. Що має працювати в першій версії

- Один локальний користувач (створений сервером local owner), один workspace; UI англійською.
- 100% локальне inference і rendering; для web research потрібен Інтернет. Ніяких paid API, хмарних LLM-тегів чи автоматичної відправки фото в зовнішній AI.
- Muse Glimmer 30B MLX: основна LLM. Qwen 3.5 9B — легкий fallback/debug. Qwen 3.6 27B — опційний comparator після MVP.
- Web + image search, завантаження 3–5 відібраних референсів, provenance, точна модель/ревізія.
- Editable procedural GPU: окремі fan assemblies, shroud, heatsink, PCB, backplate. Спочатку простий тривентиляторний шаблон.
- Turntable та exploded view, 5–10 секунд, default 720p/24 fps, якість preview перед render.
- TRELLIS.2 MLX: додатковий режим mesh для інших об'єктів. Single-image GLB, а не гарантовано точна реконструкція внутрішньої будови.
- Один важкий job на worker, cancellation, restart/recovery, history, failures visible.
- Model and dependency status, прості exports, повторне редагування/генерація через структурований spec.

### 2.3. Що відкладаємо

Full SaaS billing, real registration flow, remote workers, Redis cluster, team invites, SSO, cloud bucket, exact CAD, photogrammetry з 30+ фото, довільне виконання AI-generated code, автоматичне rigging складних механізмів, 4K/60 fps за замовчуванням, безпомилкову копію будь-якого виробу.

**Принцип якості:** для відеокарт procedural моделінг часто дасть кращу контрольованість, ніж Image-to-3D. Отриманий mesh може бути візуально схожим, але вентилятори й радіатор будуть одним об'єктом. Для точного exploded view компоненти треба створювати окремо. Дані з невідомих ракурсів не подавати як перевірені факти.

---

## 3. Архітектурні рішення

### ADR-001 — Modular monolith API + separate worker

Залишається поточний UI й NestJS. Worker — окремий Node.js process, який запускає локальні inference/Blender subprocesses. NestJS приймає завдання та зберігає їх; **не блокує HTTP-запит під час генерації**. Рендерер Remotion залишається окремим.

```mermaid
flowchart TD
  U[React / Vite: existing workspaces + AI Studio] --> A[NestJS API :4175]
  U -->|existing /api/renders| R[Remotion renderer :4174]
  A --> D[(PostgreSQL: jobs, auth boundaries, metadata)]
  A --> S[Artifact storage adapter]
  W[Local AI Worker: TypeScript] -->|claim, heartbeat, events, upload| A
  W --> G[LangGraph.js orchestration]
  G --> O[Ollama / Muse Glimmer]
  G --> Q[SearXNG / optional Playwright]
  G --> T[TRELLIS.2 / MLX]
  G --> B[Blender CLI / optional MCP]
  W --> S
```

### ADR-002 — Provider abstractions, no cloud implementation now

Обираємо provider за capabilities і policy, а не за hardcoded OS. Провайдери виконують конкретну дію; агентне рішення не може самостійно встановити застосунок, виконати shell, підключити cloud, вибрати довільний шлях.

```ts
interface RunContext {
  jobId: string;
  workspaceId: string;
  signal: AbortSignal;
  emit: (event: JobEvent) => Promise<void>;
}
interface LlmProvider {
  capabilities(): Promise<ModelCapabilities>;
  structured<T>(input: StructuredInput<T>, ctx: RunContext): Promise<T>;
  unload(): Promise<void>;
}
interface ResearchProvider { search(input: ResearchInput, ctx: RunContext): Promise<Reference[]> }
interface MeshProvider { generate(input: MeshInput, ctx: RunContext): Promise<ArtifactRef> }
interface SceneProvider { build(spec: SceneSpec, ctx: RunContext): Promise<ArtifactRef> }
interface RenderProvider { render(input: RenderInput, ctx: RunContext): Promise<ArtifactRef[]> }
interface ArtifactStore { get(ref: ArtifactRef): Promise<ReadableStream>; put(input: ArtifactInput): Promise<ArtifactRef> }
interface IdentityProvider { resolve(request: RequestContext): Promise<Principal> }
```

Типи — ілюстративні, не реалізований код. Реальні контракти Zod та interface розробимо у Phase 1. Один LLM може «грати» різні агентні ролі; запуск окремої моделі для кожної ролі не потрібен. LangGraph контролює transitions та retries, а не безлімітну автономність.

### ADR-003 — Durable PostgreSQL jobs instead of Redis for MVP

Вже існує PostgreSQL/Drizzle. У MVP вистачить durable jobs + transaction claim (атомарне claim через row locking, наприклад SELECT FOR UPDATE SKIP LOCKED), heartbeat, lease timeout. Не запроваджуємо Redis/BullMQ зараз. При масштабуванні адаптер `JobQueue` можна замінити, зберігаючи API та job state.

### ADR-004 — Local-first persistence, not browser storage

Вхідні зображення та результати — локальна файлова система, метадані та job events — PostgreSQL. **Рішення для прототипу: локальна PostgreSQL.** Пізніше її AI-дані, можливо, переїдуть у Neon до наявної бібліотеки, тому прототип одразу проєктується під це перенесення (правила в §6.4).

Застосунок у кожному запуску працює з однією базою: один `DATABASE_URL`, один `DatabaseService`, одна схема й один ланцюжок міграцій. Локальний профіль указує на локальну базу, звичайний `npm start` — на Neon, як зараз. У локальному профілі бібліотека бенчмарків порожня; це очікувано. Прихованої синхронізації двох баз немає.

### ADR-005 — Headless Blender default, MCP as interactive adapter

Для відтворюваного worker основний шлях: `Blender -b -t N --python trusted_script.py -- job-config.json`. Окремий чистий Blender process + тимчасова job directory, збереження .blend і preview.

Blender MCP підключимо для інтерактивного локального редагування та перевірки scene info/viewport; його можна увімкнути в UI лише після smoke test. MCP — транспорт до інструментів, не Image-to-3D модель та не cloud API. Не дозволяємо інструменту `execute_blender_code` отримувати довільний текст з LLM або вебсторінки. Передаємо лише фіксовані скрипти й перевірений SceneSpec. Не підключаємо робочу сцену зі сторонніми незбереженими даними. Для production headless адаптер набагато легше ізолювати.

### ADR-006 — Identity, tenancy, role boundaries from day one

Серверний auth abstraction, явний `workspaceId` у нових domain records, рольова перевірка сервісом/guard, local owner server-side. Реальні реєстрація, логін, сесії та командні запрошення — пізніший етап. Майбутній deployment не може використовувати local owner bypass.

---

## 4. Компоненти та структура коду

Пропозиція зі збереженням поточного репозиторію (адаптуємо до стилю проєкту):

```text
src/
  app/App.tsx                     # add workspace and navigation
  components/ai-studio/
    AiStudioWorkspace.tsx
    ProjectList.tsx
    TaskComposer.tsx
    ReferenceGallery.tsx
    SceneSpecEditor.tsx
    AgentTimeline.tsx
    ArtifactPreview.tsx
    ModelSettings.tsx
    ai-studio.css
  models/ai-studio/
    project.ts                   # pure contracts / Zod
    job.ts
    scene-spec.ts
    artifact.ts
    identity.ts
  state/ai-studio-api.ts
backend/
  src/
    ai-studio/                  # Nest feature module
      ai-studio.module.ts
      projects.controller.ts
      jobs.controller.ts
      assets.controller.ts
      ai-studio.service.ts
      jobs.repository.ts
    identity/                   # Principal, WorkspaceContext, access policy
    workers/                    # internal claim/heartbeat/events/complete
    storage/                    # LocalArtifactStore, interface
    database/schema.ts          # additive tables & exports
    app.module.ts
  migrations/
workers/
  ai/
    main.ts                     # standalone worker entry
    config.ts
    runner.ts
    orchestrator/graph.ts
    agents/{plan,research,vision,modeling,animation,review}.ts
    providers/
      ollama.ts
      searxng.ts
      trellis-mlx.ts
      blender-headless.ts
      blender-mcp.ts
      render.ts
    memory-manager.ts
    process-manager.ts
    artifacts.ts
    blender/                   # versioned trusted Python scripts
      gpu_template.py
      scene_builder.py
      preview.py
      render.py
    tests/
infra/local/
  compose.yml                  # PostgreSQL + SearXNG
  searxng/settings.yml
scripts/
  check-ai-studio.ts            # smoke tests (explicit, local only)
docs/
  AI-3D-STUDIO-PLAN.md
  ai-studio-install.md
  ai-studio-verification.md
```

Існуючі root frontend/backend tsconfig мають різні include і compile options; для worker окремий `tsconfig.worker.json`, scripts `ai:worker`, `ai:check`. Pure contracts повинні бути browser-safe. На першому етапі root package.json достатньо; monorepo/workspaces виділити, лише якщо реальна кількість providers вимагатиме. Worker не імпортує UI чи Nest-only decorators; API не імпортує MLX/CUDA Python runtime.

Нові npm-залежності після compatibility spike: `@langchain/langgraph`, `@langchain/core`, `@modelcontextprotocol/sdk` (вибрати перевірену версію/імпорти), `sharp` (safe decode/resize). 3D web preview після успіху pipeline — `three` / `@react-three/fiber` за результатом перевірки React 19. Playwright optional. Версії закріпити lockfile, не оновлювати Remotion/TypeScript/Zod заради однієї інтеграції. Не використовувати telemetry/cloud tracing: `LANGSMITH_TRACING=false`.

---

## 5. AI pipeline та керування пам'яттю

### 5.1. Workflow

```mermaid
flowchart TD
  A[Validate input and create job] --> P[Plan and capability check]
  P --> S[Research text, images, vendor specs]
  S --> V[Vision: match exact variant, evidence, confidence]
  V --> C{Need user review?}
  C -->|uncertain model or missing specs| H[Awaiting reference/spec approval]
  H --> M{Route}
  C -->|sufficient evidence| M
  M -->|GPU, exploded| G[Validated procedural SceneSpec]
  M -->|Generic object| T[Unload LLM; TRELLIS GLB]
  T --> B[Import / trusted scene builder]
  G --> B
  B --> Q[Preview several viewpoints; verify geometry & animation]
  Q --> X{Quality}
  X -->|within attempt limit| V2[Validated spec correction]
  V2 --> B
  X -->|needs manual change| H2[Review: accept/edit/stop]
  X -->|accepted| F[Preview ready]
  H2 --> F
  F --> R[Optional render request]
  R --> E[Complete / download artifacts]
```

- Planning Agent: normalized vendor/model/variant, search queries, required views, output type, suggested engine.
- Research Agent: official manufacturer page/datasheet, reputable reviews or teardown, e.g. full model part number, dimensions and views. Search engine results/HTML/images are untrusted evidence. Fetch page title/snippet + allowlisted public URLs. Later parse PDF with bounded size/pages. Не вигадувати креслення.
- Vision Agent: user photo is reference anchor; rank exact match, annotate front/top/back/side/PCB, duplicates, reject different SKU. Extract dimensions with units + source, fan count, color/material, connector/sketch features. If uncertain, use null / estimate with explicit explanation. Do not treat generic stock photo as fact.
- Modeling Agent: produce `SceneSpec` with enums/units/ranges. GPU template uses parametric components; mesh mode picks best compatible image for TRELLIS. Additional images are evidence for QA, not automatically multi-view conditioning.
- Animation Agent: structured keyframe plan (orbit, fan rotation, exploded, camera, lighting), FPS/duration, no arbitrary commands.
- Quality Agent: compare 2–4 rendered views and frames (assembled, exploded, reassembled). Check actual Blender scene inventory/geometry, counts, bounding box, intersections as feasible. LLM vision check is heuristic. Max 1 automatic repair in MVP; never autorepair user data outside own job. Preserve attempts/checkpoints.
- Approval before long final render; user may download a draft even if QA marks it approximate. Job should explicitly distinguish `preview_ready` and `completed`.

### 5.2. Model selection — Apple Silicon

| Provider/model | Approx. download / consideration | Role |
|---|---|---|
| `muse-glimmer:30b-mlx` | 19 GB listed; context and runtime extra. Apple Silicon MLX build | Default quality-oriented orchestrator, vision, QA |
| `muse-glimmer:30b` | 18 GB listed; alternate runtime if MLX fails | Optional fallback comparison |
| `qwen3.5:9b` | ~7 GB; verify tag locally | Fast smoke, fallback in case of memory pressure |
| `qwen3.6:27b` | ~18–19 GB listed | Optional coding comparison later |
| TRELLIS.2 MLX community port | single image → textured glTF/GLB; author tested small objects on Apple hardware | Optional native MLX 3D engine |
| TRELLIS Silicon MPS/Metal | alternative port, 512 mode first; not same backend | Backup if MLX install fails |
| Stable Fast 3D / Hunyuan3D MLX | evaluate only after main pipeline; full Hunyuan PBR may exceed 32 GB | Alternative test, not mandatory |

Model size is not peak memory nor guaranteed speed. Model tools/structured output must be tested in the exact Ollama build/backend. Avoid BF16 big model variants. Record tags, digest, quantization, context, versions in run manifest. Exact provider choice can change without altering workflow contracts.

### 5.3. Resource scheduler (must be implemented, not left to LLM)

- Default: one GPU-intensive job globally on this Mac; start with context 4096, increase to 8192 if stable. Limit vision images per call (2–4 resized), batch additional views if needed.
- During consecutive LLM steps keep model resident briefly if no memory pressure; during 3D generation/render release using `keep_alive: 0` or `ollama stop` via adapter. Verify `/api/ps` reports the model gone, poll bounded timeout. Avoid unloading unrelated user workloads; detect busy and ask to stop manually when needed.
- TRELLIS runs in a child process; when exit completes verify child cleanup, record wall time/max RSS and memory pressure. Close heavy apps if pressure yellow/red; do not confuse model weights with actual process memory.
- Never load Muse + TRELLIS concurrently on 32 GB. Close heavy Blender scene during 3D generation; use low-res preview for QA with LLM unloaded first, then unload renderer/process before reviewing.
- For render: release LLM, Blender headless with low preview settings first. Jobs persist checkpoints and errors. Cancellation sends termination, escalates only job-owned subprocess after grace period; no global kill of Blender/Ollama.
- Existing Remotion renderer has its own busy flag; initially detect `/api/health` and warn/block scheduling AI final render when busy. For collision-free concurrent starts, introduce shared local resource lease for both render systems before enabling overlapping usage; no assumption that a health check alone prevents race conditions.
- Ollama and Python subprocesses run host-native on arm64. Docker only for lightweight services (PostgreSQL/SearXNG), not Metal inference. Container VM memory remains overhead; stop unused services if safe (not while active jobs use DB).

---

## 6. Дані, multi-tenancy, логін та RBAC

### 6.1. Identity & permissions

MVP server-only local bootstrap creates one principal, workspace and owner membership (stable UUIDs, idempotent). Bind services to loopback, retain Host/Origin guard, add local authenticated session or app-generated local access token as defense in depth; browser must not send arbitrary user/workspace IDs to claim ownership. Do not make local mode available publicly. No dummy password or local admin account shared between different users. For user-facing local UX first start opens app without registration after local bootstrap.

Future public app:
- Sign up/sign in with email verification or OIDC; prefer established auth library/provider tied to Nest/SaaS. Verify current support/licence before choosing; avoid custom password crypto.
- Backend sessions/revocation and proper Secure/HttpOnly/SameSite cookie policy under HTTPS; CSRF protection for mutating requests, login throttling, password recovery if password auth, validation, audit events.
- Role-based access by workspace, not global access. Separate platform administration from project membership and commercial entitlement. Personal workspace is created for each user; later team workspaces/invites.
- Worker credential scoped to own workspace or authorized cloud queue and allowed operations; no reusable admin/database credentials on remote worker.
- `Principal` resolved from transport by IdentityProvider, `AccessPolicy.require(action, workspace, resource)` server-side. All queries constrain workspace ownership; indexes and composite FK/checks where appropriate. Resource IDs are not authorization.

| Permission / action | Viewer | Editor/Creator | Workspace admin | Owner |
|---|---|---|---|---|
| View projects and approved artifacts | ✓ | ✓ | ✓ | ✓ |
| Create/edit own project, submit generation | — | ✓ | ✓ | ✓ |
| Cancel own jobs, download allowed outputs | read-only downloads* | ✓ | ✓ | ✓ |
| Edit/delete other workspace content | — | only explicitly authorized | ✓ | ✓ |
| Invite/remove members, set role | — | — | ✓ (not owner) | ✓ |
| Manage worker assignment/quotas | — | — | ✓ | ✓ |
| Delete workspace, transfer ownership, billing | — | — | — | ✓ |

* Product decision: whether Viewer can download full editable scenes and whether Editor can delete their own projects. Default deny sensitive/destructive actions; approve these during auth design. Platform admin role separate, audited support access only. Feature entitlement (free/pro, GPU credits) is not an RBAC role.

### 6.2. Relational schema — proposed additive tables

| Table | Key fields / purpose |
|---|---|
| `users` | id, authSubject nullable local-only, email nullable local-only, displayName, createdAt; credentials handled by trusted auth provider or separate auth schema |
| `workspaces` | id, name, kind (personal/team), owner membership; timestamps |
| `workspace_memberships` | workspaceId + userId primary key/unique, role, status, joinedAt; prevent removing last owner |
| `ai_projects` | id, workspaceId, createdBy, title, vendor/model/variant, brief, status, revision, optional link to benchmark project after tenant migration |
| `ai_references` | id, workspaceId, projectId, artifactId, original URL/page URL/source kind, view, hash, match confidence, evidence status, reviewedAt |
| `ai_jobs` | id, workspaceId, projectId, requestedBy, mode, kind, payload JSONB + schemaVersion, stage, state, progress (nullable if indeterminate), priority, idempotency key, attempts, created/updated, cancelRequested |
| `ai_job_attempts` | id, workspaceId/jobId, workerId, leaseToken hash, startedAt, heartbeatAt, leaseUntil, attempt, endedAt, sanitized error |
| `ai_job_events` | id / monotonic sequence per job, workspaceId, jobId, kind, sanitized message, payload, createdAt |
| `ai_artifacts` | id, workspaceId, projectId, jobId/attemptId, type, storageKey, bytes, sha256, mime, metadata, expiresAt? |
| `ai_scene_versions` | projectId/workspaceId, scene revision, versioned validated spec, assets, QA summary |
| `ai_workers` | id, workspaceId (private worker) or pool identity, capabilities, status, lastHeartbeat, version, credential ref/hash |
| Later: `audit_logs`, `invites`, `subscriptions`, `entitlements`, `usage_ledger` | immutable security/policy/credit history, not in first schema unless needed |

Constraints: non-null tenant for new tables; all references scoped to same tenant via composite key/FK or verified transaction; workspace+idempotency unique; timestamps UTC; job transitions server-validated; store JSON specs with schemaVersion, not opaque unserializable model messages. Use `onDelete` behavior deliberately (do not auto-delete large files just because DB row disappears). Retention and cleanup are independent idempotent jobs.

### 6.3. Existing benchmark tables (multi-user migration plan)

**Do not immediately alter production Neon schema or existing data.** Existing project/library remains single-user/local. New AI Workspace tables are scoped from first migration. Before public access (separate release):

1. Back up existing database and rehearse in disposable local/Neon test branch.
2. Add nullable workspace ownership to `video_projects`, `pc_presets`, `pc_preset_libraries`; scope `saved_tests`, `test_results`, `result_metrics`, `conclusion_groups` and group items through validated parent. Decide whether to make `devices` global read-only canonical catalogue or tenant owned. Current globally normalized names may include user-specific aliases, so initially tenant-scoped.
3. Backfill all legacy data to explicitly selected owner/workspace; validate counts and immutable test/snapshot fidelity; add NOT NULL, scoped uniques/indexes, same-tenant references.
4. Change all service query paths including backups, results search, PC presets, revisions and project import; check cross-workspace access. Enable auth guards for old and new endpoints (or keep legacy routes disabled publicly until upgraded). Remotion exports must also be authorized/tenant-scoped.
5. Rehearse rollback, deploy with backup; optional PostgreSQL RLS defense in depth, ensure pooled connections use transaction-scoped tenant context, not session leakage.

No cloud deploy with only a frontend login. New users must not see existing benchmark data by knowing a UUID. Add real auth only when user decides to develop SaaS; the migration and access model above is the contract.

### 6.4. Підготовка до перенесення в Neon

Правила, яких дотримуємося з першої міграції:

1. AI-таблиці додаються новими міграціями поверх наявних 0000–0003 у тому самому `schema.ts`. Наявні таблиці не змінюються.
2. Мажорна версія локального PostgreSQL збігається з версією в Neon (перевірити перед створенням compose).
3. Усі первинні ключі — UUID. Порядок подій — пара `(jobId, sequence)`, без глобального лічильника. ID локального користувача та workspace фіксовані.
4. У базі лише відносні ключі артефактів, без абсолютних шляхів. У задачах і артефактах є ідентифікатор машини, щоб інший комп'ютер не забрав чужу задачу й не шукав чужі файли.
5. Під час прототипу в локальній базі не накопичуємо власних бенчмарків. Тоді переносити треба тільки AI-таблиці, `users`, `workspaces` і memberships, без конфліктів у `devices.normalizedName`.
6. Посилання AI-проєкту на тест бенчмарка з'являється після перенесення, окремою міграцією з nullable-колонкою.

Порядок перенесення: зупинити worker і дочекатися завершення активних задач → зробити копію обох баз → на окремій гілці Neon застосувати міграції та перенести тільки дані (без `ai_workers` і lease-записів) → звірити кількість рядків і відкриття артефактів → повторити на основній гілці. Файли артефактів лишаються на диску. Опитування черги на Neon не повинно бути постійним, інакше база не засинатиме.

---

## 7. HTTP API, черга, worker і артефакти

### 7.1. External API proposal

Namespace under current NestJS prefix `/api/ai-studio`:

| Endpoint | Purpose |
|---|---|
| GET /status | local capabilities, version/readiness, no credentials/absolute paths |
| GET/POST /projects | list/create scoped AI project |
| GET/PATCH /projects/:id | edit with revision/optimistic concurrency |
| POST /projects/:id/references | multipart bounded image upload; not Base64 in existing 2 MB JSON parser |
| GET /projects/:id/references | sources, acceptance/rejection; patch review state |
| POST /projects/:id/jobs | enqueue validated generation/preview/render request; 202 + job ID |
| GET /jobs/:id | status, stage, progress, artifact refs |
| GET /jobs/:id/events | cursor-based snapshot/events polling (MVP), SSE later with replay |
| POST /jobs/:id/cancel | mark cancellation, not pretend immediate stop |
| POST /jobs/:id/retry | new attempt/job with lineage; reuse safe checkpoints |
| POST /jobs/:id/approve | confirm selected refs/spec/QA stage, transition server-side |
| GET /artifacts/:id | scoped authenticated metadata/download/stream with safe filenames |

Potential shared `/api/auth/*`, `/api/workspaces/*` added only when needed. For public production, reverse proxy directs API to Nest and UI to static assets; renderer APIs move behind authorized API, not Vite localhost proxy in public deployment.

### 7.2. Worker protocol

Local worker uses same transport abstraction as future remote worker (internal HTTP with loopback/token; later outbound HTTPS). Endpoints for register/capabilities, claim, lease heartbeat, event, finalize, failure; do not expose internal methods to browser. Worker receives only job-scoped artifact refs, declarative settings and scoped permission. API owns job state, not arbitrary worker writes.

Job states (proposed):
`queued → planning → researching → analyzing → awaiting_review? → generating → building_scene → previewing → qa → preview_ready → rendering? → completed`.
Any active stage can transition to `cancel_requested → cancelled`, `failed`, or bounded retry with attempts. No fake 0–100 if engine reports no progress; show stage and elapsed time; actual render frames count available. API returns terminal errors with typed code and suggested remediation.

Claim: atomically select eligible workspace/capability + priority/age, persist lease, attempts and worker. Heartbeat verifies lease token; stale lease requeue only after expiry / cleanup. Old worker reports after lease change rejected. Cancellation is cooperative, then owned process timeout. Staging artifacts per attempt; atomically publish after complete. Job idempotency prevents double click; repeated render is separate job when intentional.

### 7.3. File storage

Local default outside Git: e.g. `~/.local/share/edgy-studio/artifacts` (configurable via private env). If user prefers inside project, ignored `.edgy-data/`, never commit. Format:

```text
<storage-root>/<workspace-id>/<project-id>/<job-id>/<attempt-id>/
  input/
  references/
  spec.json
  sources.json
  scene.blend
  preview-front.png
  preview-side.png
  preview-back.png
  review.json
  asset.glb
  frames/
  animation.mp4
  manifest.json
```

Unique generated keys (not arbitrary user filenames). Canonical path checks, no traversal/symlinks escape; stream bytes; limits/hash; MIME validation; allow known artifacts; metadata DB, files separate. Persist provenance, model digest/engine version, template revision, seed, dimensions, evidence, timestamps, quality flags. Export backup as manifest + files ZIP later. Cleanup confirmed by job policy, not broad deletes. Cloud adapter later uses private S3-compatible bucket with short-lived signed URLs, scoped prefixes and quotas. Never put raw absolute local paths or credentials into browser or cloud events.

---

## 8. UI та робота із Blender

### 8.1. UI integration

Додати четверту вкладку **AI 3D Studio** поруч з Benchmark editor / Conclusions & slides / PC configuration. Англійські назви, існуюча typography, spacing, color tokens, square controls. Не змінювати branding під час MVP без окремого погодження.

- Left: project/history, object name/vendor, upload reference, prompt, animation type, mode auto/GPU/mesh, model selection (installed local only), duration/FPS/preview quality.
- Center: selected references and source details; initial PNG preview, later interactive GLB viewer (Three.js lazy-load).
- Right or lower: job timeline, actual state/elapsed, model/worker readiness, review warnings, cancel/retry/approve and downloads.
- Small screens: panels/tabs like existing editor, usable upload and progress.
- Persist job across page reload/navigation; separate editor autosave. When AI workspace not visited, do not start requests/heavy 3D libraries. With backend/worker unavailable show clear setup instructions; other workspaces must still work.

### 8.2. GPU template v1

`GpuSceneSpec` should contain mm dimensions and evidence for each, fan count/radius/spacing, PCB length/height, cooler thickness, shroud variants, backplate presence, color/material, bracket/connector details or unknown, animation params. Clamp to realistic dimension and resource ranges, validate fan fit. Units meters in Blender, named collections/components with parent/transform. Add transform/attachment conventions, no geometry overlap in exploded motion. Fan rotations separate keyframes; rigid product animation, not character rig. Camera lighting per fixed style template. Output render .blend with textures packed; QA preview 2–4 views and selected frames. Template is generic illustrative until reference-defined vendor-specific shapes are implemented.

### 8.3. Generic Image-to-3D

Preset: 512 low memory, 8 inference steps, 100k target faces, 512 texture. Generate selected best photo; user can compare outputs / choose another reference & seed. Use PBR materials and GLB import. Normalize asset scale/origin, camera framing, optimize mesh; check face/texture/byte limits; backup mesh remains unchanged. Orbit and simple camera animations supported; do not promise meaningful exploded parts unless segmented/reconstructed manually.

### 8.4. Existing Remotion and final video

AI Studio Blender render remains a distinct job type. Future option to compose generated video/transparent frames as an asset in existing chart/conclusion compositions; use current export presets and explicit data source, never generate benchmark metrics via LLM. Start 720p/24 and H.264; render image sequence as recoverable output and encode via ffmpeg. H.264 no alpha; optional PNG sequence/ProRes 4444 later after verification (existing chart exporter already supports ProRes). Verify color/alpha in DaVinci Resolve before advertising.

---

## 9. Налаштування MacBook

All commands here are **planned**, not executed by me. Do in order; finish each smoke test before integrating. No broad system changes or installation on user's Mac until approval. Use a separate Git branch when implementation starts.

### A. Existing app baseline

```bash
cd edgy-benchmark-studio
git status --short
git log -1 --oneline
node -v
npm -v
# Existing Node 24 meets package.json >=22.12.0; only if needed:
npm ci
npm test
npm run build
npm run backend:build
```

Check app `npm start`, UI at http://127.0.0.1:5173, library API `http://127.0.0.1:4175/api/library/status`, renderer health `http://127.0.0.1:4174/api/health`. Preserve current env/credentials and stop services via Ctrl+C. Do not call `check:cloud` or `db:migrate` against Neon without confirming target. Existing docs mention prior successful verification, not today's results.

### B. Install/check native tools

```bash
uname -m                      # arm64
which -a brew node uv ollama docker ffmpeg
brew --prefix                 # confirm actual architecture; don't install a second brew blindly
xcode-select -p
uv --version
ollama --version
ffmpeg -version
docker compose version
docker version
```

Blender not found at standard path on inspection. Install ARM build from https://www.blender.org/download/ (or `brew install --cask blender` if your Homebrew is configured for arm64). Recommended stable version; verify current addon support. Do not install Python 3.11 globally just for MLX: uv creates isolated venv.

```bash
# after Blender is installed
/Applications/Blender.app/Contents/MacOS/Blender --version
```

Use Xcode command line tools if missing: `xcode-select --install`. Current tools at /usr/local/bin may originate from older installations; check actual architecture where needed (`file`, `which -a`). Use existing Docker Desktop for personal local dev if healthy and permitted by its licensing, or install free Colima later if needed. Avoid running two Docker engines simultaneously.

### C. Ollama + Muse

Start installed Ollama app (update via official https://ollama.com/download/mac if current installed version does not support Muse/MLX). Ensure loopback only. No sign-in or cloud store is required for local tags.

```bash
open -a Ollama
curl -fsS http://127.0.0.1:11434/api/tags
ollama pull muse-glimmer:30b-mlx
ollama show muse-glimmer:30b-mlx
ollama run muse-glimmer:30b-mlx
```

Use one model at a time. Optional fallback:
```bash
ollama pull qwen3.5:9b
```

Test structured schema:
```bash
curl -fsS http://127.0.0.1:11434/api/chat \
  -H 'Content-Type: application/json' \
  -d '{"model":"muse-glimmer:30b-mlx","stream":false,"keep_alive":0,"options":{"num_ctx":4096},"messages":[{"role":"user","content":"Return a JSON object with the name of Blender scripting language and nothing else."}],"format":{"type":"object","properties":{"language":{"type":"string"}},"required":["language"]}}'
ollama ps
```

Expected parseable object `{"language":"Python"}` in message.content. Actual exact output can vary. Tool-call smoke: send a harmless registered local function e.g. `get_scene_info` mock, check model emits tool call, validate arguments, return mock result and get final message. Vision smoke: read own photo as base64 with SDK/HTTP images array; verify fan count/color. Record pass/fail, model load/unload, wall time. Do not assume all MLX tags support every option. If structured output/tool calls fail try server/tool schema fixes, default non-MLX Muse tag, or Qwen; use bounded validated JSON retry. Never enable cloud model automatically.

```bash
ollama stop muse-glimmer:30b-mlx
ollama ps
memory_pressure
```

### D. Local services: PostgreSQL + SearXNG

Recommended local compose profile (we will create `infra/local/compose.yml` and settings during Phase 1):
- postgresql stable supported major (e.g. postgres:17), bind `127.0.0.1:55432:5432`, named persistent volume, DB `edgy_local`, strong local password from ignored env, health check;
- searxng ARM-compatible image pinned to tested digest after spike, bind `127.0.0.1:8888:8080`; config with `use_default_settings: true`, `search.formats: [html, json]`, localhost only, strong secret, no open public instance.
- No credentials in repo; add private env examples. Docker Compose on ARM may use Linux VM RAM; reserve only as needed. Validate actual image architecture. If Docker overhead is high, use native PostgreSQL + tested SearXNG alternative after discussion.

After we add these files:
```bash
docker compose -f infra/local/compose.yml up -d
docker compose -f infra/local/compose.yml ps
curl -fsS -G http://127.0.0.1:8888/search \
  --data-urlencode 'q=XFX RX 5700 XT THICC III Ultra dimensions' \
  --data 'format=json'
curl -fsS -G http://127.0.0.1:8888/search \
  --data-urlencode 'q=XFX RX 5700 XT THICC III Ultra teardown' \
  --data 'categories=images' --data 'format=json'
```

For local DB migration, explicitly set BOTH `DATABASE_URL` and `DATABASE_URL_DIRECT` to local addresses in shell/launcher (current config loads .env.local then .env, OS variables have priority). The compose profile will provide credential setup; **do not run unqualified `npm run db:migrate` if Neon credentials are loaded**. For example with your actual local secret in an ignored env file:

```bash
# illustration only: substitute URL with actual local password (URL-encoded)
export DATABASE_URL='postgresql://edgy:LOCAL_SECRET@127.0.0.1:55432/edgy_local'
export DATABASE_URL_DIRECT="$DATABASE_URL"
npm run db:migrate
```

Future scripts `db:migrate:local` guard expected host/port/database and refuse Neon. Manual verification `psql` via local host/db and count tables; do not print secret. Existing Neon profile unaffected.

SearXNG is free software, not guaranteed unmetered upstream internet data: throttling/403 and missing images may happen. Support user-supplied references if search fails and capture source URLs. Do not scrape authenticated sites or bypass restrictions.

### E. Blender & MCP smoke

```bash
BLENDER_BIN=/Applications/Blender.app/Contents/MacOS/Blender
"$BLENDER_BIN" -b --factory-startup --python-expr \
  "import bpy; print(bpy.app.version_string)"
```

For live addon test (optional for headless MVP but included in development):
```bash
uvx mcp-for-blender==2.7.0 install-addon
```

Check official repository if version changes; use identical MCP package/addon versions. Open new disposable .blend → Preferences/Add-ons → enable MCP for Blender → N sidebar → Start MCP Server (localhost only). Disable cloud integrations/telemetry.
```json
{
  "mcpServers": {
    "blender": {
      "command": "uvx",
      "args": ["mcp-for-blender==2.7.0"],
      "env": {"DISABLE_TELEMETRY": "true"}
    }
  }
}
```
In worker use official MCP TypeScript client stdio and call `listTools()`, then allowed non-mutating scene info/status. Confirm addon port and transport; do not expose port outside localhost. Later smoke execute trusted script with validated data in disposable scene only. Background mode doesn't require installed addon.

Blender preview settings: Eevee (verify engine enum for installed version) vs Cycles CPU/Metal; select Metal in Blender Settings → System → Cycles Render Devices for eligible GPU. Run tiny 720p test still, then 120–240 frames. **Metal GPU compatibility/performance must be measured on this M1 Max**, not inferred from M5 benchmarks.

### F. TRELLIS.2 MLX optional, after procedural MVP works

Prefer separate directory outside Git. Start only after Muse and Blender basic pipeline stable. Community port, not guaranteed stable on all machines. Request access to gated DINOv3 weights first, free account; review actual model licence for monetized video/product. Check free storage before downloads because model caches may grow.

```bash
mkdir -p ~/AI
cd ~/AI
git clone https://github.com/lyonsno/trellis2mlx.git
cd trellis2mlx
git rev-parse HEAD               # record tested commit
uv venv .venv --python 3.11
source .venv/bin/activate
uv pip install -e .
uv pip install huggingface_hub
hf auth login
hf download microsoft/TRELLIS.2-4B
hf download microsoft/TRELLIS-image-large
hf download facebook/dinov3-vitl16-pretrain-lvd1689m
python generate.py --help
```

Use safe own single-object photograph png/jpg. Close heavy apps and unload Ollama.
```bash
ollama stop muse-glimmer:30b-mlx
PYTHONPATH=. python generate.py \
  --image /absolute/path/photo.png --output preview.glb \
  --seed 42 --steps 8 --no-cascade \
  --target-faces 100000 --texture-size 512 \
  --simplify-first --no-hole-fill --repair-exterior-surface \
  --save-checkpoints checkpoints/preview-01
deactivate
```
Import GLB in Blender (File → Import → glTF). Record time/pressure, texture correctness, backside errors. No need for 1024 cascade until 512 stable. Alternative port: https://github.com/sanchez-kim/trellis-silicon (MPS + Metal) with its own README, not installed simultaneously. A good single-view mesh is not multi-view CAD; test front/side/back. Persist local tested commit, model SHA and command line in verification document. Native tool versions/paths should be configurable.

### G. Future consolidated start scripts (NOT present yet)

```bash
npm run start:local-ai       # planned launcher: local profile, app, optional renderer/worker
npm run ai:worker            # planned separate worker
npm run ai:check             # planned dependency and pipeline smoke diagnostics
```

Suggested configuration additions (server-only; use .env.local-ai ignored by Git or explicit launcher):
```dotenv
EDGY_MODE=local
AI_STUDIO_ENABLED=true
AI_MODEL=muse-glimmer:30b-mlx
AI_CONTEXT=4096
OLLAMA_URL=http://127.0.0.1:11434
SEARXNG_URL=http://127.0.0.1:8888
BLENDER_BIN=/Applications/Blender.app/Contents/MacOS/Blender
TRELLIS_DIR=<HOME>/AI/trellis2mlx
AI_ARTIFACT_ROOT=<HOME>/.local/share/edgy-studio/artifacts
AI_MAX_CONCURRENT_JOBS=1
LANGSMITH_TRACING=false
```
Do not put auth secrets in VITE_ vars, source control, user-facing logs. Validate local only endpoints/paths; auto-discovery UI exposes readiness and installation steps rather than running unknown installers with privileges. No auto-downloads of 19 GB models without explicit consent.

---

## 10. Етапи розробки та Definition of Done

Indicative estimates of **focused engineering sessions**, not a promise; actual install/Metal issues can change them. Work in small commits and separate branch `feature/ai-3d-studio` after plan approval. No implementation, installs or migrations performed in this analysis.

| Phase | Tasks | Acceptance / deliverable |
|---|---|---|
| 0 — Baseline and environment spike (1–2 sessions) | Verify baseline npm build/tests, verify toolchain, Muse text/vision/tool/structured output, Blender headless, Docker SearXNG; choose exact tested versions. | Local smoke log with exact versions, no existing data changed; blocked dependencies clearly visible. |
| 1 — Foundation & fourth workspace (2–3) | New `/ai-studio` UI, Zod contracts, Nest module, proxy mapping, local DB profile with additive migrations, local principal + RBAC policy, artifact store, worker claim + queue. | User can open tab directly/reload/back-forward, old workspaces unaffected; fake worker consumes job, progress survives restart, only owned resources visible. |
| 2 — Model & research (2–4) | Ollama provider, structured LLM response, unload manager, model readiness, search adapter, bounded public image download, evidence and source review. | Exact SKU test returns reference gallery + spec with sources; no invented dimensions; no network AI inference and no off-mode tool calls. |
| 3 — Procedural Blender (3–5) | GPU SceneSpec/template, trusted headless Python, 2–4 view still render, orbit/fan/explode, optional MCP adapter smoke, QA correction. | Editable .blend with named components, turntable and exploded frame tests; user can inspect/revise spec; unsupported shape gracefully flagged. |
| 4 — Full local animation workflow (2–4) | LangGraph orchestration, bounded retry and pause/approval, cancellation/lease recovery, resource scheduler, frame sequence and encoding; output downloads. | End-to-end user input → refs → preview → approval → MP4; one heavy job at a time, no arbitrary execution; restart/cancel tested. |
| 5 — TRELLIS MLX (2–4+) | Install spike, provider config, GLB import and preview/render, memory transitions, fallback. | Single object on M1 Max produces usable GLB + turntable, or explicit failure + manual procedural path. No guarantee arbitrary multi-view fidelity. |
| 6 — Usability and reusable assets (2–4) | History, edit/regenerate, asset library, 3D preview, clean settings, export/manifests, backup/cleanup. | Usable in real EDGY video, reproducible outputs, no regression to existing charts. |
| 7 — Windows & RTX 5080 (later) | CUDA-compatible providers, capability registry, path handling, NVIDIA/OptiX smoke. | Same job contracts & UI, backend/provider differences isolated. |
| 8 — Public auth / SaaS hardening (later) | Real users, workspaces, backend authorization, legacy migration, asset access, auth and invitations; frontend deployment. | Cross-user isolation tests pass for **all** routes; cloud computing not required yet. |
| 9 — Cloud/hybrid (optional) | Remote worker auth/HTTPS, object storage, GPU pool, queues, sandboxing, quotas/usage/credits. | Browser anywhere works, private local workers optional, no unauthenticated local bridge, costs bounded. |

Recommended first sprint: Phases 0–1 + one tiny proof of Blender output early. Do not spend days on big abstractions before proving that Muse can produce a correct spec and Blender can render it. Start from XFX RX 5700 XT (exact variant supplied by user) or generic GPU with clearly marked approximate geometry. Compare against user reference. Once results produce useful YouTube assets, expand model library.

### MVP end-to-end acceptance checklist

- [ ] Existing `npm test`, `npm run build`, `npm run backend:build` pass; direct navigation and old editors unaffected.
- [ ] AI workspace disabled gracefully when not configured, no need to install Ollama/Blender to use benchmarks.
- [ ] Real local owner bootstrap and RBAC guard; another simulated workspace cannot access any AI records/files.
- [ ] Job creation returns 202, survives refresh and service restart; progress, typed errors, cancel, retry, heartbeat and duplicate claims tested.
- [ ] Model selection is actual available local capability, no hidden cloud.
- [ ] One actual reference search + manual reject mismatched SKU; source provenance & assumed dimensions visible.
- [ ] M1 Max can run Muse with vision; unload before TRELLIS/Blender rendering; record swap/pressure and elapsed.
- [ ] Editable GPU scene and basic render: .blend + preview images + MP4; frame count/duration, fan count, assembled/exploded/reassembled motion verified.
- [ ] User-facing download uses correct content type / safe scoped path. No passwords, tokens, absolute paths or user images leaked in logs.
- [ ] Generic mesh adapter independently passes 512-size generation or explicitly reports setup issue. It is not a blocker for initial GPU procedural MVP.
- [ ] Documentation: local setup, diagnostics, troubleshooting, reset/cancel without deleting assets, known limitations and tested versions.

---

## 11. Тестова стратегія та безпека

Testing layers:
- Unit (Vitest): Zod schema validation, units/ranges, animation timing, route selection, evidence confidence, memory policy, output keys, authorization matrix, job transitions/timeout/retry/idempotency.
- DB integration (PGlite for pure migrations existing pattern; real local PostgreSQL necessary for locking/lease concurrency): two tenant fixtures, mixed IDs, safe queries/storage authorization, migration/down/rollback rehearsal, race/claim/cancel, old token write rejection.
- Frontend (React Testing Library): route nav/current draft, no worker, reference upload states, job progress/history, cancel/retry, approval and artifact display, no duplicate job submit.
- Worker contract tests: fake LLM/search/Blender/mesh providers, no network/installed AI dependency by default. Stub deterministic outputs, reject malformed model output, timeout and cancellation cleanup.
- Real smoke tests explicitly opted in: local Ollama (text + image + actual tool calling), SearXNG, headless Blender, local MCP, TRELLIS. Never run live cloud writes as normal npm test. Record installed versions, GPU utilization, sample timing, memory, logs sanitized.
- Visual QA: compare reference and multiple renders; check exact verified attributes, fan count, component bounds, camera framing, false texture/logos, animation clipping/intersections. User reviews before final; do not extrapolate internal dimensions. ffprobe confirms codec/dimensions/fps/duration; manual DaVinci check.
- Performance: measure model load time, token throughput, search duration, per-stage RSS, swap/memory pressure, GPU render sec/frame, artifact bytes, recovery. Distinguish measurements vs estimates. Benchmark on M1 Max first, then RTX 5080.

Security requirements from start:
1. Local listener only, Host/Origin validation (existing) plus token/CSRF for mutating endpoints, no wildcard CORS or port forwarding. Distinct local/public operating mode validated at startup.
2. Treat every web result/page/model response as **untrusted data**. Prevent prompt injection from triggering external sends, shell commands, MCP calls, path accesses, approved model changes. Tool allowlist, JSON schema, bounded iterations; no raw model instructions executed.
3. Web downloads only public HTTP(S) URLs with credential-free scheme and strict DNS/IP validation including redirects, DNS rebinding mitigation, private/link-local/metadata targets blocked, max bytes/time/decode pixels/type; no cookies/auth from user's browser reused; reject risky file formats, no arbitrary PDF execute. Search name query goes to external upstream; user photos remain local. User can turn search off.
4. Isolate processes by job temp directory with allowed paths, no arbitrary arguments/command strings (spawn executable + fixed argv), avoid shell, fixed Blender scripts, disable auto-run embedded Python on untrusted .blend, constrain file sizes and output paths. Never send user inputs to production admin/worker tool. For cloud use dedicated sandboxed per-job container/VM, least privileges, no secrets/mounts unrelated to job; untrusted renderer workload is a high-risk isolation surface.
5. GPU workers are scoped to owner or tenant/pool; validate lease token, artifact ownership, replay/time limits; outbound TLS in remote mode; do not publicly expose Ollama/MCP.
6. Tenant queries, asset authorization, session CSRF/HTTPS, rate limit/quotas before public deployment. Authorization also at websocket/SSE/file downloads and backups, not only UI.
7. Source licensing: prefer user photos / official specs as evidence, keep origin and rights metadata, not assume downloads/licensed model outputs are automatically suitable for public/paid product. Respect TRELLIS dependency licenses (DINOv3 gated and separate) and Hunyuan/stability licenses if used. Model licence != rights to vendor's photo/brand. Manual review before publishing commercial videos.

---

## 12. Перехід на RTX 5080, cloud, hybrid

### 12.1. Provider matrix

| Domain | Local Mac | Local Windows RTX 5080 | Later cloud worker |
|---|---|---|---|
| LLM | Ollama MLX/Metal, Muse 30B quantized | Ollama CUDA/offload, models fitting 16 GB or smaller | Self-hosted model server or explicitly chosen paid API |
| Mesh | TRELLIS.2 MLX | CUDA-compatible 3D model / tested low-VRAM TRELLIS config | Larger VRAM tested CUDA worker |
| Scene/render | Blender CLI Metal / Eevee and optional MCP | Blender CLI OptiX/Eevee, optional MCP | isolated headless Blender/CUDA-compatible rendering |
| Search | local SearXNG + optional browser | same | server-side controlled search |
| Queue | local durable PostgreSQL | local or server queue | server queue/pool; Redis/BullMQ only if needed |
| Storage | filesystem + Drizzle metadata | filesystem or authenticated upload | bucket adapter, signed URLs |
| Identity | server-side local owner | local user / paired account | authenticated user + workspace membership |

RTX 5080 has 16 GB VRAM, not enough to assume 19 GB Muse file fits wholly on GPU; choose smaller tag, quantization or CPU offload, benchmark 32 GB host RAM. 64 GB upgrade may help. Likewise TRELLIS CUDA must verify version-specific VRAM constraints; no promise every pipeline fits. Keep user workflow identical.

### 12.2. Later deployment shape

```mermaid
flowchart TD
  U[Browser - any device] --> A[Auth + Nest API + Web frontend]
  A --> D[(PostgreSQL: tenants/jobs/permissions)]
  A --> S[(Private object storage)]
  W[Own paired Mac / RTX worker] -->|outbound HTTPS claim + heartbeat| A
  C[Cloud GPU worker pool] -->|scoped job lease| A
  W -->|scoped asset transfer| S
  C -->|scoped asset transfer| S
```

Web frontend never directly connects to user localhost from arbitrary web origin. For local-first install app runs locally. Hybrid deployment requires explicit pairing: owner initiates short-lived code/device authorization, worker gets scoped/revocable credential, advertises hardware and allowed workspace, outbound authenticated connection/polling, no public port open. User chooses execution preference `local`, `own_remote`, or `cloud` and sees cost/privacy. No automatic fallback to paid cloud; explicit consent and budget.

Cloud mode runs workflow/provider on rented server; no client installs or GPU requirement. Costs compute, queue idle, storage/egress/ops even if AI weights free. Select provider after measuring actual job runtime and quality; build usage ledger, quotas and credits with reservation/refund policy. Avoid adding billing before product value. For local, optional private worker no GPU cost to platform but device electricity and downloads remain. Add multi-tenant isolation and privacy before public beta; current application cannot be exposed unchanged.

---

## 13. Ризики та рішення для погодження

| Risk | Mitigation |
|---|---|
| Muse 30B + context + OS beyond memory | one model at time; small context, bounded images, fallback, pressure telemetry; no forced wired-memory tweaks |
| TRELLIS community MLX installation/gated model | install after procedural baseline, record tested commit, alternative MPS/SF3D, no paid substitution |
| Inaccurate SKU / shape | source review, exact vendor/variant, explicit unknowns, procedural templates, multiple QA views |
| Single view mesh lacks internals | no promise exploded; trusted segmentation/procedural build; manual reference/drawings |
| Local DB vs actual Neon project | одна база на запуск; схема й ID готові до перенесення (§6.4); міграції спочатку на тестовій гілці |
| Current Remotion queue runs independently | resource lease roadmap; initially no simultaneous heavy runs; preserve benchmark functionality |
| Wrong or insecure generated script | typed declarative specs, trusted Blender scripts, validation, bounded job worker, no arbitrary LLM code |
| Time & disk consumption | explicit render approval, low previews, project-level quotas/cleanup, monitor disk; model downloads separate |
| Too ambitious SaaS | modular backend, identity boundaries and providers now; real auth, remote dispatch, cloud only after proven results |
| Copyright/licensing | record sources and licences, verify gated dependencies and reference publication rights before monetization |

**Proposed decisions for Vadym to approve before coding:**
1. Name and route: AI 3D Studio in existing EDGY Benchmark Studio, `/ai-studio`.
2. First development target local Mac; current app remains usable; no Electron or new UI framework.
3. Muse Glimmer 30B MLX default with Qwen 3.5 9B fallback, user-selectable local only.
4. Procedural editable GPU scene and headless Blender as first real target; Blender MCP for interactive local edits; TRELLIS MLX next.
5. **Погоджено:** прототип на локальній PostgreSQL; можливе перенесення AI-даних у наявну базу Neon враховане за §6.4.
6. Initial local owner bootstrap with workspace-scoped DB and RBAC; real login/registration/team invitations in SaaS phase; no public deploy before full tenant isolation.
7. API durable jobs + single separate worker, no Redis in first iteration. Preview mandatory, full render explicit.
8. First sample GPU (choose actual exact vendor model + own reference images). Goal: one usable 10 second EDGY animation before adding advanced chat, asset catalogue or second GPU worker.

If approved, next work starts on feature branch with Phase 0. No commit/push, cloud migrations, dependency installs, rendering processes or code changes were performed in this analysis.

---

## 14. Джерела та статус перевірки

### Repository evidence

Reviewed source files and local metadata at commit `3033256`. Existing documentation on previous test runs is informative, not new verification. The concrete code paths in §1 were observed locally. Current repository read-only access prevented creating this document directly in `docs/` and running write-producing build/tests. This document is delivered separately; recommended destination is `docs/AI-3D-STUDIO-PLAN.md`.

### Primary external documentation

Checked for model availability, tooling or setup guidance; exact local software versions / commands still require smoke testing on M1 Max.

- Muse Glimmer model and MLX tags: https://ollama.com/library/muse-glimmer and https://ollama.com/library/muse-glimmer/tags
- Qwen fallback/comparison: https://ollama.com/library/qwen3.5 and https://ollama.com/library/qwen3.6
- Ollama macOS: https://ollama.com/download/mac
- Ollama structured outputs/vision: https://docs.ollama.com/capabilities/structured-outputs
- Ollama model memory control: https://docs.ollama.com/faq and https://docs.ollama.com/api/generate
- Ollama streaming/tool calls: https://docs.ollama.com/capabilities/streaming
- LangGraph.js: https://docs.langchain.com/oss/javascript/langgraph/quickstart
- MCP TypeScript SDK: https://github.com/modelcontextprotocol/typescript-sdk (verify SDK major & stdio imports)
- Blender MCP: https://github.com/ahujasid/mcp-for-blender (2.7.0 addon install documented; pin/test actual release)
- Blender CLI: https://docs.blender.org/manual/en/latest/advanced/command_line/render.html
- Blender GPU rendering: https://docs.blender.org/manual/en/latest/render/cycles/gpu_rendering.html
- SearXNG API: https://docs.searxng.org/dev/search_api
- SearXNG container: https://docs.searxng.org/admin/installation-docker.html
- TRELLIS.2 original: https://github.com/microsoft/TRELLIS.2
- TRELLIS.2 MLX community port: https://github.com/lyonsno/trellis2mlx
- Alternative Metal port: https://github.com/sanchez-kim/trellis-silicon
- DINOv3 access/licence: https://huggingface.co/facebook/dinov3-vitl16-pretrain-lvd1689m and https://github.com/facebookresearch/dinov3/blob/main/LICENSE.md

### Prior prototype

The earlier EDGY 3D Studio starter archive created in this conversation is an experimental reference (TypeScript LangGraph flow + trusted Blender GPU scene template). Its typecheck, scene creation and two test frames were verified in Linux using Blender CPU; full M1 Max integration was not tested. We should reuse useful ideas/code selectively **after review**, not merge the archive wholesale. It lacks durable queue, authentication, tenant scope and robust public deployment boundaries.

**Conclusion:** repo already has the right core architecture. Keep the MVP local, but build a durable and secure execution boundary from the start. This is a plan for approval, not a claim that the integrated AI Studio works today.
