#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    if (key.startsWith('--')) {
      args[key.slice(2)] = argv[i + 1];
      i += 1;
    }
  }
  return args;
}

function csvEscape(value) {
  const text = String(value ?? '');
  if (/[",\n\r]/.test(text)) return `"${text.replaceAll('"', '""')}"`;
  return text;
}

function sampleValue(field, tableName) {
  if (field.primary) {
    return `${tableName}:sample:1`;
  }
  if (field.type === 'number') return field.number_default ?? 0;
  if (field.type === 'boolean') return field.boolean_default ?? false;
  if (field.type === 'date') return '2026-01-01 00:00';
  if (field.type === 'single_select') {
    const first = field.select_options?.[0];
    return typeof first === 'string' ? first : first?.value ?? '';
  }
  if (field.type === 'long_text') return '{}';
  return '';
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.schema || !args.out) {
    console.error('Usage: schema_to_csv.mjs --schema schema.json --out /tmp/baserow-csv');
    process.exit(1);
  }

  const schema = JSON.parse(fs.readFileSync(path.resolve(args.schema), 'utf8'));
  fs.mkdirSync(path.resolve(args.out), { recursive: true });

  const written = [];
  for (const table of schema.tables || []) {
    const scalarFields = (table.fields || []).filter((field) => field.type !== 'link_row');
    const primary = scalarFields.find((field) => field.primary)
      || scalarFields.find((field) => field.name === table.primaryField)
      || scalarFields[0];
    if (!primary) throw new Error(`Table has no scalar fields: ${table.name}`);

    const ordered = [primary, ...scalarFields.filter((field) => field !== primary)];
    const csv = [
      ordered.map((field) => csvEscape(field.name)).join(','),
      ordered.map((field) => csvEscape(sampleValue(field, table.name))).join(','),
    ].join('\n') + '\n';

    const file = path.resolve(args.out, `${table.name}.csv`);
    fs.writeFileSync(file, csv);
    written.push(file);
  }

  console.log(JSON.stringify({ written }, null, 2));
}

main();
