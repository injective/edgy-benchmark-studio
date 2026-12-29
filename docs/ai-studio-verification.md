# AI 3D Studio — перевірки

## Phase 0 — 29.12.2026, MacBook M1 Max 32 ГБ (завершена, крім SearXNG)

Гілка `feature/ai-3d-studio`, базовий коміт `3033256`.

### Середовище

| Компонент | Результат |
| --- | --- |
| macOS / арх. | 26.7.3, arm64 |
| Node / npm | v24.21.0 (arm64) / 11.19.0 |
| Homebrew | 7.0.14 у `/usr/local` — це Intel-версія (Rosetta); `/opt/homebrew` відсутній |
| uv | 0.11.21 (arm64) |
| Ollama | 0.40.25, universal; слухає `*:11434`, тобто на всіх інтерфейсах |
| ffmpeg | 8.1.2, x86_64 |
| PostgreSQL | 18.4 з Intel Homebrew (x86_64), уже працює на `127.0.0.1:5432` |
| Docker | CLI 29.2.1, Compose 5.1.0; daemon не запущений |
| Blender | 5.2.6 LTS arm64 з download.blender.org, SHA-256 збігся, notarized |
| Вільне місце | 107 ГіБ |

### Базовий стан застосунку

- `npm test` 96/96, `tsc --noEmit`, `npm run build`, `npm run backend:build` — проходять.
- `npm start`: frontend і backend стартують. `/api/library/status` → `configured: false`: на цьому Mac немає `.env` чи `.env.local`, Neon не підключений.
- Renderer падав, якщо існував `dist/` (shell розгортав `./dist/**`). Виправлено лапками в `package.json`; `npm run renderer` → `/api/health` 200.

### Smoke локальної LLM (`gpt-oss:20b`, замінник; Muse не перевірявся)

- Structured output: `{"language": "Python"}`, 10.4 с разом із завантаженням.
- Tool call `get_scene_info`: коректний, 0.8 с.
- Після `keep_alive: 0` модель вивантажена (`ollama ps` порожній).
- Vision не перевірявся.

### Зовнішні назви з плану

| Назва | Результат |
| --- | --- |
| `muse-glimmer:30b-mlx` (19 ГБ), `muse-glimmer:30b` (18 ГБ) | існують; vision і tools заявлені |
| `qwen3.5:9b` (~6.6–7.6 ГБ) | існує |
| `mcp-for-blender` | на PyPI є 2.7.0; найновіша 2.7.1 |
| `lyonsno/trellis2mlx`, `sanchez-kim/trellis-silicon` | репозиторії існують; активність не оцінена |
| Остання версія Blender | не перевірена (blender.org відповів 403) |

### Smoke Blender headless (тестова сцена з простих примітивів, 720p)

- Eevee (`BLENDER_EEVEE`): кадр 0.8 с (перший запуск 3.8 с).
- Cycles Metal, GPU M1 Max, 64 samples: кадр 2.4 с (перший запуск 96 с).
- 240 кадрів Eevee: 100 с; H.264 1280×720, 24 fps через ffmpeg.
- `.blend` і `.glb` зберігаються.
- На реальній моделі з матеріалами час буде більшим.

### Smoke Muse (`muse-glimmer:30b-mlx`, digest `015fa21845be`, context 4096)

| Тест | Результат | Час |
| --- | --- | --- |
| Structured output | `{"language": "Python"}` | 44.9 с, з них 17.4 с завантаження |
| Vision (тестовий рендер) | 3 вентилятори, PCB green, shroud dark gray — правильно | 43.5 с |
| Tool call | `get_scene_info` | 6.8 с |
| Відповідь за результатом tool | правильно: 3 fan-об'єкти | 8.6 с |

- Швидкість генерації 16–20 tok/s; 19 ГБ, 100% GPU, runner MLX.
- З моделлю в пам'яті: вільно 21%, swap 6.7 з 8 ГБ (до завантаження не вимірювався).
- Після `ollama stop` модель вивантажена.
- Vision перевірений лише на простому рендері, не на реальних фото.

### Лишилося

SearXNG — на етапі пошуку референсів.

## Phase 1 — 29.12.2026

- `npm test` 103/103, `tsc --noEmit`, `backend:build` проходять.
- Браузер: створення проєкту, demo job до `completed`, стан лишається після reload.
- Перезапуск посеред задачі: після закінчення lease друга спроба завершилась; задача в черзі теж.
- Дві задачі в черзі: одночасно виконується одна.
- Worker-маршрути: без токена 403, із браузерним `Origin` 403, через Vite proxy 404.
- Звичайний профіль: AI Studio вимкнений.

## Blender-шаблон — 29.12.2026

- Умовна тривентиляторна карта, Eevee, 1280×720.
- Preview (4 ракурси, `.blend`, `.glb`) — близько 20 с.
- Turntable 240 кадрів — 134 с, H.264 24 fps; exploded view теж пройшов.
- Скасування посеред рендера завершує процес Blender; retry доходить до `completed`.
- Знайдено й виправлено: невирізані отвори кожуха (нормалі циліндрів); бекенд не стартував через імпорт без `.js`.
