# cyber-board-report

A local-first web app for creating, editing, presenting and exporting quarterly cyber security board reports.

The app is a client-only Vite/React single-page app. There is no backend, API server, authentication service or database process. Reports are stored in the browser's IndexedDB and the app works offline once it has loaded.

![Dashboard with four quarterly reports](docs/screenshots/dashboard.png)

| Top risks slide | KPI slide |
|---|---|
| ![Top risks slide with the numbered risk matrix](docs/screenshots/slide-risks.png) | ![KPI slide with trend lines and targets](docs/screenshots/slide-kpis.png) |

| Board brief editor | Report editor (dark look) |
|---|---|
| ![Board brief editor](docs/screenshots/brief.png) | ![Report editor in the dark look](docs/screenshots/editor-dark.png) |

To try it without typing a report first, open the app and choose **Load demo data** on the empty dashboard. It adds four invented quarterly reports in the interface language.

## Local-first model

- All reports and settings stay in the current browser profile.
- The built app is static HTML, CSS and JavaScript, and it installs as an offline-capable PWA.
- Backup and import use JSON files that you download or select yourself.
- There is no multi-user sharing. Use a JSON backup to move data between browsers or machines.
- **Clearing browser site data removes your reports.** The dashboard reminds you to back up when your last backup is older than two weeks. Under **Settings → Storage protection** you can ask the browser for persistent storage, so it won't evict the data when disk space runs low.

## Features

- Guided editor for the board-report sections, with autosave. Unsaved edits are saved when you leave the page and the browser warns before you close the tab.
- Copy a section from the previous quarter's report
- Dashboard with create, duplicate, change quarter, delete (with undo), import and backup, and demo data to try the app
- Slide preview and full-screen presentation mode (arrow keys, Page Up/Down, Home/End)
- Option to hide empty slides. A section with more items than fit on one slide continues on further slides, also the top risks, which are numbered on their cards and in the risk matrix
- KPI trend lines continue from quarter to quarter: copying or duplicating a report records the previous values as history, and the KPI editor offers to add values that earlier reports hold
- Optional KPI explanation slide before the KPIs, with a short explanation per KPI
- **Board brief**: a short PDF for the board of directors, built in a visual editor. Arrange blocks such as the risk heat map, top risks with mitigation and owner, risk movement since the previous quarter, risk development over the last quarters, key figures with trend lines, KPIs and decisions on up to 5 slides. It has its own design, in a dark look for screens and a light one for paper. Blocks show the report's data and update with it. A new brief starts from a 3-slide template or from the previous quarter's brief
- Exports:
  - **PDF with selectable text** via the browser's print dialog: vector output, small files
  - **PDF image** (lossless, pixel-exact), downloaded directly
  - **PowerPoint (.pptx)** with native, editable text boxes and charts
- Optional AI writing help (see below)
- English and German interface, in a light or dark look (slides, exports and print are always light)
- Custom logo and brand colour; text colours are adjusted automatically to stay readable

## AI assistance and privacy

AI help is **off** until you pick a provider and add its API key under **Settings**. Supported providers:

| Provider | What you enter | Default model |
|---|---|---|
| [OpenRouter](https://openrouter.ai) | API key, model (e.g. `openai/gpt-4o-mini`) | `openai/gpt-4o-mini` |
| [OpenAI](https://platform.openai.com) | API key, model | `gpt-5-mini` |
| [Claude (Anthropic)](https://platform.claude.com) | API key, model | `claude-opus-5-5` |
| Azure AI Foundry / Azure OpenAI | Resource endpoint, API key, deployment name | none |
| LiteLLM / OpenAI-compatible | Base URL, model, API key (optional) | none |

Each provider keeps its own key and model, so switching back and forth doesn't lose anything. For Azure, paste the resource endpoint (`https://<resource>.openai.azure.com` or `https://<resource>.services.ai.azure.com`); the app calls the v1 chat completions API there with the deployment name as the model. A full `.../chat/completions` URL also works. With Claude Opus 5.5, Opus 5, Sonnet 5.5 and the Fable models, a declined request is automatically retried on a fallback model.

**OpenRouter provider routing** (Settings, under the model) decides which hosting providers OpenRouter may use: preferred providers in order, providers to never use, whether to fall back to others, only providers that don't train on prompts, only zero data retention endpoints, and price, throughput or latency as tie-breaker. To pin a model to one host, enter that host as the only preferred provider and turn fallbacks off. The names are the provider slugs from the model's page on openrouter.ai.

**LiteLLM and other OpenAI-compatible servers** (vLLM, Ollama, LM Studio, an internal gateway) work through the "LiteLLM / OpenAI-compatible" provider. Enter the server root (`https://litellm.example.com`), its `/v1` URL or the full `/chat/completions` URL. The server has to allow requests from the app's origin (CORS); the LiteLLM proxy does by default.

### Allowing more AI hosts (`AI_CONNECT_SRC`)

The app's Content-Security-Policy only lets it talk to the built-in providers. To reach your own server, add its origin to `AI_CONNECT_SRC` (space or comma separated, e.g. `https://litellm.example.com http://localhost:4000`; `https://*.corp.example` also works). Only origins are accepted, no paths.

- **Docker:** set it as an environment variable; it is applied when the container starts (see `compose.yaml`). An invalid value stops the container with an error.
- **GitHub Pages:** set a repository variable `AI_CONNECT_SRC`; the next deployment includes it.
- **Any other static host:** set it when building, e.g. `AI_CONNECT_SRC="https://litellm.example.com" npm run build`.

If a request is blocked by the policy, the app says so and names the missing origin.

When you use an AI action (Fill, Rephrase, Summarize, Extend), the app sends the field text **and the rest of the report** (as context) straight from your browser to the provider you selected (with OpenRouter, also to the model's provider). Nothing is sent otherwise.

- **Redaction rules** replace sensitive terms (company, product or people names) with placeholders before anything is sent, and swap them back in the answer. Matching ignores case and only replaces whole words; longer terms are replaced first. If you leave the placeholder empty, a neutral token like `[ENTITY_1]` is used.
- **"What's sent?"** under each AI-enabled field shows the exact redacted request before you send anything.
- API keys are stored in this browser only, unencrypted like the rest of the local data: anyone with access to the browser profile can read them. They are **left out of backups** unless you explicitly tick it when exporting. When importing a backup, AI settings and keys are never preselected.

## Quick start

Prerequisites: Node.js 24 (see `.nvmrc`) and npm 10+.

```bash
npm install
npm run dev        # http://127.0.0.1:5173
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run build` | Type-check and production build into `dist/` |
| `npm run preview` | Serve `dist/` locally |
| `npm run typecheck` | TypeScript only |
| `npm run lint` | ESLint 10 (TypeScript, React hooks, jsx-a11y) |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | End-to-end smoke tests against the production build (Playwright; run `npx playwright install chromium` once) |

The app uses hash routes and relative asset paths, so it works on any static host, including under a sub-path.

## Docker

```bash
docker compose up --build
# or
docker build -t cyber-board-report:local .
docker run --rm -p 8080:8080 --read-only --tmpfs /tmp --tmpfs /var/cache/nginx \
  -e AI_CONNECT_SRC="https://litellm.example.com" cyber-board-report:local
```

Open http://127.0.0.1:8080. The image serves the static build with unprivileged nginx on port 8080. It sends a strict Content-Security-Policy (as a header; extra AI hosts via `AI_CONNECT_SRC`, see above), other security headers and gzip. Compose runs the container read-only with all capabilities dropped. The container stores no application data.

## Data backup

**Backup** (dashboard or settings) downloads a JSON snapshot. You choose what to include: reports, display name, logo, colour, AI settings (provider, models, endpoints, routing) and redaction rules, the API keys (off by default), and language.

**Import** on the dashboard restores a snapshot or a single exported report. You choose what to restore. If an imported report ID already exists, the import gets a new ID instead of overwriting.

The file format and schema versioning are documented in [docs/data-model.md](docs/data-model.md).

## Security notes

- The app is designed for local use and local browser storage. It has no server-side access control, central backups, audit logs or collaboration permissions.
- The built `index.html` carries a Content-Security-Policy that only allows same-origin resources plus the AI providers (`https://openrouter.ai`, `https://api.openai.com`, `https://api.anthropic.com` and Azure's `*.openai.azure.com`, `*.services.ai.azure.com`, `*.cognitiveservices.azure.com`) and any origins in `AI_CONNECT_SRC` for AI requests. The Docker image sends the policy as a header only (filled in at start), plus `frame-ancestors 'none'`. Keep `CONTENT_SECURITY_POLICY` in `vite.config.ts` and `nginx.conf` in sync.
- Imported data is validated field by field. Logos must be image data URLs, so an imported file can't make the app load remote resources.
- Treat exported JSON, PDF and PPTX files as sensitive board material.

## CI, packages and Pages

`.github/workflows/release.yml` (all actions pinned to commit SHAs):

- On pull requests to `main` or `dev`: lint, unit tests, build, `npm audit --omit=dev`, Playwright e2e tests.
- On pushes to `main` or `dev`: the same checks, then publish a multi-arch Docker image (`linux/amd64`, `linux/arm64`) to GitHub Container Registry and deploy GitHub Pages.
- On `v*.*.*` tags and published releases: the checks, then a versioned image.

Image name: `ghcr.io/<owner>/<repo>`, tagged `latest` (default branch), branch name, semver and `sha-<commit>`.

Dependabot (`.github/dependabot.yml`) opens weekly update PRs against `dev` for npm, GitHub Actions and the Docker base images.

### Versioning

The app follows [semantic versioning](https://semver.org). The `version` in `package.json` is the only place it is set: it is built into the app and shown at the bottom of the dashboard. Production shows it as is (`0.2.0`), the dev build adds `-dev` (`0.2.0-dev`).

To release:

1. On `dev`, bump the version with `npm version minor --no-git-tag-version` (or `patch` / `major`), which updates `package.json` and `package-lock.json`, and commit.
2. Merge `dev` into `main`.
3. Tag the merge commit on `main` with the same version, e.g. `git tag v0.2.0 && git push origin v0.2.0`. CI checks that the tag matches `package.json` and publishes the Docker image tagged `0.2.0` and `0.2`.

### Production and dev deployments

| Branch | GitHub Pages | Docker tag |
|---|---|---|
| `main` | `https://<owner>.github.io/<repo>/` | `latest`, `main` |
| `dev` | `https://<owner>.github.io/<repo>/dev/` | `dev` |

Work on `dev` (or on feature branches merged into `dev`), check it on `/dev/`, then merge `dev` into `main` to release.

GitHub Pages serves one site per repository and every deployment replaces the whole site. So each push to either branch builds **both** branches and publishes them together. Pages also skips a deployment whose build version (normally the commit SHA) was deployed before, which happens whenever `main` and `dev` point at the same commit. The workflow therefore deploys through the Pages API using a marker commit that is unique per run: it has the same tree and is not on any branch. To redeploy manually, run the workflow from the Actions tab on `main` or `dev`.

The dev build is made with `VITE_APP_CHANNEL=dev`. Because it shares the browser origin with production, it:

- uses its own IndexedDB database (`cyber-board-reports-local-dev`), so dev data never mixes with production reports;
- shows a "Development version" banner, "(Dev)" in the tab title and its own PWA name;
- is excluded from production's service-worker navigation fallback, so `/dev/` always loads the dev app.

Setup (already done for this repository): set the Pages source to **GitHub Actions**, and allow both `main` and `dev` under **Settings → Environments → github-pages → Deployment branches**.

## Tech stack

| Layer | Technology |
|---|---|
| App shell | Vite 8 + React 19 |
| Language | TypeScript 6 (strict) |
| Styling | Tailwind CSS 4 |
| Charts | Recharts |
| Persistence | IndexedDB |
| Exports | Browser print (vector PDF), jsPDF + html2canvas-pro (image PDF), PptxGenJS (PowerPoint) |
| Offline | vite-plugin-pwa (Workbox) |
| Icons | lucide-react |
| Tests | Vitest, Testing Library, fake-indexeddb, Playwright |

## Project structure

```text
src/
├── pages/                  # Dashboard, editor, slide viewer, brief editor, settings
├── components/
│   ├── brief/              # Board brief: block registry, blocks, canvas, properties
│   ├── dashboard/          # Report cards, backup dialogs, backup reminder
│   ├── editors/            # One editor per report section
│   ├── export/             # Export dialog, progress, useReportExport hook
│   ├── slides/             # Slide registry, palette, frame and slide components
│   ├── settings/           # Sections of the settings page (branding, AI, redaction)
│   └── ui/                 # Modal, ConfirmDialog, Toast, ActionMenu, AiTextarea, NumberInput
├── lib/
│   ├── storage.ts          # IndexedDB persistence, backup/import
│   ├── reportFactory.ts    # Report creation, validation and schema upgrades
│   ├── brief*.ts           # Board brief: templates, grid logic, computed figures
│   ├── kpiHistory.ts       # KPI history carried over from earlier reports
│   ├── demoData.ts         # Invented reports for "Load demo data"
│   ├── appearance.ts       # Light, dark or system look
│   ├── useAutosave.ts      # Debounced autosave that never drops edits
│   ├── ai.ts               # AI prompts and redaction
│   ├── aiProviders.ts      # AI providers (OpenRouter, OpenAI, Claude, Azure, LiteLLM) and requests
│   ├── connectSrc.ts       # AI_CONNECT_SRC parsing for the CSP
│   ├── exportPdf.ts        # Image PDF export
│   ├── exportPptx.ts       # PowerPoint export
│   ├── i18n/               # Typed en/de dictionaries
│   └── …
├── styles/globals.css
├── App.tsx
├── main.tsx
└── types.ts
e2e/                        # Playwright smoke tests
scripts/build-fonts.py      # Builds the Latin subset of the slide font and its width table
docs/data-model.md          # Report and backup file format
```

## Look, fonts and browsers

The light and dark looks are one set of colours in `src/styles/globals.css`, each a CSS `light-dark()` pair. Slides, exports and print set `color-scheme: light` and so keep their look in a dark app. This needs a browser from 2024 or later (Chrome and Edge 123, Firefox 120, Safari 17.5).

Slides use Noto Sans Display. The app ships a Latin subset of it (about 45 kB; other scripts fall back to a system font). `scripts/build-fonts.py` builds the subset from the upstream font and writes the character widths to `src/components/slides/fontMetrics.ts`. Page breaks are calculated from those widths, so the preview, the PDF and the PowerPoint file split a section at the same item.

## Translations

UI text lives in `src/lib/i18n/en.ts` (the source of truth) and `de.ts`. Keys are type-checked: using an unknown key, or leaving a German key missing, fails `npm run typecheck`. For counts, add `key.one` / `key.other` variants and call `t("key", { count })`.

## License

[MIT](LICENSE)
