# Data model

Reports and settings live only in the browser (IndexedDB database
`cyber-board-reports-local`, stores `reports` and `settings`). The JSON backup
and single-report export files use the same shapes, so this document is also
the file format reference.

The source of truth for the types is [`src/types.ts`](../src/types.ts); the
code that validates and upgrades data is `normalizeReport` in
[`src/lib/reportFactory.ts`](../src/lib/reportFactory.ts).

## Report (`schemaVersion` 6)

| Field | Type | Notes |
|---|---|---|
| `schemaVersion` | number | Shape version, see [Versioning](#versioning) |
| `id` | string | Unique; regenerated on import if it already exists |
| `quarter` | `"Q1"`–`"Q4"` | |
| `year` | number | |
| `createdAt`, `updatedAt` | ISO 8601 string | |
| `createdBy` | string | Local display name |
| `title`, `presenter` | string | Empty means the default title / `createdBy` |
| `participants` | string[] | |
| `showRiskMatrix` | boolean | Top-risks slide layout |
| `hideEmptySlides` | boolean | Drop slides without content from preview and exports |
| `explainKpis` | boolean | Add a slide before the KPIs with each KPI's `explanation` |
| `executiveSummary`, `executiveSummaryHighlight` | string | |
| `topRisks` | Risk[] | Slides show them sorted by likelihood plus impact, highest first; that order gives each risk its number. `likelihood`/`businessImpact`: `low` `medium` `high` `critical`; `trend`: `improving` `stable` `worsening`; `mitigation`, `owner` are free text shown in the board brief |
| `threatLandscape`, `processItems`, `humanItems`, `technologyItems` | Item[] | `{ id, text, detail, trend: "more" \| "stable" \| "less" }`; items with empty `text` are dropped |
| `kpis` | KPI[] | `value`, optional `targetValue`, `trend` (`up` `stable` `down`), `direction` (`higher` \| `lower` is better), `explanation`, `historicalData: { quarter: "Q1-2026", value }[]`. The history holds earlier quarters only; the current quarter is `value`. Copying the KPIs from, or duplicating, an earlier report adds that report's values to the history (KPIs are matched by name) |
| `incidents` | Incident[] | `severity` level plus free-text impact, outcome, lessons |
| `initiatives` | Initiative[] | `status`: `on-track` `at-risk` `delayed` `not-started`; `progress` 0–100 |
| `outlook` | string | |
| `emergingRisks` | `{ description, impact }[]` | Shown under the outlook |
| `decisionsRequired` | `{ id, title, rationale, impact }[]` | |
| `brief` | Brief \| `null` | The board brief, see [Board brief](#board-brief); `null` until one is created |

Unknown fields are dropped, and invalid values (wrong enum, `NaN`, wrong type)
are replaced with defaults. A hand-edited file therefore can't break the
slides; at worst a field comes back empty.

## Board brief

A short document per report, arranged from blocks on up to 5 slides. It stores
layout and block settings only: blocks read their data from the report when
they are rendered, so editing the report updates the brief.

| Field | Type | Notes |
|---|---|---|
| `title` | string | Footer title; empty means the default |
| `audience` | string | Shown above each slide title |
| `footerNote` | string | Classification, shown in the footer |
| `theme` | `"midnight"` \| `"daylight"` | Dark for screens, light for paper; older briefs get `midnight` |
| `slides` | `{ id, title, blocks }[]` | 1 to 5 slides |

Each block is `{ id, type, x, y, w, h, title, options }`. Position and size are
cells of a 12 × 8 grid (`src/lib/briefGrid.ts`). An empty `title` means the
default heading. `options` depend on the block `type`:

| `type` | `options` |
|---|---|
| `text` | `text` |
| `headline` | `source`: `highlight` \| `summary` |
| `stat` | `metric`: see `BriefMetric` in `src/types.ts` |
| `riskMatrix`, `riskTrend`, `outlook` | none |
| `riskTable` | `count`, `riskIds`, `showRatings`, `showDescription`, `showMitigation`, `showOwner` |
| `riskMovement` | `showNew`, `showRemoved`, `showWorsened`, `showImproved` |
| `kpis` | `count`, `kpiIds`, `showChart`, `showTarget` |
| `incidents` | `count`, `minSeverity`, `showOutcome` |
| `initiatives` | `count`, `filter`: `all` \| `needsAttention` |
| `items` | `source`: `threatLandscape` \| `processItems` \| `humanItems` \| `technologyItems`, `count`, `showDetail` |
| `emergingRisks` | `count` |
| `decisions` | `count`, `showRationale` |

Empty `riskIds` or `kpiIds` mean automatic selection. Ids don't survive copying
between quarters, so risks and KPIs are matched by name there, and risk movement
compares by name with the previous report.

When loading, blocks of unknown types are dropped, positions are clamped to the
grid and a block that overlaps an earlier one is dropped.

## Backup file

```jsonc
{
  "version": 1,               // snapshot format version
  "exportedAt": "2026-09-27T10:00:00.000Z",
  "profile": { "displayName": "…", "updatedAt": "…" },
  "reports": [ /* Report[] */ ],
  "settings": {
    "language": "en",         // "en" | "de"
    "appearance": "system",   // "system" | "light" | "dark"; a device preference, not restored on import
    "aiProvider": "openrouter", // "openrouter" | "openai" | "anthropic" | "azure" | "custom"
    "openRouterApiKey": "",   // all *ApiKey fields are empty unless explicitly included on export
    "openRouterModel": "…",
    "openRouterRouting": {    // OpenRouter provider routing; lists are comma separated slugs
      "order": "deepinfra", "ignore": "", "allowFallbacks": false,
      "denyDataCollection": false, "zdr": false, "sort": ""  // "" | "price" | "throughput" | "latency"
    },
    "openAiApiKey": "",
    "openAiModel": "…",
    "anthropicApiKey": "",
    "anthropicModel": "…",
    "azureApiKey": "",
    "azureEndpoint": "https://…openai.azure.com",
    "azureModel": "…",        // Azure deployment name
    "customBaseUrl": "https://litellm.example.com", // LiteLLM / OpenAI-compatible server
    "customApiKey": "",
    "customModel": "…",
    "redactionRules": [{ "id": "…", "keyword": "Acme", "placeholder": "[COMPANY]" }],
    "logo": "data:image/png;base64,…", // only image data URLs are accepted
    "primaryColor": "#1e3a5f",
    "lastBackupAt": "",
    "updatedAt": "…"
  }
}
```

A single-report export is just one `Report` object. The importer accepts both.

When importing, the user picks what to restore. AI settings (model and
redaction rules) and the API key are **not** preselected, because they change
what gets sent to a third party.

A report for a quarter and year that already has a report is skipped when its
content is identical (ignoring `id`, `createdAt` and `updatedAt`). Otherwise
the user chooses per report to overwrite the existing one (its `id` is kept),
ignore the imported one, or keep both.

## Versioning

| Version | Change |
|---|---|
| 1 | `threatLandscape` was one free-text string |
| 2 | Threat landscape and domain sections became structured item lists |
| 3 | `schemaVersion` stored on each report, `hideEmptySlides` added, editable `emergingRisks`, unused `Risk.historicalData` removed |
| 4 | `explainKpis` and `KPI.explanation` added |
| 5 | `brief` added, `Risk.mitigation` and `Risk.owner` added |
| 6 | `Brief.theme` and the `riskTrend` block added |

To change the shape:

1. Bump `REPORT_SCHEMA_VERSION` in `reportFactory.ts`.
2. Make `normalizeReport` accept both the old and the new shape. It runs on
   every load and import, so old data is upgraded transparently.
3. Add a case to `src/lib/reportFactory.test.ts` with an old-format fixture.
4. Add a row to the table above.
