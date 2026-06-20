#!/usr/bin/env node
import { chromium } from 'playwright-core';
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

async function clickFirst(page, candidates, timeout = 5000) {
  for (const candidate of candidates) {
    const locator = typeof candidate === 'string' ? page.getByText(candidate, { exact: false }) : candidate;
    try {
      await locator.first().click({ timeout });
      return;
    } catch {
      // Try next candidate.
    }
  }
  throw new Error(`Could not click any candidate: ${candidates.map(String).join(', ')}`);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.cdp || !args.csv || !args.table) {
    console.error('Usage: import_csv_ui_cdp.mjs --cdp http://127.0.0.1:9222 --database "cv" --table table_name --csv file.csv');
    process.exit(1);
  }

  const browser = await chromium.connectOverCDP(args.cdp);
  try {
    const page = browser.contexts()[0].pages().at(-1);
    await page.waitForLoadState('domcontentloaded').catch(() => {});

    if (args.database) {
      await clickFirst(page, [page.getByText(args.database, { exact: true }), page.getByText(args.database, { exact: false })]);
    }

    await clickFirst(page, [
      page.getByText('New table', { exact: false }),
      page.getByText('Nouvelle table', { exact: false }),
      page.getByText('Add new', { exact: false }),
    ]);

    await clickFirst(page, [
      page.getByText('Import a CSV file', { exact: false }),
      page.getByText('Importer un fichier CSV', { exact: false }),
      page.getByText('CSV', { exact: false }),
    ]);

    const fileInput = page.locator('input[type="file"]').first();
    await fileInput.setInputFiles(path.resolve(args.csv));

    const tableNameInput = page.locator('input').filter({ hasNot: page.locator('[type="file"]') }).first();
    await tableNameInput.fill(args.table).catch(() => {});

    await clickFirst(page, [
      page.getByRole('button', { name: /create|créer|import/i }),
      page.getByText('Create', { exact: false }),
      page.getByText('Créer', { exact: false }),
      page.getByText('Import', { exact: false }),
      page.getByText('Importer', { exact: false }),
    ], 10000);

    await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
    console.log(JSON.stringify({ imported: args.table, csv: path.resolve(args.csv), url: page.url() }, null, 2));
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error.stack || error.message);
  process.exit(1);
});
