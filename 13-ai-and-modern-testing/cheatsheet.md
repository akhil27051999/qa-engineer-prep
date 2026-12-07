# AI and modern testing: cheatsheet

> One page of commands, snippets and checklists for AI feature testing, visual, property-based, mutation, fault injection, flags and observability. For quick revision at any level.

Versions used: `@playwright/test` 1.65.2, `fast-check` 4.11.0, `@stryker-mutator/core` 10.1.1. Code examples are from [labs.md](labs.md).

## Testing an LLM feature: checklist

| Area | Check |
|---|---|
| Deterministic shell | API status, schema, auth, length limits, timeout and error UI, rate limits |
| Quality | golden dataset, each case run N times, pass rate per case and per tag |
| Facts | required facts present, wrong facts absent, refuses when answer isn't in docs |
| RAG | right docs retrieved? answer supported by them? citations real? |
| Injection | direct + indirect (files, pages, reviews), other languages, encodings |
| Leakage | system prompt, secrets, other users' data, logs |
| Agency | tools limited, server checks ownership and amounts, human confirm on risky actions |
| Bias | paired prompts (swap name, gender, dialect), compare answers and refusal rates |
| Cost and latency | tokens or cost per conversation, slow responses, provider down fallback |
| Change | model ID pinned (app and judge), prompt versioned, eval on every change |

## Scoring methods, cheapest first

```
contains / not contains / regex / JSON schema / length   -> facts, banned content, format
embedding similarity to a reference                       -> "same meaning" (tune threshold)
human rubric                                              -> ground truth, calibration
LLM-as-judge                                              -> tone, helpfulness at scale
   caveats: position, verbosity, self-preference bias; calibrate vs humans; pin judge model
```

## Eval harness shape

```ts
for (const c of cases) {
  let passes = 0;
  for (let seed = 1; seed <= RUNS; seed++) {
    if (score(await ask(c.question, seed), c).length === 0) passes++;
  }
  if (passes / RUNS < THRESHOLD) failed++;
}
process.exit(failed ? 1 : 0);
```

```bash
npx tsx evals/run-evals.ts                       # baseline
MODEL_VERSION=v2 npx tsx evals/run-evals.ts      # candidate model
```

## Playwright: visual regression

```ts
await expect(page.locator('.todoapp')).toHaveScreenshot('name.png', {
  maxDiffPixels: 50,             // small budget; a 1% ratio hid a real text change in Lab 5
  animations: 'disabled',
  mask: [page.getByTestId('clock')],   // hide dynamic content
});
```

```bash
npx playwright test --update-snapshots=missing   # create missing baselines
npx playwright test --update-snapshots           # overwrite baselines (review the diff!)
npx playwright test --repeat-each=10             # stability check
npx playwright show-report                       # expected / actual / diff images
```

Baselines are per browser and OS: `name-chromium-darwin.png` vs `name-chromium-linux.png`. Update them in the CI image, for example `mcr.microsoft.com/playwright:v1.65.2-noble` (match your installed version).

## Playwright: fault injection and flags

```ts
await page.route('**/api/products', r => r.fulfill({ status: 500, body: '{"error":"x"}' }));
await page.route('**/api/products', r => r.abort('connectionreset'));
await page.route('**/api/products', async r => { await new Promise(s => setTimeout(s, 5000)); await r.continue().catch(() => {}); });
await page.route('**/api/flags', r => r.fulfill({ json: { newCheckout: true } }));
// Register routes BEFORE page.goto(). Count calls to prove the mock was used.
```

Per dependency, cover: error status, slower than client timeout, connection drop, recovery after retry. Per flag: on, off, flag service down.

## Observability in tests

```ts
const requestId = `test-${randomUUID()}`;
const res = await request.get(url, { headers: { 'x-request-id': requestId } });
await testInfo.attach('request-id', { body: requestId, contentType: 'text/plain' });
expect(res.status(), `grep logs for ${requestId}`).toBe(200);
```

```bash
grep '<request-id>' server.log        # find the exact server line for a failed test
npx playwright show-trace <trace.zip> # network tab: headers, timings, x-request-id
```

W3C trace header: `traceparent: 00-<trace-id>-<span-id>-<flags>`.

## fast-check

```ts
import fc from 'fast-check';
fc.assert(fc.property(fc.array(fc.integer({ min: 0 })), fc.integer({ min: 0, max: 100 }),
  (xs, d) => total(xs, d) >= 0));
fc.assert(prop, { seed: 1891573957, path: '<printed path>' });  // replay a failure
fc.assert(prop, { numRuns: 1000 });                              // search wider (default 100)
```

Property ideas: round trip, invariant, order independence, compare with simple reference, never throws.

## Stryker

```bash
npx stryker run                  # uses stryker.config.json
npx stryker run --incremental    # reuse previous results
open reports/mutation/mutation.html
```

```json
{ "mutate": ["src/pricing/**/*.ts"], "testRunner": "command",
  "commandRunner": { "command": "npx tsx --test unit/*.test.ts" },
  "thresholds": { "high": 90, "low": 70, "break": 80 } }
```

Killed = a test failed (good). Survived = missing assertion. Equivalent mutant = no behaviour change, ignore.

## Playwright AI features (1.65.2, check docs for your version)

```bash
npx playwright --help | grep -iE 'mcp|agent'   # see what your version offers
npx playwright init-agents --loop=claude       # scaffolds planner, generator, healer + .mcp.json
```

Rules: agents on branches, generated and healed tests reviewed like code, extra scrutiny on changed assertions, no production credentials.

## Testing in production

| Practice | Must have |
|---|---|
| Feature flags | both states tested, fallback when flag service down, flags removed after rollout |
| Canary | success metrics defined before release, auto rollback, compare with old version |
| Synthetic checks | test accounts, no real payments, cleanup, traffic tagged, money paths only |
