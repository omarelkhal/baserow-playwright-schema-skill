#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const SELECT_COLORS = [
  'darker-green',
  'darker-red',
  'dark-cyan',
  'darker-yellow',
  'darker-gray',
  'yellow',
  'dark-red',
  'darker-blue',
  'dark-green',
  'blue',
];

function usage() {
  console.log(`Usage:
  baserow_schema_cdp.mjs inspect --cdp http://127.0.0.1:9222 [--database NAME_OR_ID] [--tables table_a,table_b]
  baserow_schema_cdp.mjs plan --cdp http://127.0.0.1:9222 --schema schema.json
  baserow_schema_cdp.mjs apply --cdp http://127.0.0.1:9222 --schema schema.json [--allow-links]

This script connects to a visible Chrome session already logged into Baserow.
It uses Baserow's in-page client and never prints auth tokens.`);
}

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        args[key] = true;
      } else {
        args[key] = next;
        i += 1;
      }
    } else {
      args._.push(arg);
    }
  }
  return args;
}

function readSchema(schemaPath) {
  if (!schemaPath) {
    throw new Error('--schema is required');
  }
  const absolute = path.resolve(schemaPath);
  return JSON.parse(fs.readFileSync(absolute, 'utf8'));
}

function normalizeSelectOptions(options) {
  return (options || []).map((option, index) => {
    if (typeof option === 'string') {
      return { value: option, color: SELECT_COLORS[index % SELECT_COLORS.length] };
    }
    return {
      value: option.value,
      color: option.color || SELECT_COLORS[index % SELECT_COLORS.length],
    };
  });
}

function fieldPayload(field) {
  const base = { name: field.name, type: field.type };
  if (field.type === 'text') {
    return { ...base, text_default: field.text_default ?? '' };
  }
  if (field.type === 'long_text') {
    return { ...base, long_text_enable_rich_text: field.long_text_enable_rich_text ?? false };
  }
  if (field.type === 'number') {
    return {
      ...base,
      number_decimal_places: field.number_decimal_places ?? 0,
      number_negative: field.number_negative ?? false,
      number_prefix: field.number_prefix ?? '',
      number_suffix: field.number_suffix ?? '',
      number_separator: field.number_separator ?? '',
      number_default: field.number_default ?? null,
    };
  }
  if (field.type === 'boolean') {
    return { ...base, boolean_default: field.boolean_default ?? false };
  }
  if (field.type === 'date') {
    return {
      ...base,
      date_format: field.date_format ?? 'EU',
      date_include_time: field.date_include_time ?? true,
      date_time_format: field.date_time_format ?? '24',
      date_show_tzinfo: field.date_show_tzinfo ?? false,
      date_force_timezone: field.date_force_timezone ?? 'Europe/Paris',
    };
  }
  if (field.type === 'single_select') {
    return { ...base, select_options: normalizeSelectOptions(field.select_options) };
  }
  if (field.type === 'link_row') {
    return {
      ...base,
      link_row_table_id: field.link_row_table_id,
      has_related_field: field.has_related_field ?? false,
      link_row_related_field_name: field.link_row_related_field_name,
    };
  }
  throw new Error(`Unsupported field type: ${field.type}`);
}

async function withPage(cdp, fn) {
  if (!cdp) {
    throw new Error('--cdp is required, for example http://127.0.0.1:9222');
  }
  const browser = await chromium.connectOverCDP(cdp);
  try {
    const context = browser.contexts()[0];
    const pages = context.pages();
    const page = pages[pages.length - 1];
    await page.waitForLoadState('domcontentloaded').catch(() => {});
    return await fn(page);
  } finally {
    await browser.close();
  }
}

async function inspect(cdp, database, tablesCsv) {
  return withPage(cdp, async (page) => page.evaluate(async ({ database, tablesCsv }) => {
    const client = window.$nuxt?.context?.$client;
    if (!client) throw new Error('Baserow Nuxt client not found. Open Baserow and log in first.');
    const wantedTables = tablesCsv ? new Set(tablesCsv.split(',').map((s) => s.trim()).filter(Boolean)) : null;
    const apps = (await client.get('/applications/')).data;
    const out = [];
    for (const app of apps) {
      const databaseMatches = !database || String(app.id) === String(database) || app.name === database;
      if (!databaseMatches) continue;
      for (const table of app.tables || []) {
        if (wantedTables && !wantedTables.has(table.name)) continue;
        const fields = (await client.get(`/database/fields/table/${table.id}/`)).data;
        out.push({
          database: app.name,
          databaseId: app.id,
          table: table.name,
          tableId: table.id,
          fields: fields.map((f) => ({
            id: f.id,
            name: f.name,
            type: f.type,
            primary: f.primary,
            link_row_table_id: f.link_row_table_id,
            select_options: f.select_options?.map((o) => o.value),
          })),
        });
      }
    }
    return out;
  }, { database, tablesCsv }));
}

async function planOrApply(cdp, schema, apply, allowLinks) {
  return withPage(cdp, async (page) => page.evaluate(async ({ schema, apply, allowLinks, SELECT_COLORS }) => {
    const client = window.$nuxt?.context?.$client;
    if (!client) throw new Error('Baserow Nuxt client not found. Open Baserow and log in first.');

    const normalizeSelectOptions = (options) => (options || []).map((option, index) => {
      if (typeof option === 'string') {
        return { value: option, color: SELECT_COLORS[index % SELECT_COLORS.length] };
      }
      return { value: option.value, color: option.color || SELECT_COLORS[index % SELECT_COLORS.length] };
    });

    const fieldPayload = (field) => {
      const base = { name: field.name, type: field.type };
      if (field.type === 'text') return { ...base, text_default: field.text_default ?? '' };
      if (field.type === 'long_text') return { ...base, long_text_enable_rich_text: field.long_text_enable_rich_text ?? false };
      if (field.type === 'number') {
        return {
          ...base,
          number_decimal_places: field.number_decimal_places ?? 0,
          number_negative: field.number_negative ?? false,
          number_prefix: field.number_prefix ?? '',
          number_suffix: field.number_suffix ?? '',
          number_separator: field.number_separator ?? '',
          number_default: field.number_default ?? null,
        };
      }
      if (field.type === 'boolean') return { ...base, boolean_default: field.boolean_default ?? false };
      if (field.type === 'date') {
        return {
          ...base,
          date_format: field.date_format ?? 'EU',
          date_include_time: field.date_include_time ?? true,
          date_time_format: field.date_time_format ?? '24',
          date_show_tzinfo: field.date_show_tzinfo ?? false,
          date_force_timezone: field.date_force_timezone ?? 'Europe/Paris',
        };
      }
      if (field.type === 'single_select') return { ...base, select_options: normalizeSelectOptions(field.select_options) };
      if (field.type === 'link_row') {
        return {
          ...base,
          link_row_table_id: field.link_row_table_id,
          has_related_field: field.has_related_field ?? false,
          link_row_related_field_name: field.link_row_related_field_name,
        };
      }
      throw new Error(`Unsupported field type: ${field.type}`);
    };

    const apps = (await client.get('/applications/')).data;
    const db = apps.find((app) => String(app.id) === String(schema.databaseId || schema.database) || app.name === schema.database);
    if (!db) throw new Error(`Database not found: ${schema.database || schema.databaseId}`);

    const actions = [];
    const tableByName = new Map((db.tables || []).map((table) => [table.name, table]));

    for (const wantedTable of schema.tables || []) {
      let table = tableByName.get(wantedTable.name);
      if (!table) {
        actions.push({ action: 'create_table', table: wantedTable.name });
        if (apply) {
          table = (await client.post(`/database/tables/database/${db.id}/`, { name: wantedTable.name })).data;
          tableByName.set(table.name, table);
        } else {
          continue;
        }
      }

      const fields = (await client.get(`/database/fields/table/${table.id}/`)).data;
      const fieldByName = new Map(fields.map((field) => [field.name, field]));
      const primaryField = fields.find((field) => field.primary);
      const primaryName = wantedTable.primaryField || (wantedTable.fields || []).find((field) => field.primary)?.name;
      if (primaryName && primaryField && primaryField.name !== primaryName && ['Name', 'name'].includes(primaryField.name)) {
        actions.push({ action: 'rename_primary_field', table: wantedTable.name, from: primaryField.name, to: primaryName });
        if (apply) {
          await client.patch(`/database/fields/${primaryField.id}/`, { name: primaryName, type: 'text', text_default: '' });
          primaryField.name = primaryName;
          fieldByName.set(primaryName, primaryField);
        }
      }

      for (const field of wantedTable.fields || []) {
        if (field.primary) continue;
        if (field.type === 'link_row' && !allowLinks) {
          actions.push({ action: 'skip_link_field', table: wantedTable.name, field: field.name, reason: 'run with --allow-links' });
          continue;
        }

        const targetField = { ...field };
        if (targetField.type === 'link_row' && targetField.link_row_table && !targetField.link_row_table_id) {
          const linkTarget = tableByName.get(targetField.link_row_table) || (db.tables || []).find((t) => t.name === targetField.link_row_table);
          if (!linkTarget) throw new Error(`Link target table not found for ${wantedTable.name}.${field.name}: ${targetField.link_row_table}`);
          targetField.link_row_table_id = linkTarget.id;
        }

        const existing = fieldByName.get(field.name);
        const payload = fieldPayload(targetField);
        if (!existing) {
          actions.push({ action: 'create_field', table: wantedTable.name, field: field.name, type: field.type });
          if (apply) await client.post(`/database/fields/table/${table.id}/`, payload);
        } else if (existing.type !== field.type || field.type !== 'text') {
          actions.push({ action: 'patch_field', table: wantedTable.name, field: field.name, from: existing.type, to: field.type });
          if (apply) await client.patch(`/database/fields/${existing.id}/`, payload);
        } else {
          actions.push({ action: 'keep_field', table: wantedTable.name, field: field.name, type: field.type });
        }
      }
    }
    return { applied: apply, database: db.name, databaseId: db.id, actions };
  }, { schema, apply, allowLinks, SELECT_COLORS }));
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const command = args._[0];
  if (!command || args.help) {
    usage();
    return;
  }

  if (command === 'inspect') {
    console.log(JSON.stringify(await inspect(args.cdp, args.database, args.tables), null, 2));
    return;
  }

  if (command === 'plan' || command === 'apply') {
    const schema = readSchema(args.schema);
    // Validate field payloads outside the browser so obvious mistakes fail before any network call.
    for (const table of schema.tables || []) {
      for (const field of table.fields || []) fieldPayload(field);
    }
    console.log(JSON.stringify(await planOrApply(args.cdp, schema, command === 'apply', !!args['allow-links']), null, 2));
    return;
  }

  throw new Error(`Unknown command: ${command}`);
}

main().catch((error) => {
  console.error(error.stack || error.message);
  process.exit(1);
});
