---
name: baserow-playwright-schema
description: Safely create or update Baserow table schemas through a visible logged-in browser using Playwright/CDP. Use when Codex needs to ask the user to log into Baserow, generate CSV starter files, import those CSVs through the Baserow UI with Playwright, inspect Baserow table/field metadata, convert CSV-imported text fields to proper Baserow types, or add Baserow fields without handling API tokens directly.
---

# Baserow Playwright Schema

Use this skill to operate Baserow schema changes from a browser session the user controls. The default public workflow is: grill the user until the Baserow target and table design are clear, ask the user to log in, create CSV starter files from a schema, import the CSVs through the visible Baserow UI with Playwright, then convert the imported fields to their intended Baserow types.

## Safety Rules

- Grill before acting unless a complete schema file is already provided.
- Use a visible Chrome launched with a local DevTools port; let the user log in manually.
- Do not print, copy, export, or inspect auth tokens.
- Use Baserow's in-page `$nuxt.context.$client` so authenticated requests stay inside the logged-in page.
- Default to read-only inspection or dry-run planning. Apply changes only after the user explicitly approves.
- Never delete tables, rows, or fields. Never rename existing non-primary fields unless the user explicitly asks.
- Scope every operation to named target tables. Do not touch unrelated production tables.
- Add link fields only with explicit approval, because Baserow may create related fields on target tables.

## Workflow

1. Run the preflight grill in `references/preflight-grill.md`. If the user already provided a complete schema, summarize what is known and ask only for missing operational details.
2. Write or confirm a schema JSON file. See `references/schema-format.md`.
3. Open a visible Chrome window:

```bash
google-chrome --remote-debugging-port=9222 --user-data-dir=/tmp/baserow-playwright-profile https://YOUR_BASEROW_HOST
```

4. Ask the user to log in in that exact window.
5. Confirm the DevTools endpoint is reachable:

```bash
curl -s http://127.0.0.1:9222/json/version
```

6. Generate CSV starter files:

```bash
node skills/baserow-playwright-schema/scripts/schema_to_csv.mjs --schema path/to/schema.json --out /tmp/baserow-csv
```

7. Import each generated CSV through the visible Baserow UI. Prefer visible UI import for new public/community workflows:

```bash
node skills/baserow-playwright-schema/scripts/import_csv_ui_cdp.mjs --cdp http://127.0.0.1:9222 --database "cv" --table "wallet_accounts" --csv /tmp/baserow-csv/wallet_accounts.csv
```

8. Inspect Baserow metadata:

```bash
node skills/baserow-playwright-schema/scripts/baserow_schema_cdp.mjs inspect --cdp http://127.0.0.1:9222 --database "cv"
```

9. Dry-run the type conversion:

```bash
node skills/baserow-playwright-schema/scripts/baserow_schema_cdp.mjs plan --cdp http://127.0.0.1:9222 --schema path/to/schema.json
```

10. Apply scalar table/field conversions only after approval:

```bash
node skills/baserow-playwright-schema/scripts/baserow_schema_cdp.mjs apply --cdp http://127.0.0.1:9222 --schema path/to/schema.json
```

11. Add link fields only after separate approval:

```bash
node skills/baserow-playwright-schema/scripts/baserow_schema_cdp.mjs apply --cdp http://127.0.0.1:9222 --schema path/to/schema.json --allow-links
```

12. Re-run `inspect` and compare the resulting field map to the schema.

## Schema Notes

- If tables already exist from CSV import, define those tables and fields in the schema and run `apply` to convert field types.
- If a table does not exist, the script creates the table, renames the default primary text field to `primaryField`, then adds the rest of the fields.
- Primary fields cannot be link fields. Use stable text keys such as `account_key`, `transaction_key`, or `operation_key`.
- For number fields that represent IDs or credits, use `number_decimal_places: 0`.
- For dates in France/Europe, use EU, 24-hour, timezone-aware fields with `Europe/Paris` unless the project requires otherwise.

## Bundled Resources

- `scripts/baserow_schema_cdp.mjs`: CDP/Playwright automation for inspect, plan, and apply.
- `scripts/schema_to_csv.mjs`: Generate one starter CSV per table from a schema file.
- `scripts/import_csv_ui_cdp.mjs`: Import a generated CSV through the visible Baserow UI.
- `references/preflight-grill.md`: Questions to ask before opening Baserow or modifying schema.
- `references/schema-format.md`: JSON schema format and examples.
