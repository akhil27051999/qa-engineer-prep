# Performance Testing: Cheatsheet

> One page of k6 syntax, run commands, formulas and checklists for load testing. Useful at every level; the checklists at the end are `[2-4]` and `[4-5]` habits.

Local targets only. Option names checked against **k6 v2.4.0**.

## Run k6

| Task | Command |
|---|---|
| Run a script | `k6 run script.js` |
| Run in Docker, script on stdin | `docker run --rm -i --add-host=host.docker.internal:host-gateway -e BASE_URL=http://host.docker.internal:3000 grafana/k6 run - < script.js` |
| Pass a variable | `k6 run -e BASE_URL=http://localhost:3000 script.js` (read with `__ENV.BASE_URL`) |
| Override load quickly | `k6 run --vus 10 --duration 30s script.js` or `--iterations 100` |
| Quiet progress bar | `k6 run -q script.js` |
| Choose summary stats | `k6 run --summary-trend-stats "avg,med,p(95),p(99),max,count" script.js` |
| Export summary JSON | `k6 run --summary-export=summary.json script.js` |
| Stream every sample | `k6 run --out json=results.json script.js` |
| Debug HTTP | `k6 run --http-debug=full --iterations 1 script.js` |
| Ignore thresholds (exploring) | `k6 run --no-thresholds script.js` |
| Exit codes seen | `0` all thresholds passed, `99` thresholds crossed (also when aborted by `abortOnFail`) |

## Script skeleton

```javascript
import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { SharedArray } from 'k6/data';
import { Trend, Counter, Rate } from 'k6/metrics';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
const users = new SharedArray('users', () => JSON.parse(open('./users.json'))); // one copy for all VUs
const checkoutTime = new Trend('checkout_time', true);

export const options = { /* executors, thresholds: see below */ };

export function setup() {            // once, before load; return value goes to every iteration
  return { token: 'test-token' };
}

export default function (data) {    // one iteration = one user journey
  group('checkout', () => {
    const res = http.post(`${BASE_URL}/api/orders`, JSON.stringify({ items: [] }), {
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.token}` },
      tags: { name: 'create-order' },  // group URLs, enable per-endpoint thresholds
    });
    check(res, { 'created': (r) => r.status === 201 });
    checkoutTime.add(res.timings.duration);
  });
  sleep(Math.random() * 2 + 1);      // think time (closed model)
}

export function teardown(data) {}    // once, after load
```

`users.json` must exist next to the script for `open()` to work.

## Executors

| Executor | Model | You set | Use for |
|---|---|---|---|
| `shared-iterations` | Closed | `vus`, `iterations` | Fixed amount of work, e.g. data seeding |
| `per-vu-iterations` | Closed | `vus`, `iterations` (each) | Each user does N journeys |
| `constant-vus` | Closed | `vus`, `duration` | Simple steady load |
| `ramping-vus` | Closed | `stages` of VU targets | Classic load / stress ramp |
| `constant-arrival-rate` | Open | `rate`, `timeUnit`, `duration`, `preAllocatedVUs`, `maxVUs` | Steady requests per second |
| `ramping-arrival-rate` | Open | `startRate`, `stages`, VU limits | Capacity, breakpoint, spike |
| `externally-controlled` | Either | control via CLI/API at run time | Manual exploration |

Shorthand: `options.stages` = `ramping-vus`; `options.vus` + `duration` = `constant-vus`.

## Thresholds

```javascript
thresholds: {
  http_req_failed: ['rate<0.01'],                               // under 1% failed requests
  http_req_duration: ['p(95)<300', 'p(99)<900'],                // several rules on one metric
  'http_req_duration{name:create-order}': ['p(95)<200'],        // per tag
  'http_req_duration{scenario:buyers}': ['p(95)<200'],          // per scenario
  checks: ['rate>0.99'],                                         // make failed checks fail the run
  dropped_iterations: ['count==0'],                              // open model actually delivered
  http_reqs: ['rate>50'],                                        // minimum throughput
  checkout_time: [{ threshold: 'p(95)<400', abortOnFail: true, delayAbortEval: '10s' }],
}
```

## Built-in metrics to read first

`http_req_duration` (latency) · `http_req_failed` (error rate) · `http_reqs` (throughput) · `checks` · `iterations` / `iteration_duration` · `vus` / `vus_max` · `dropped_iterations` · `http_req_waiting` (time to first byte) · `http_req_connecting` / `http_req_tls_handshaking` (connection cost) · `data_received`

## Formulas

| Need | Formula | Example |
|---|---|---|
| Little's Law | `concurrency = rate × time in system` | 100 req/s × 0.2 s = 20 in flight |
| Max throughput of a pool | `pool size / hold time` | 5 / 0.05 s = 100 per second |
| Closed-model rate | `VUs / (response time + think time)` | 200 / (0.2 + 3) ≈ 62 req/s |
| VUs for an open model | `rate × iteration duration`, plus headroom | 150/s × 0.5 s = 75, set `maxVUs` well above |
| Error budget | `(1 − SLO) × requests` | 99.9% of 10M = 10,000 allowed failures |

## Test types at a glance

| Type | Shape | Question |
|---|---|---|
| Smoke | 1–few VUs, short | Script and system work? |
| Load | Ramp to expected peak, hold | Meets SLO at peak? |
| Stress | Steps above peak, then down | How does it fail, does it recover? |
| Spike | Sudden jump and drop | Survives bursts, autoscaler fast enough? |
| Soak | Normal load for hours | Leaks, slow growth? |
| Capacity | Step up until SLO breaks | Max load inside SLO? |
| Breakpoint | Rate up until failure, abort | Where and how does it break? |
| Scalability | Same test at 1, 2, 4 instances | Does capacity grow with instances? |

## Other tools, one line each

| Tool | Run command |
|---|---|
| JMeter (non-GUI, HTML report) | `jmeter -n -t plan.jmx -l results.jtl -e -o report/` |
| Gatling (Maven plugin) | `mvn gatling:test` |
| Lighthouse (single page) | `npx lighthouse http://localhost:8080 --only-categories=performance --output=html --output-path=./lh.html` |
| Lighthouse CI | `npx lhci autorun` with a `lighthouserc.json` |

The JMeter, Gatling and single-page Lighthouse commands were not run for this folder; `lhci autorun` was (see [Lab 8](labs.md#lab-8-front-end-budget-with-lighthouse-ci)).

## Core Web Vitals ("good" at the 75th percentile)

LCP ≤ 2.5 s · INP ≤ 200 ms · CLS ≤ 0.1. Lighthouse (lab) uses TBT in place of INP.

## Checklist: before a run

- [ ] Target is a test environment I am allowed to load (never a public or third-party site)
- [ ] Goals agreed: rate per journey, p95/p99, error rate, duration
- [ ] Workload model chosen (open or closed) and written down
- [ ] Test data varied enough to avoid fake cache hits; enough accounts for all VUs
- [ ] Load generator on its own machine, monitored
- [ ] Dashboards open for app, DB, infra; clocks in UTC
- [ ] Smoke run passed; thresholds include `checks` and `dropped_iterations`
- [ ] Environment differences from production listed

## Checklist: reading results

- [ ] Thresholds and exit code first
- [ ] Checks: any failures? What did the failing responses contain?
- [ ] p50 / p95 / p99 per endpoint, not the average
- [ ] Sample count high enough for the percentile you quote
- [ ] Throughput reached the target? `dropped_iterations` = 0?
- [ ] Time series: when did latency or errors start, at what load?
- [ ] Server side at that moment: CPU, memory, GC, pools, DB, dependencies (USE: utilisation, saturation, errors)
- [ ] Generator healthy the whole time
- [ ] Write-up: load, symptom, evidence, suspected cause, next test
