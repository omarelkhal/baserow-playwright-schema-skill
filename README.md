# Baserow Playwright Schema Skill

An agent skill for creating Baserow tables without asking users to paste database tokens.

The workflow is intentionally human-controlled:

1. The skill grills the user for the Baserow URL, workspace/database, table contents, field types, and link-field rules.
2. If the table design is already known from a repo/spec/schema, it summarizes that instead of asking the user to repeat it.
3. The skill opens a visible Chrome window.
4. The user logs into Baserow manually.
5. The agent creates CSV starter files from a schema.
6. The agent imports those CSV files through the Baserow UI using Playwright.
7. The agent converts the imported text fields to the right Baserow types.
8. Link fields are added only after separate approval.

This is useful when you want fast Baserow schema setup while keeping authentication inside the user's browser session.

## Install

Copy this folder into your Codex skills directory:

```bash
cp -R baserow-playwright-schema ~/.codex/skills/
```

Then invoke:

```text
Use $baserow-playwright-schema to create Baserow tables from CSVs and convert field types through a logged-in browser.
```

## Safety Defaults

- No token printing or token copying.
- No deletion of tables, rows, or fields.
- Dry-run planning before schema changes.
- Link fields require an explicit `--allow-links` step.
