# 14 How would you test a data export to CSV feature?

> Test design for "Export to CSV" on an orders report: correctness of rows and columns, filters, encoding, escaping, formula injection, large exports and permissions. Targets `[0-2]` and `[2-4]` most.

## The prompt

> "In ShopLite's seller dashboard there's an 'Export to CSV' button on the orders table. It exports the orders matching the current filters, with columns for order ID, date, customer name, items, total and status. Sellers open the file in spreadsheet apps or import it into accounting tools. How would you test it?"

CSV (comma-separated values) looks simple but has rules: the common reference is RFC 4180 (fields containing commas, quotes or line breaks are wrapped in double quotes, and a double quote inside a field is written as two double quotes).

## Clarifying questions to ask

1. Which rows: only the current page, or all rows matching the filters?
2. Which columns, in which order? Are headers fixed (importing tools depend on them)?
3. Date format and timezone in the file: ISO 8601 (`2026-03-16T09:00:00Z`) or local format? Which timezone?
4. Number format: decimal point, thousands separator, currency symbol in the cell or a separate column?
5. Encoding: UTF-8? With or without a BOM (byte order mark, three bytes at the start that some spreadsheet apps need to detect UTF-8)?
6. Delimiter: always comma, or semicolon for some locales?
7. Size limits: max rows? Does a big export run in the background and email a link?
8. Who can export: seller admins only? Does the file include personal data that some roles shouldn't see?
9. How long are generated files kept, and are download links private and expiring?

<details><summary>Risk map</summary>

| Risk | Impact | Notes |
|---|---|---|
| CSV (formula) injection: a cell starting with `=`, `+`, `-`, `@` runs as a formula in a spreadsheet | High | Customer names and notes are user input |
| Missing or extra rows vs the screen | High | Wrong accounting |
| Broken columns from commas, quotes or line breaks in data | High | Import tools fail or shift data |
| Garbled characters (`Ã©` instead of `é`) | Medium | Encoding/BOM issues |
| Large export times out or exhausts memory | High | Sellers with many orders |
| Data from another seller in the file | Critical | Filter or tenant bug |
| Export link guessable or never expires | High | Personal data leak |
| Numbers or IDs mangled by spreadsheet apps (leading zeros dropped, long IDs in scientific notation) | Medium | Partly outside our control; document it |

</details>

<details><summary>Test ideas</summary>

**Functional**

- Export with no filters: row count equals the total shown on screen; header row matches the agreed columns.
- Export with each filter (date range, status) and with combinations: rows match the table.
- Values per column match the database for a sample of orders (totals to the cent, dates, statuses).
- Sorting in the file matches the screen (if required).
- File name meaningful and safe (`orders_2026-03-01_to_2026-03-31.csv`).

**Negative and edge**

- Zero matching rows: file with header only (or a message), not an error.
- Data containing commas (`Smith, Jane`), double quotes (`The "Best" Mug`), line breaks in notes, leading/trailing spaces.
- Unicode: accents, Chinese, Arabic (right-to-left), emoji.
- Values starting with `=`, `+`, `-`, `@`, tab or carriage return: neutralised (OWASP's CSV injection guidance is to prefix such cells with a single quote and quote the field). Negative totals like `-5.00` in a numeric column are a trade-off to discuss.
- IDs with leading zeros (`000123`) and long numbers (16+ digits) for spreadsheet display.
- Export started, then filters changed before download.
- Two exports at once.

**Boundary values** (example: synchronous export up to 10,000 rows; above that, background job and email)

| Input | Values |
|---|---|
| Row count | 0, 1, 9,999, 10,000 (direct download), 10,001 (background job) |
| Date range filter 1–31 March 2026, inclusive, in the seller's timezone | Orders at 2026-03-01 00:00:00 (in), 2026-02-28 23:59:59 (out), 2026-03-31 23:59:59 (in), 2026-04-01 00:00:00 (out) |
| Field length | Note of 0 and of maximum allowed length (e.g. 1,000 characters) |
| Max rows supported (if any, e.g. 1,000,000) | at and just over the limit: clear message |

**Security**

- A seller only ever gets their own orders; changing a seller ID in the export request is rejected.
- Roles without permission can't call the export API directly.
- Download links are private (signed, expiring); old files are deleted on schedule.
- Personal data columns follow the data-minimisation rules for the role.
- Formula injection payloads neutralised (see above).

**Performance**

- Time and memory for exports of 10,000 and 1,000,000 rows in staging; the export streams rows rather than building the whole file in memory.
- Export of a big seller doesn't slow down the dashboard for others (background queue).

**Accessibility**

- Button has a clear name; progress for background exports announced; email link accessible.
- The file itself: a header row with clear column names helps screen-reader users in spreadsheet apps.

**Compatibility**

- Opens correctly in the common spreadsheet apps on Windows and macOS and in the accounting tools sellers use; with the agreed BOM and delimiter.
- Line endings (`\r\n` per RFC 4180) accepted by importers.

**Data**

- Totals in the file sum to the report total shown on screen.
- Timezone of dates stated in the header or column name (`created_at_utc`).

</details>

<details><summary>What to automate, at which level, and why</summary>

| Level | What | Why |
|---|---|---|
| Unit | CSV writer: quoting, escaping, formula neutralising, encoding/BOM, date and number formatting | Every tricky value can be a table-driven case |
| API | Export endpoint: filters, tenant isolation, permissions, row-count boundaries, background job path | Server-side rules |
| UI (Playwright) | Click Export, capture the download, parse it, compare to what the table showed | Proves the button, filters and file match |
| Data check (Python or SQL) | For a large seeded data set, compare file totals and counts with a database query | Easier with a CSV/data library; fits the "Python where it's clearer" rule |
| Manual | Open in real spreadsheet apps and importers | Display quirks belong to those apps |

Use a real CSV parser in tests, not `split(',')`, or quoted commas will make your test wrong instead of the product.

</details>

<details><summary>Sample test cases</summary>

| ID | Title | Data | Steps | Expected |
|---|---|---|---|---|
| EX-01 | Row count matches | 137 orders in March | Filter March, export | 137 data rows + 1 header |
| EX-02 | Date boundary | Orders at 2026-02-28 23:59:59 and 2026-03-01 00:00:00 (seller time) | Filter March, export | Only the second appears |
| EX-03 | Comma and quotes | Customer `Smith, Jane`; product `The "Best" Mug` | Export | Fields are `"Smith, Jane"` and `"The ""Best"" Mug"`; parser reads them back exactly |
| EX-04 | Formula injection | Customer name `=HYPERLINK("http://evil.example","click")` | Export, open in spreadsheet | Shown as text, not a link or formula |
| EX-05 | Unicode | Customer `Zoë Ünal 李` | Export, open | Characters correct |
| EX-06 | Empty export | Filter with no matches | Export | Header-only file or "No orders to export" |
| EX-07 | Tenant isolation | Seller A logged in | Call export API with seller B's ID | 403; no file |
| EX-08 | Background threshold | 10,001 matching orders | Export | "We'll email you a link" and the email link downloads a full file |

</details>

<details><summary>Playwright snippet: downloaded CSV matches the table and escapes tricky values</summary>

Targets the made-up seller dashboard with a seeded seller whose March data includes the tricky rows from EX-03 and EX-04. It uses the `csv-parse` package (`npm i -D csv-parse`).

```ts
import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { parse } from 'csv-parse/sync';

test('CSV export matches the filtered table and is safe to open', async ({ page }) => {
  await page.goto('/seller/orders?from=2026-03-01&to=2026-03-31');
  const totalOnScreen = Number(await page.getByTestId('orders-total-count').innerText());

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export to CSV' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^orders_.*\.csv$/);

  const text = (await readFile(await download.path())).toString('utf8').replace(/^﻿/, '');
  const rows = parse(text, { columns: true, skip_empty_lines: true }) as Record<string, string>[];

  expect(rows).toHaveLength(totalOnScreen);
  expect(Object.keys(rows[0])).toEqual(['order_id', 'created_at_utc', 'customer_name', 'items', 'total', 'status']);

  const names = rows.map((r) => r.customer_name);
  expect(names).toContain('Smith, Jane');
  for (const name of names) {
    expect(name).not.toMatch(/^[=+\-@\t\r]/);
  }
});
```

The last loop checks that no customer name *starts* with a formula character after export, which is true if the product prefixes them with a single quote. If your team neutralises formulas a different way, change the assertion to match the agreed rule.

</details>

<details><summary>What interviewers listen for</summary>

- `[0-2]`: Row and column correctness, filters including date boundaries, commas and quotes, Unicode, empty export, file name.
- `[2-4]`: RFC 4180 quoting, formula injection, BOM/encoding, tenant isolation via the API, parsing the download in Playwright with a real CSV parser, background export threshold.
- `[4-5]`: Streaming and memory for large exports, data retention and privacy of export files, contracts with downstream importers (header changes as breaking changes), and reconciliation checks between export totals and the source of truth.

</details>
