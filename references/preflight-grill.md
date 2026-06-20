# Preflight Grill

Ask questions one at a time. Include a recommended answer when useful. Stop when the agent has enough information to write or confirm the schema and operate Baserow safely.

If the user already supplied a complete schema or CSV files, do not ask them to repeat field details. Summarize what is known, then ask only for missing operational or safety details.

## Required Questions

1. What is the Baserow URL where the browser should open?
   - Recommended answer format: `https://baserow.example.com`

2. Which workspace/database should the tables be created in?
   - Ask for the visible Baserow database name, not only the workspace name.

3. Are we creating new tables, updating CSV-imported tables, or both?
   - Recommended: create or update only the explicitly named target tables.

4. What should each table contain?
   - Ask for table names, primary field, fields, field types, select options, and which fields are required.
   - If the user has a repo/model/spec, inspect it and propose the schema instead of asking them to type every field.

5. Should the skill generate CSV starter files and import them through the UI?
   - Recommended: yes for new tables with many fields, because Baserow creates many columns quickly.

6. Which fields are numbers, dates, booleans, long text, or single select?
   - Recommended: IDs and credit/count fields are integer numbers; timestamps are date fields with time.

7. Are there link-to-row fields?
   - Explain that Baserow primary fields cannot be link fields.
   - Explain that link fields may create related fields on target tables.
   - Require separate approval before adding link fields.

8. Are any target table names or field names already used in production?
   - Recommended: do not rename or delete existing production tables or fields.

9. Should sample rows remain after import?
   - Recommended: keep sample rows until type conversion is verified, then ask before deleting anything.

10. What verification should be run after setup?
   - Recommended: inspect Baserow metadata and compare the final field map to the schema.

## Schema Confirmation

Before opening Baserow or applying changes, restate:

- Baserow URL
- workspace/database
- exact table names
- primary field per table
- scalar fields and types
- link fields deferred or approved
- destructive actions: always `none`

Ask for explicit approval before running `apply` or `--allow-links`.
