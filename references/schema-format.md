# Schema Format

Use JSON. Keep the file small enough to review before applying.

```json
{
  "database": "cv",
  "tables": [
    {
      "name": "wallet_accounts",
      "primaryField": "account_key",
      "fields": [
        { "name": "account_key", "type": "text", "primary": true },
        { "name": "user_id", "type": "number", "number_decimal_places": 0, "number_negative": false },
        { "name": "status", "type": "single_select", "select_options": ["active", "disabled"] },
        { "name": "shadow_enabled", "type": "boolean", "boolean_default": true },
        { "name": "created_at", "type": "date", "date_include_time": true, "date_force_timezone": "Europe/Paris" },
        { "name": "notes", "type": "long_text" }
      ]
    }
  ]
}
```

## Supported Field Types

`text`

```json
{ "name": "reference", "type": "text", "text_default": "" }
```

`long_text`

```json
{ "name": "meta_json", "type": "long_text" }
```

`number`

```json
{ "name": "amount_credits", "type": "number", "number_decimal_places": 0, "number_negative": false, "number_default": 0 }
```

`boolean`

```json
{ "name": "shadow_enabled", "type": "boolean", "boolean_default": true }
```

`date`

```json
{ "name": "created_at", "type": "date", "date_include_time": true, "date_force_timezone": "Europe/Paris" }
```

`single_select`

```json
{ "name": "status", "type": "single_select", "select_options": ["pending", "applied", "failed"] }
```

`link_row`

```json
{ "name": "user", "type": "link_row", "link_row_table": "Users" }
```

Link fields are skipped unless the script is run with `--allow-links`.

## Conversion Behavior

- Existing fields are matched by exact name.
- Existing scalar fields may be patched to the schema type.
- Missing scalar fields are created.
- Existing primary fields are only renamed when the table was just created or when the existing primary field has a default Baserow name.
- Existing fields not mentioned in the schema are left untouched.
- No table, row, or field is deleted.
