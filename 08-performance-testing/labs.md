# Performance Testing: Labs

> Nine hands-on drills with k6 and Lighthouse CI against a server running on your own machine. Labs 1 to 3 suit `[0-2]`, Labs 4 to 6 `[2-4]`, Labs 7 and 8 bring in `[4-5]` CI and reporting habits.

**Never point these scripts at a public website**, including the practice sites used elsewhere in this repo. Every lab here targets `localhost`.

**What was really run.** Every script in this file was run with **k6 v2.4.0** (Docker image `grafana/k6`), **Node 26**, **Lighthouse 13.7.0** and **@lhci/cli 0.16.1** on macOS. The "Verify" outputs are copied from those runs. Your numbers will differ (timing is random by design); the *shape* should match. Native `k6` installed with Homebrew was not used for the recorded runs; the commands are the same.

---

## Lab 0: Setup the local ShopLite server

**Goal**
Run a tiny API that behaves like a real one: some slow requests, a small database connection pool, and a cache.

**Setup**
- Node 18 or newer (`node --version`).
- k6, either native or Docker:
  - Native: `brew install k6` (macOS) or see the k6 install docs for Linux and Windows.
  - Docker: `docker pull grafana/k6`.

**Steps**
1. Make a folder and save this as `server.js`:

```javascript
// server.js: a tiny local API to practise load testing against.
// Node 18+, no dependencies. Run: node server.js   (listens on PORT, default 3000)
const http = require('node:http');

const PORT = Number(process.env.PORT || 3000);
const POOL_SIZE = Number(process.env.POOL_SIZE || 5);       // fake DB connection pool size
const POOL_WAIT_MS = Number(process.env.POOL_WAIT_MS || 500); // max wait for a connection
const SLOW_PCT = Number(process.env.SLOW_PCT || 5);          // % of product reads that are slow
const CACHE = process.env.CACHE !== 'off';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rand = (min, max) => min + Math.random() * (max - min);

// Fake connection pool: only POOL_SIZE queries run at once, the rest wait in a queue.
let inUse = 0;
const waiters = [];
function acquire() {
  if (inUse < POOL_SIZE) { inUse++; return Promise.resolve(); }
  return new Promise((resolve, reject) => {
    const w = { resolve, timer: null };
    w.timer = setTimeout(() => {
      waiters.splice(waiters.indexOf(w), 1);
      reject(new Error('pool timeout'));
    }, POOL_WAIT_MS);
    waiters.push(w);
  });
}
function release() {
  const next = waiters.shift();
  if (next) { clearTimeout(next.timer); next.resolve(); } else { inUse--; }
}

const cache = new Map();
const products = Array.from({ length: 50 }, (_, i) => ({ id: i + 1, name: `Item ${i + 1}`, price: 10 + i }));

function send(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  try {
    if (req.method === 'GET' && url.pathname === '/health') return send(res, 200, { status: 'ok' });

    if (req.method === 'GET' && url.pathname === '/api/products') {
      await sleep(rand(5, 15));
      return send(res, 200, products);
    }

    const m = url.pathname.match(/^\/api\/products\/(\d+)$/);
    if (req.method === 'GET' && m) {
      // Most reads are fast; SLOW_PCT% hit a slow path. Averages hide this, p99 shows it.
      const slow = Math.random() * 100 < SLOW_PCT;
      await sleep(slow ? rand(400, 800) : rand(10, 30));
      const p = products.find((x) => x.id === Number(m[1]));
      return p ? send(res, 200, p) : send(res, 404, { error: 'not found' });
    }

    if (req.method === 'GET' && url.pathname === '/api/search') {
      const q = url.searchParams.get('q') || '';
      if (CACHE && cache.has(q)) return send(res, 200, { q, results: cache.get(q), cached: true });
      await sleep(rand(150, 250)); // cache miss is slow
      const results = products.filter((p) => p.name.includes(q)).slice(0, 5);
      if (CACHE) cache.set(q, results);
      return send(res, 200, { q, results, cached: false });
    }

    if (req.method === 'POST' && url.pathname === '/api/orders') {
      let body = '';
      for await (const chunk of req) body += chunk;
      try { await acquire(); } catch { return send(res, 503, { error: 'db pool exhausted' }); }
      try {
        await sleep(rand(40, 60)); // the "query"
        return send(res, 201, { orderId: Date.now(), items: JSON.parse(body || '{}').items || [] });
      } finally { release(); }
    }

    return send(res, 404, { error: 'no route' });
  } catch (e) {
    return send(res, 500, { error: e.message });
  }
});

server.listen(PORT, () => console.log(`shoplite-server on http://localhost:${PORT} pool=${POOL_SIZE} slow=${SLOW_PCT}% cache=${CACHE}`));
```

2. Start it in its own terminal: `node server.js`
3. Save every k6 script below in the same folder.

**How to run k6 in every lab**
- Native: `k6 run <script>.js`
- Docker (no mount needed; the script is fed on stdin):
  `docker run --rm -i --add-host=host.docker.internal:host-gateway -e BASE_URL=http://host.docker.internal:3000 grafana/k6 run - < <script>.js`
  Inside a container `localhost` means the container itself, so the script reads `BASE_URL`.

**Verify**
```bash
curl -s localhost:3000/health
# {"status":"ok"}
curl -s -o /dev/null -w '%{http_code}\n' -X POST localhost:3000/api/orders -d '{"items":[]}'
# 201
```

**Break it**
Start a second copy: `node server.js` again. You get `Error: listen EADDRINUSE: address already in use :::3000`. Port clashes are real: while writing these labs, another local container was already forwarding `127.0.0.1:3000`, so requests from Docker reached the wrong app and returned HTML. Check with `lsof -nP -iTCP:3000 -sTCP:LISTEN`, then run on another port: `PORT=3100 node server.js` and pass `BASE_URL=http://localhost:3100` (or `http://host.docker.internal:3100` for Docker).

---

## Lab 1: Smoke test with checks and thresholds

**Goal**
Write the smallest useful k6 test: one user, a few iterations, checks on status and content, thresholds that fail the run.

**Setup**
Server from Lab 0 running. Save as `smoke.js`:

```javascript
import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

export const options = {
  vus: 1,
  iterations: 10,
  thresholds: {
    http_req_failed: ['rate==0'],          // smoke: zero errors allowed
    http_req_duration: ['p(95)<1000'],
    checks: ['rate==1'],
  },
};

export default function () {
  const res = http.get(`${BASE_URL}/api/products`);
  check(res, {
    'status is 200': (r) => r.status === 200,
    'has 50 products': (r) => r.json().length === 50,
  });
  sleep(1);
}
```

**Steps**
1. `k6 run smoke.js`
2. Read the `THRESHOLDS` block first, then `checks`, then `http_req_duration`.
3. `echo $?` straight after the run to see the exit code.

**Verify**
```
  █ THRESHOLDS
    checks
    ✓ 'rate==1' rate=100.00%
    http_req_duration
    ✓ 'p(95)<1000' p(95)=15.83ms
    http_req_failed
    ✓ 'rate==0' rate=0.00%
...
    ✓ status is 200
    ✓ has 50 products
```
Exit code `0`.

**Break it**
Change `=== 50` to `=== 51` (and the check name). Run again:
```
    ✗ 'rate==1' rate=50.00%
      ↳  0% — ✓ 0 / ✗ 10
level=error msg="thresholds on metrics 'checks' have been crossed"
```
Exit code `99`. Notice the requests themselves did not fail (`http_req_failed` still 0%): only the content was wrong. That is why content checks plus a `checks` threshold matter.

---

## Lab 2: Load test with ramp-up, think time and percentiles

**Goal**
Run a ramping closed-model test and see with your own eyes why the average lies.

**Setup**
Save as `load.js`:

```javascript
import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Trend } from 'k6/metrics';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
const productLatency = new Trend('product_latency', true); // true = time values

export const options = {
  stages: [
    { duration: '10s', target: 20 }, // ramp up to 20 virtual users
    { duration: '20s', target: 20 }, // hold
    { duration: '5s', target: 0 },   // ramp down
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],                    // under 1% errors
    'http_req_duration{name:product}': ['p(95)<300', 'p(99)<900'],
    checks: ['rate>0.99'],
  },
  summaryTrendStats: ['avg', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

export default function () {
  group('browse', () => {
    const list = http.get(`${BASE_URL}/api/products`, { tags: { name: 'list' } });
    check(list, { 'list 200': (r) => r.status === 200 });

    const id = Math.floor(Math.random() * 50) + 1;
    const one = http.get(`${BASE_URL}/api/products/${id}`, { tags: { name: 'product' } });
    check(one, { 'product 200': (r) => r.status === 200 });
    productLatency.add(one.timings.duration);
  });
  sleep(Math.random() * 2 + 1); // think time: 1 to 3 seconds
}
```

**Steps**
1. `k6 run load.js` (about 35 seconds).
2. Find the `{ name:product }` line. Compare `avg`, `p(95)` and `p(99)`.
3. Work out requests per second from Little's Law: 20 users, each iteration about 2 s (two fast requests plus 1 to 3 s think time), so about `20 / 2 ≈ 10` iterations per second at the hold, 2 requests each. Compare with `iterations` and `http_reqs` in the output (they include ramp time, so they will be lower).

**Verify**
```
    http_req_duration{name:product}
    ✓ 'p(95)<300' p(95)=31.41ms
    ✓ 'p(99)<900' p(99)=681.76ms
...
      { name:product }.............: avg=34.53ms med=22.27ms p(90)=30.25ms p(95)=31.41ms p(99)=681.76ms max=722.33ms
    iteration_duration.............: avg=2.04s ...
    iterations.....................: 279    7.619375/s
```
The average (34.5 ms) is *higher* than p95 (31.4 ms), and p99 is 20 times the median. That is 5% of requests on the slow path.

**Break it**
Stop the server and restart it with more slow requests: `SLOW_PCT=20 node server.js`. Run again:
```
    ✗ 'p(95)<300' p(95)=662.79ms
    ✓ 'p(99)<900' p(99)=789.96ms
level=error msg="thresholds on metrics 'http_req_duration{name:product}' have been crossed"
```
Explain to yourself why p95 moved so much more than the average would suggest. (Now 20% of requests are slow, so p95 lands inside the slow group.)

---

## Lab 3: Open model, arrival rate and Little's Law

**Goal**
Drive the order endpoint at a fixed arrival rate, predict its capacity with Little's Law, then prove it.

**Setup**
Save as `open-model.js`:

```javascript
import http from 'k6/http';
import { check } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
const RATE = Number(__ENV.RATE || 50);

export const options = {
  scenarios: {
    checkout: {
      executor: 'constant-arrival-rate', // open model: new iterations start on a clock
      rate: RATE,                        // iterations started per timeUnit
      timeUnit: '1s',
      duration: '20s',
      preAllocatedVUs: 20,
      maxVUs: 200,
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<200'],
    dropped_iterations: ['count==0'], // k6 could not keep up with the target rate
  },
  summaryTrendStats: ['avg', 'med', 'p(95)', 'p(99)', 'max'],
};

export default function () {
  const res = http.post(
    `${BASE_URL}/api/orders`,
    JSON.stringify({ items: [{ sku: 'SKU-1', qty: 1 }] }),
    { headers: { 'Content-Type': 'application/json' }, tags: { name: 'create-order' } },
  );
  check(res, { 'order created': (r) => r.status === 201 });
}
```

**Steps**
1. Predict: pool of 5 connections, each order holds one for 40 to 60 ms. Max throughput ≈ `5 / 0.05 = 100` orders per second.
2. `k6 run -e RATE=50 open-model.js` (below the limit).
3. `k6 run -e RATE=150 open-model.js` (above the limit).

**Verify**
At 50/s:
```
    ✓ 'count==0' count=0
    ✓ 'p(95)<200' p(95)=64.9ms
    ✓ 'rate<0.01' rate=0.00%
    http_reqs......................: 1001   49.898669/s
```
At 150/s:
```
    ✗ 'count==0' count=85
    ✗ 'p(95)<200' p(95)=577.39ms
    ✗ 'rate<0.01' rate=34.01%
    ✗ order created
      ↳  65% — ✓ 1924 / ✗ 992
    vus_max........................: 98     min=38          max=98
level=error msg="thresholds on metrics 'dropped_iterations, http_req_duration, http_req_failed' have been crossed"
```
Exit code `99`. The server answered `503 db pool exhausted` for a third of orders, and k6 needed many more VUs because each request now waited about half a second.

**Break it**
Restart the server with a smaller pool: `POOL_SIZE=2 node server.js`. Predict the new limit (`2 / 0.05 = 40` per second), then run at 50/s:
```
    ✗ 'count==0' count=8
    ✗ 'p(95)<200' p(95)=554.52ms
    ✗ 'rate<0.01' rate=18.22%
```
The same rate that passed easily now fails, exactly as the maths said.

---

## Lab 4: Breakpoint test that stops itself

**Goal**
Raise the arrival rate steadily until the system breaks, and let k6 abort as soon as it does.

**Setup**
Server back to defaults (`node server.js`). Save as `breakpoint.js`:

```javascript
import http from 'k6/http';
import { check } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

export const options = {
  scenarios: {
    breakpoint: {
      executor: 'ramping-arrival-rate',
      startRate: 10,
      timeUnit: '1s',
      preAllocatedVUs: 50,
      maxVUs: 500,
      stages: [{ duration: '60s', target: 300 }], // keep raising the rate until something gives
    },
  },
  thresholds: {
    // Stop the test as soon as the system is clearly broken. delayAbortEval avoids
    // aborting on the first few noisy seconds.
    http_req_failed: [{ threshold: 'rate<0.05', abortOnFail: true, delayAbortEval: '5s' }],
    http_req_duration: [{ threshold: 'p(95)<500', abortOnFail: true, delayAbortEval: '5s' }],
  },
};

export default function () {
  const res = http.post(`${BASE_URL}/api/orders`, '{"items":[]}', {
    headers: { 'Content-Type': 'application/json' },
  });
  check(res, { 'order created': (r) => r.status === 201 });
}
```

**Steps**
1. `k6 run breakpoint.js`
2. Note the time it stopped and the rate shown on the progress line.
3. Compare that rate with your Little's Law estimate from Lab 3.

**Verify**
```
breakpoint ✗ [  43% ] 063/072 VUs  0m26.0s/1m0s  135.59 iters/s
    ✗ 'p(95)<500' p(95)=541.39ms
    ✓ 'rate<0.05' rate=2.39%
running (0m26.0s), 000/072 VUs, 1799 complete and 70 interrupted iterations
level=error msg="thresholds on metrics 'http_req_duration' were crossed; at least one has abortOnFail enabled, stopping test prematurely"
```
It stopped at 26 s of 60 s, at about 135 iterations per second. Latency broke first; errors had started but were still under 5%. The rate at the moment of failure is a bit above the 100/s estimate because thresholds look at the whole run so far, and the early low-rate seconds pull the numbers down.

**Break it**
Remove `abortOnFail` and run again. The test runs all 60 seconds and ends with a far higher error rate, hammering a system that was already broken. On a shared environment, that is how you ruin everyone else's afternoon.

---

## Lab 5: Mixed scenarios with per-scenario thresholds

**Goal**
Run browsing (closed model) and buying (open model) at the same time, with separate pass/fail rules.

**Setup**
Save as `scenarios.js`:

```javascript
import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

export const options = {
  scenarios: {
    browsers: {
      executor: 'constant-vus',
      exec: 'browse',
      vus: 10,
      duration: '20s',
    },
    buyers: {
      executor: 'constant-arrival-rate',
      exec: 'buy',
      rate: 5,
      timeUnit: '1s',
      duration: '20s',
      preAllocatedVUs: 5,
      maxVUs: 20,
      startTime: '5s', // buyers join after browsers warm things up
    },
  },
  thresholds: {
    'http_req_duration{scenario:browsers}': ['p(90)<300'],
    'http_req_duration{scenario:buyers}': ['p(95)<200'],
    'checks{scenario:buyers}': ['rate>0.99'],
  },
};

export function browse() {
  const res = http.get(`${BASE_URL}/api/products/${Math.floor(Math.random() * 50) + 1}`);
  check(res, { 'browse 200': (r) => r.status === 200 });
  sleep(1);
}

export function buy() {
  const res = http.post(`${BASE_URL}/api/orders`, '{"items":[{"sku":"SKU-2","qty":1}]}', {
    headers: { 'Content-Type': 'application/json' },
  });
  check(res, { 'buy 201': (r) => r.status === 201 });
}
```

**Steps**
1. `k6 run scenarios.js`
2. Find the per-scenario lines under `http_req_duration`.

**Verify**
```
    checks{scenario:buyers}
    ✓ 'rate>0.99' rate=100.00%
    http_req_duration{scenario:browsers}
    ✓ 'p(90)<300' p(90)=30.01ms
    http_req_duration{scenario:buyers}
    ✓ 'p(95)<200' p(95)=61.75ms
```

**Break it**
Change the browsers threshold to `p(95)<300`. In the recorded run it failed with `✗ 'p(95)<300' p(95)=477.92ms`, and on other runs it passes. With about 200 browse requests and 5% of them slow by design, p95 sits right on the edge of the slow group, so it flips between runs. This is a flapping threshold (see [troubleshooting #10](troubleshooting.md#10-perf-thresholds-flap-in-ci)). Decide: more samples (longer test), or a percentile that matches what you actually want to protect.

---

## Lab 6: Caching skews the result

**Goal**
See how repeated test data turns a load test into a cache benchmark.

**Setup**
Save as `cache-skew.js`:

```javascript
import http from 'k6/http';
import { check } from 'k6';
import exec from 'k6/execution';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
const UNIQUE = __ENV.UNIQUE === 'true';

export const options = {
  vus: 10,
  duration: '15s',
  summaryTrendStats: ['avg', 'med', 'p(95)', 'p(99)'],
};

export default function () {
  // Same query every time = every request after the first is a cache hit.
  // UNIQUE=true gives each iteration its own query, like real users searching different things.
  const q = UNIQUE ? `Item ${exec.scenario.iterationInTest}` : 'Item 1';
  const res = http.get(`${BASE_URL}/api/search?q=${encodeURIComponent(q)}`);
  check(res, { 'search 200': (r) => r.status === 200 });
}
```

**Steps**
1. Restart the server so the cache is empty.
2. `k6 run cache-skew.js` (same query every time).
3. `k6 run -e UNIQUE=true cache-skew.js` (new query every time).

**Verify**
Same query:
```
    http_req_duration..............: avg=928.49µs med=711.41µs p(95)=1.99ms p(99)=3.91ms
    http_reqs......................: 147407 9826.39931/s
```
Unique queries:
```
    http_req_duration..............: avg=200.18ms med=200.11ms p(95)=245.87ms p(99)=250ms
    http_reqs......................: 755    49.648553/s
```
Same server, same code: about 200 times faster and 200 times more throughput, purely from test data.

**Break it**
Restart with `CACHE=off node server.js` and run the "same query" version. Recorded: `avg=200.41ms ... http_reqs: 754 49.585713/s`. Now the fixed query looks like the unique one. Ask yourself which of the three runs matches production, and how you would find out (cache hit ratio in production metrics).

---

## Lab 7: Machine-readable results and a CI gate

**Goal**
Keep results as JSON for later comparison and wire a smoke test into GitHub Actions.

**Setup**
Save as `summary.js`:

```javascript
import http from 'k6/http';

export const options = { vus: 1, iterations: 3, thresholds: { http_req_duration: ['p(95)<500'] } };

export default function () {
  http.get(`${__ENV.BASE_URL || 'http://localhost:3000'}/health`);
}

export function handleSummary(data) {
  const p95 = data.metrics.http_req_duration.values['p(95)'];
  return {
    stdout: `p95=${p95.toFixed(1)}ms reqs=${data.metrics.http_reqs.values.count}\n`,
    'summary.json': JSON.stringify(data, null, 2), // keep the raw numbers as a CI artifact
  };
}
```

And save this workflow as `.github/workflows/perf-smoke.yml` in a practice repo (it starts the server inside the runner, so it never touches a public site):

```yaml
name: perf-smoke
on:
  pull_request:
  workflow_dispatch:

jobs:
  k6-smoke:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 22
      - name: Start the app under test
        run: |
          node server.js &
          for i in $(seq 1 20); do curl -sf http://localhost:3000/health && break; sleep 1; done
      - uses: grafana/setup-k6-action@v1
      - name: Run k6 smoke test
        run: k6 run --summary-export=k6-summary.json smoke.js
      - name: Keep results
        if: ${{ !cancelled() }}
        uses: actions/upload-artifact@v7
        with:
          name: k6-results
          path: k6-summary.json
```

**Steps**
1. `k6 run summary.js` and check that `summary.json` appears in the folder.
2. `k6 run -q --iterations 3 --summary-export=export.json smoke.js` and open `export.json`.
3. Push the workflow to a practice repo and open a pull request. (Action versions were current when written; check each action's releases page.)

**Verify**
Step 1 prints the custom line instead of the default summary:
```
p95=0.5ms reqs=3
```
Step 2: `export.json` starts with
```
{
    "root_group": {
        "id": "d41d8cd98f00b204e9800998ecf8427e",
        "groups": {},
        "checks": {
            "status is 200": {
```
In the Docker run used for this lab, `summary.json` was written inside the container; mount a folder (`-v "$PWD":/scripts -w /scripts`) to keep it. The GitHub Actions workflow was checked to parse as valid YAML but **was not run** on GitHub for this repo.

**Break it**
Set the smoke threshold to `p(95)<1` and push. The k6 step exits with code 99, the job turns red, and the `Keep results` step still uploads the JSON because of `if: ${{ !cancelled() }}`. Remove that `if:` and the artifact disappears on failure, exactly when you need it.

---

## Lab 8: Front-end budget with Lighthouse CI

**Goal**
Fail a build when a page gets slower, using Lighthouse CI against a local static page.

**Setup**
- Google Chrome installed. In a new folder: `npm init -y && npm i -D @lhci/cli`
- `site/index.html`:

```html
<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>ShopLite</title></head>
<body><h1>ShopLite</h1><p>Local page for Lighthouse practice.</p></body>
</html>
```

- `lighthouserc.json`:

```json
{
  "ci": {
    "collect": {
      "staticDistDir": "./site",
      "numberOfRuns": 3,
      "settings": { "preset": "desktop" }
    },
    "assert": {
      "assertions": {
        "categories:performance": ["error", { "minScore": 0.9 }],
        "largest-contentful-paint": ["error", { "maxNumericValue": 2500 }],
        "cumulative-layout-shift": ["error", { "maxNumericValue": 0.1 }],
        "total-blocking-time": ["warn", { "maxNumericValue": 200 }]
      }
    },
    "upload": { "target": "filesystem", "outputDir": "./lhci-report" }
  }
}
```

**Steps**
1. `npx lhci autorun` (if Chrome is not found, set `CHROME_PATH` to your Chrome binary).
2. Open one of the `.report.html` files in `lhci-report/`.

**Verify**
```
Running Lighthouse 3 time(s) on http://localhost:64515/index.html
...
Checking assertions against 1 URL(s), 3 total run(s)

All results processed!
...
Done running autorun.
```
Exit code `0` (the port number will differ; LHCI serves `staticDistDir` on a random local port).

**Break it**
Add a script that blocks the main thread for 3 seconds before the heading:
```html
<script>const t = Date.now(); while (Date.now() - t < 3000) {}</script>
```
Run again:
```
  ✘  categories.performance failure for minScore assertion
        expected: >=0.9
           found: 0.65
  ✘  largest-contentful-paint failure for maxNumericValue assertion
        expected: <=2500
           found: 3162.94215
Assertion failed. Exiting with status code 1.
```
Note that the TBT warning did **not** appear in this run. The likely reason: the script blocked before the first paint, and TBT only counts blocking time between first contentful paint and the page becoming interactive. Each lab metric sees a different slice of the problem, which is why you assert on several.
