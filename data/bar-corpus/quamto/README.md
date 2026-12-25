# QuAMTO Corpus Directory (Operator-Supplied)

This directory holds normalized JSON files produced by [`scripts/import-quamto.ts`](../../../scripts/import-quamto.ts) from an **operator-supplied** copy of the UST QuAMTO (Questions Asked More Than Once) Bar review materials.

## Licensing & Copyright Notice

The University of Santo Tomas (UST) Faculty of Civil Law / Academics Committee holds the copyright to QuAMTO compilations, topical categorizations, and suggested answers. Because of this copyright:

- **No QuAMTO content is bundled with this repository.**
- **All imported data files in this directory are git-ignored** (only this `README.md` and `.gitignore` are tracked).
- **Only operators who hold a licensed or authorized copy of QuAMTO** may run the importer locally to populate their own deployment.

## Licence gate

Before `scripts/import-quamto.ts` imports rows or `scripts/seed-bar-corpus.ts` seeds QUAMTO rows, both scripts require `data/bar-corpus/quamto/LICENSE.json`. The file must be a JSON object with non-empty strings for every field: `licensor`, `licensee`, `scope`, `grantedOn`, `confirmedBy` and `evidence`. Placeholder values with angle brackets such as `<licensor name>` are rejected. Copy `LICENSE.example.json` and replace every placeholder with the real details; `LICENSE.json` stays git-ignored.

- If `LICENSE.json` is missing or fails the check, import and seeding of QUAMTO rows refuse to run.
- For local testing only, `ALLOW_UNLICENSED_QUAMTO=true` bypasses the gate and prints a loud warning. Never set it in a deployed environment.
- SC Bar seeding does not need the licence record and keeps working unchanged.
- `npm run preflight` reports the QuAMTO licence as `CONFIRMED`, `NOT CONFIRMED`, or `no QuAMTO data` when no QUAMTO data files exist.

## How to Import

```bash
npx tsx scripts/import-quamto.ts --input /path/to/your-licensed-quamto.csv
# or
npx tsx scripts/import-quamto.ts --input /path/to/your-licensed-quamto.json
```

Optional flags:
- `--out <dir>` — output directory (defaults to `data/bar-corpus/quamto`)
- `--dry-run` — validate all rows without writing files

## Supported Input Formats

### CSV Columns (header row required, UTF-8)

| Column | Required | Description |
| --- | --- | --- |
| `barYear` (or `year`) | Yes | Four-digit Bar exam year (e.g., `2019`, `2022`). |
| `subject` | Yes | Printed or QuAMTO subject title (e.g., `Civil Law`, `Political Law`, `Taxation Law`). |
| `spjiSubjectId` | No | Optional explicit SPJI subject ID (`political`, `commercial-tax`, `civil`, `labor`, `criminal`, `remedial-ethics`). Inferred from `subject` if omitted. |
| `questionText` (or `promptText` / `question`) | Yes | Verbatim question text (non-empty). |
| `questionNumber` | No | Positive integer question number if printed (blank otherwise). |
| `syllabusTopic` (or `topic`) | No | Topical heading from QuAMTO (nullable). |
| `sourceLabel` | No | Custom provenance label; defaults to `"QuAMTO · {year} Bar · {subject}"` (with `· Q{n}` if `questionNumber` is set). |
| `sourceUrl` | No | Optional source reference URL (`null` if omitted). |

### JSON Format

Either a top-level array of row objects or `{ "rows": [...] }` using the same field names as the CSV columns above.

## Validation Rules

The importer validates every row and **refuses to proceed** (non-zero exit, no partial output) if any row:
- is missing a valid 4-digit `barYear` (1900–2100),
- is missing a non-empty `subject` or cannot be mapped to one of the six SPJI subjects,
- is missing non-empty `questionText`, or
- produces a duplicate ID or invalid `questionNumber`.

Validated entries are written as deterministic JSON arrays of `BarCorpusEntry` records (with `sourceType: "QUAMTO"`) grouped by `{spjiSubjectId}.json` under `data/bar-corpus/quamto/`.
