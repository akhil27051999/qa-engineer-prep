# 04 How would you test search with filters and pagination?

> Test design for product search: relevance, filters, sorting, pagination and URL state. Covers data-driven testing and test data control. Targets `[0-2]` and `[2-4]` most.

## The prompt

> "ShopLite has a product search page. You type a query, then filter by category, price range, brand and 'in stock only', sort by relevance, price or newest, and page through results, 20 per page. How would you test it?"

## Clarifying questions to ask

1. What does "match" mean: exact words, partial words, typos, synonyms, plurals?
2. Which fields are searched: name only, or description, brand, SKU (stock-keeping unit, the product code)?
3. Do filters combine with AND across groups and OR within a group (two brands = either brand)?
4. Is pagination by page number (offset) or by cursor? What happens past the last page?
5. Is the search state in the URL (shareable, back button works)?
6. How fresh is the index: does a new product appear instantly or after a delay?
7. Are filter counts shown ("Brand A (12)") and must they update with other filters?
8. Is there autocomplete?
9. What is the catalogue size in production, and the expected response time?

<details><summary>Risk map</summary>

| Risk | Impact | Notes |
|---|---|---|
| Wrong results (missing products, or products that don't match a filter) | High | Directly loses sales |
| Duplicates or gaps between pages | High | Common with offset pagination when sort is not unique or data changes |
| Slow search with many filters | High | Users leave |
| Injection through the query (SQL, search-engine query syntax, XSS in "results for ...") | Critical | Query text is echoed and passed to a backend |
| Filter state lost on back button or refresh | Medium | Annoying, common |
| Counts don't match results | Medium | Erodes trust |

</details>

<details><summary>Test ideas</summary>

**Functional**

- Query matching name, brand, SKU; case-insensitive; with accents (`café` vs `cafe`) if supported.
- Each filter alone, then pairs, then all together.
- Each sort order, including ties (two products with the same price: is the order stable?).
- Clear one filter, clear all.
- Result count text matches the number of items across all pages.
- URL reflects query, filters, sort and page; pasting the URL in a new tab shows the same results.
- Back button returns to the previous filter state.

**Negative and edge**

- Empty query (show all? show nothing? ask).
- No results: helpful message, suggestions.
- Only spaces; 1 character; very long query; emoji; SQL-like text (`' OR 1=1 --`); HTML (`<script>`).
- Price "from" greater than "to"; negative price; letters in price box.
- Page number in the URL changed by hand to `0`, `-1`, `abc`, `999999`.
- A product is added or removed while the user is on page 2 (does page 3 skip or repeat an item?).
- Product out of stock with "in stock only" checked.

**Boundary values** (20 per page)

| Data set | Expected |
|---|---|
| 0 results | No pagination shown |
| 1 result | 1 page |
| 20 results | Exactly 1 page, no "next" |
| 21 results | 2 pages; page 2 has 1 item |
| 40 results | 2 pages, both full |
| 41 results | 3 pages |
| Price filter $10–$20 | Products at $9.99 (out), $10.00 (in), $20.00 (in), $20.01 (out). Ask whether the range is inclusive. |

**Security**

- Query text is HTML-escaped where it is shown ("Results for ...").
- Query is passed safely to the database or search engine (no injection, no access to hidden fields).
- Unpublished or deleted products never appear; seller-only products are hidden from buyers.
- Very expensive queries (huge page size in the API, `?limit=100000`) are capped.

**Performance**

- Response time for common and worst-case queries (many filters, broad term) against production-size data in staging.
- Debounce on type-ahead: typing 10 characters does not send 10 slow requests that arrive out of order (the old response must not overwrite the new one).

**Accessibility**

- Filters are real checkboxes and inputs with labels; usable by keyboard.
- Result count change is announced (live region) when filters change.
- Pagination links have clear names ("Page 3", "Next page") and the current page is marked (`aria-current="page"`).

**Compatibility**

- Mobile layout: filters in a drawer; drawer usable on small screens.
- Browsers: URL state and back button behave the same.

**Data**

- Seed a known catalogue (for example 41 products with controlled names, prices and brands) so every expected result is known in advance. Searching a shared, changing catalogue makes tests flaky.
- Index sync: product updated in admin appears with new price in search within the agreed delay.

</details>

<details><summary>What to automate, at which level, and why</summary>

| Level | What | Why |
|---|---|---|
| Unit | Query builder: filters to query conversion, price parsing, page math (offset = (page − 1) × 20) | Many combinations; quick |
| API | Data-driven tests against a seeded catalogue: each filter, combinations, sorts, page boundaries, injection strings, limit caps | Most of the logic; fast and stable |
| UI (Playwright) | A few journeys: search + filter + page 2 + back button; URL sharing; no-results page | Proves UI state and URL handling |
| Performance | Load test of the search API with realistic query mix, in staging | Real-size data needed |

Pairwise testing (choose a small set of combinations that covers every pair of filter values) keeps filter combinations manageable instead of testing every combination.

</details>

<details><summary>Sample test cases</summary>

| ID | Title | Data | Steps | Expected |
|---|---|---|---|---|
| SR-01 | Exact page boundary | 21 products named "lamp" | Search "lamp" | 2 pages; page 2 shows 1 item |
| SR-02 | No duplicates across pages | 41 products, many with the same price | Sort by price, collect all 3 pages | 41 unique IDs |
| SR-03 | Inclusive price range | Products at $9.99, $10.00, $20.00, $20.01 | Filter $10–$20 | Shows $10.00 and $20.00 only |
| SR-04 | Brand OR, category AND | Brands A and B in categories X and Y | Brands A+B, category X | Only X items of brand A or B |
| SR-05 | XSS in query | — | Search `<img src=x onerror=alert(1)>` | Text shown literally; no script runs |
| SR-06 | Bad page in URL | — | Open `?page=-1` and `?page=abc` | Page 1 or a friendly error; no 500 |
| SR-07 | Back button keeps filters | — | Apply 2 filters, go to page 2, open a product, press back | Same filters, page 2 |
| SR-08 | Limit cap | — | API `GET /api/search?q=a&limit=100000` | Capped (e.g. max 100) or 400 |

</details>

<details><summary>Playwright snippet: no duplicates or gaps across pages (API level)</summary>

Targets the made-up ShopLite search API with a seeded catalogue of 41 products tagged `seed-search`. The response shape is assumed to be `{ items: [{ id }], totalPages }`.

```ts
import { test, expect } from '@playwright/test';

test('paging through sorted results returns every product exactly once', async ({ request }) => {
  const seen: string[] = [];
  let page = 1;
  let totalPages = 1;

  do {
    const res = await request.get('/api/search', {
      params: { q: 'seed-search', sort: 'price_asc', page, pageSize: 20 },
    });
    expect(res.ok()).toBeTruthy();
    const body = (await res.json()) as { items: { id: string }[]; totalPages: number };
    totalPages = body.totalPages;
    seen.push(...body.items.map((item) => item.id));
    page += 1;
  } while (page <= totalPages);

  expect(totalPages).toBe(3);
  expect(seen).toHaveLength(41);
  expect(new Set(seen).size).toBe(41);
});
```

If this fails with duplicates, the usual cause is sorting by a non-unique field. The fix is a tie-breaker (for example sort by price, then by ID).

</details>

<details><summary>What interviewers listen for</summary>

- `[0-2]`: Page boundaries with real numbers (20, 21, 40, 41), inclusive price range, empty and no-results cases, back button, special characters.
- `[2-4]`: Seeded catalogue for deterministic tests; most checks at API level; duplicates across pages and sort tie-breakers; out-of-order responses from type-ahead; pairwise for filter combinations.
- `[4-5]`: Talks about relevance quality (a set of "golden queries" with expected top results reviewed over time), index freshness as a measurable target, production-size performance data, and search analytics (zero-result rate) as a quality signal after release.

</details>
