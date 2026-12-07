# Performance Testing: Concepts

> How load, stress, soak and front-end performance testing work, how to read the numbers, and how to find bottlenecks with your dev and SRE team. Targets `[2-4]` most, with the `[0-2]` basics and `[4-5]` strategy around it.

Performance testing answers one question: **does the system stay fast and correct when real numbers of real users hit it?** A functional test asks "does checkout work?". A performance test asks "does checkout still work, and how fast, when 300 people check out every second?".

All examples use a made-up shop, `ShopLite`, and its `checkout-api`. The labs run a copy of it on your own machine. **Never point a load test at a site you do not own.** It looks like an attack, it can break the site, and it can break the law.

---

## 1. Test types

| Type | Question it answers | Load shape | Typical length |
|---|---|---|---|
| **Smoke (perf)** | Does the script work and is the system alive? | 1 to a few users | Seconds to a minute |
| **Load** | Does it meet the SLO at the expected peak? | Ramp to expected peak, hold | 10 to 60 minutes |
| **Stress** | What happens above the expected peak? Does it recover? | Ramp past peak in steps | 10 to 60 minutes |
| **Spike** | Can it survive a sudden jump (sale starts, push notification)? | Near-zero to very high in seconds, then back | Minutes |
| **Soak / endurance** | Does it degrade over time (leaks, growing queues, full disks)? | Normal load, held | Hours |
| **Scalability** | Does adding servers add capacity in proportion? | Same test at 1, 2, 4 instances | Several runs |
| **Capacity** | How many users or requests per second can this setup serve inside the SLO? | Step up until the SLO breaks | One long run or several |
| **Breakpoint** | Where exactly does it fall over, and how? | Keep raising the rate until it fails, then stop | Until failure |

```
 load        stress          spike            soak                 breakpoint
users|      users|    __    users|  |\        users|               users|        /x  <- abort
     |  ____     |   |  |        |  | \            | ____________       |      /
     | /    \    |  _|  |_       |  |  \           |/            \      |    /
     |/      \   | /      \      |__|   \___       |              \     |  /
     +-------->  +--------->     +---------->      +---------------->   +/--------->
       time         time            time               hours              time
```

**Why it matters on a real team.** Each type catches a different failure. Load tests catch "too slow at normal peak". Stress and breakpoint tests tell you *how* it fails (slow down, return errors, or crash and stay down) and what the limit is. Soak tests catch memory leaks and connection leaks that only show after hours. Spike tests catch autoscaling that reacts too late.

**Common misconceptions.**
- "Load test" is not a synonym for "performance test". It is one type.
- A stress test is not "run load until it crashes and stop there". The interesting part is the **recovery**: when load drops, does the system come back on its own?
- Capacity and breakpoint are related but different. Capacity is "max load *inside the SLO*". Breakpoint is "where it actually breaks". The gap between them is your safety margin.

**What a senior answer adds.** Pick the type from a risk, not from habit. "Black Friday traffic" means spike plus load at forecast peak. "We added a cache with no expiry" means soak. "We're moving to autoscaling" means spike and scalability. Also say what you will *not* run and why: a 12-hour soak on every pull request wastes money.

---

## 2. The metrics that matter

### Throughput
Requests (or transactions, or iterations) completed per second. In k6 this is `http_reqs` per second and `iterations` per second.

### Latency (response time) and percentiles
Latency is how long one request takes. You never report one number for it. You report a **distribution**, usually as percentiles:

- **p50 (median)**: half the requests were faster than this.
- **p95**: 95% were faster; 1 in 20 was slower.
- **p99**: 99% were faster; 1 in 100 was slower.
- **max**: the single worst request. Useful as a clue, too noisy to set a goal on.

### Why averages lie
A real run from Lab 2 of this folder (local server, 20 users, 5% of product reads go down a slow path):

```
{ name:product }: avg=34.53ms med=22.27ms p(90)=30.25ms p(95)=31.41ms p(99)=681.76ms max=722.33ms
```

The average says 35 ms and looks fine. p95 says 31 ms, even *below* the average, because the slow 5% pulls the average up but sits above the 95th percentile. Only p99 shows the truth: **1 in 100 requests takes about 0.7 seconds**. If one page makes 20 such calls, a large share of page loads hit at least one slow call. The average hides the users who are suffering.

Rules of thumb:
- Set goals on p95 and p99, not on the average.
- Never average percentiles across servers or across time windows. The average of two p99s is not the p99 of the combined data. Merge the raw data or the histograms instead.
- A percentile needs enough samples. p99 from 200 requests is decided by the 2 slowest requests. That is noise.

### Error rate
Share of requests that failed: non-2xx/3xx status, timeouts, connection resets, and failed **checks** (a 200 with an error page inside is still a failure). In k6: `http_req_failed` and `checks`.

### Concurrency vs arrival rate
- **Concurrency**: how many requests (or users) are in progress at the same moment.
- **Arrival rate**: how many new requests (or users) start per second.

These are different knobs. "100 virtual users" is a concurrency number. "50 orders per second" is an arrival-rate number. Real traffic arrives at a rate; it does not politely wait for the previous user to finish.

### Little's Law (the basic version)
For a stable system, averaged over a long enough time:

```
  L  =  λ  ×  W
  concurrency = arrival rate (throughput) × average time in system
```

Use it as a sanity check:
- A pool of 5 database connections, each query takes about 0.05 s. Max throughput is about `5 / 0.05 = 100` queries per second. Above that, requests queue.
- In Lab 3 the local `ShopLite` server has exactly that setup. At 50 orders/s the run passed with p95 = 65 ms. At 150 orders/s, 34% of orders failed with `503 db pool exhausted`. The breakpoint test in Lab 4 aborted at about 135 iterations/s with p95 = 541 ms. All three fit the "about 100 per second" estimate.
- In a closed test with think time: `users = rate × (response time + think time)`. 200 users who wait 3 s between 0.2 s requests produce only about `200 / 3.2 ≈ 62` requests per second.

**Why it matters on a real team.** Product asks "can we handle 10,000 users?". That is meaningless until you turn it into a rate: requests per second per endpoint at peak, from production analytics or access logs. Little's Law is how you convert between "users" and "requests per second".

**Common misconceptions.**
- "More virtual users always means more load." Not if responses slow down: in a closed model each user waits, so throughput can *drop* as the system degrades.
- "p99 is an outlier, ignore it." At scale, p99 is thousands of real users per day.
- "Zero errors means it passed." Check latency too, and check that the responses had the right content.

**What a senior answer adds.** Tie metrics to user journeys and money. "Checkout p95 under 400 ms at 120 orders/s with under 0.1% errors" is a goal. "The site should be fast" is not. Mention that percentiles from tools like k6 are computed over the whole test window unless you slice them, so a 30-second bad patch inside a 30-minute test can disappear; look at the time series too.

---

## 3. Open vs closed workload models, and coordinated omission

```
CLOSED model (fixed number of users)          OPEN model (fixed arrival rate)

  VU1: [req]--think--[req]--think--[req]        clock: | | | | | | | | | |  (50 starts/s)
  VU2: [req]--think--[ slooooow req ]--think        each tick starts a new iteration,
  VU3: [req]--think--[req]--think--[req]            no matter how slow the server is
        ^ a slow response delays that VU's next request
```

- **Closed model**: a fixed pool of virtual users (VUs). Each VU sends a request, waits for the answer, thinks, repeats. k6 executors: `constant-vus`, `ramping-vus`, `shared-iterations`, `per-vu-iterations`. JMeter's standard Thread Group works this way.
- **Open model**: new iterations start on a schedule, whatever the server is doing. k6 executors: `constant-arrival-rate`, `ramping-arrival-rate`. Gatling's `constantUsersPerSec` and `rampUsersPerSec` injection steps are open.

**Coordinated omission** (a term from Gil Tene). In a closed model, when the server stalls, the VUs stall with it. They stop sending requests during exactly the period when things are worst, so the tool records *fewer* slow samples than real users would have produced. The load generator has "coordinated" with the server and "omitted" the bad data. The result: latency percentiles that look better than reality.

The open model avoids this. If the server slows down, requests pile up, k6 starts more VUs (up to `maxVUs`), and the slow responses are measured. If k6 runs out of VUs, it reports `dropped_iterations`, which is itself a useful signal.

**Why it matters on a real team.** Public web traffic is open: a thousand people do not wait for each other. If you test an open system with a closed model, a server that degrades badly can look "fine with slightly lower throughput".

**Common misconceptions.**
- "Closed models are wrong." They fit systems with a fixed user population, such as a call-centre app with 300 agents, or a batch worker pool.
- "Open model means no VUs." k6 still uses VUs to run iterations; you just do not set their count directly. You size `preAllocatedVUs` and `maxVUs`.

**What a senior answer adds.** State which model you chose and why, and set a threshold on `dropped_iterations` so the test fails if the tool could not deliver the load you meant to apply.

---

## 4. Think time, ramp-up and pacing

- **Think time** is the pause a real user takes between actions (reading, typing). In k6 it is `sleep()`. Without it, 50 VUs behave like thousands of real users and you test something that never happens. Use random think time (for example 1 to 3 s) so users do not move in lock-step.
- **Ramp-up** is raising load gradually. It lets caches, JIT compilers, connection pools and autoscalers warm up, and it shows *at what load* things start to degrade. A test that jumps straight to peak mixes "cold start" problems with "capacity" problems.
- **Ramp-down** lets in-flight requests finish so the end of the test is not full of artificial errors.
- In open-model tests you usually skip `sleep()` and control the **rate** instead, because the executor already decides when iterations start.

**Common misconception.** "Remove think time to make the test harder." That changes the workload shape, not just its size. If you want more load, raise the rate or the user count.

---

## 5. SLAs, SLOs and pass/fail thresholds

- **SLI (service level indicator)**: a measured number, for example "share of checkout requests faster than 400 ms".
- **SLO (service level objective)**: the internal target for an SLI, for example "99% of checkout requests faster than 400 ms over 28 days".
- **SLA (service level agreement)**: a contract with customers, with penalties. It is usually looser than the SLO so the team has room to react.

A performance test turns the SLO into **thresholds** that make the run pass or fail automatically:

```javascript
thresholds: {
  http_req_failed: ['rate<0.01'],                             // under 1% errors
  'http_req_duration{name:checkout}': ['p(95)<400', 'p(99)<900'],
  checks: ['rate>0.99'],
  dropped_iterations: ['count==0'],
}
```

When any threshold fails, k6 exits with a non-zero code (99 in the k6 version used for this folder), which fails the CI job.

**Why it matters on a real team.** Without thresholds, a performance test is a report someone has to read, and nobody reads it on a Friday. With thresholds it is a gate.

**Common misconceptions.**
- "The SLO is the threshold for every test." Smoke tests in CI on a small environment cannot hit production numbers. Use thresholds that detect *regressions* there (for example "no worse than last week's baseline by more than 20%"), and keep SLO thresholds for full-size tests.
- "SLA and SLO are the same." See above.

**What a senior answer adds.** Thresholds per endpoint or per journey (tags), an error budget view ("we can afford 0.1% failures this month and already used half"), and agreement on the numbers with product and SRE *before* the test, not after.

---

## 6. Tools

### k6 in depth
k6 is an open-source load testing tool from Grafana Labs. You write tests in JavaScript; the engine is written in Go and runs each VU in its own lightweight JS runtime. It is not Node.js, so most npm packages do not work in it. Version used in this folder: **k6 v2.4.0** (Docker image `grafana/k6`). Option names below have been stable for years, but check the docs for your version.

```javascript
import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Trend } from 'k6/metrics';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';   // set with -e BASE_URL=<url> at run time
const productLatency = new Trend('product_latency', true);      // custom metric

export const options = {
  stages: [                                  // ramping-vus executor (closed model)
    { duration: '10s', target: 20 },
    { duration: '20s', target: 20 },
    { duration: '5s', target: 0 },
  ],
  thresholds: {                              // pass/fail
    http_req_failed: ['rate<0.01'],
    'http_req_duration{name:product}': ['p(95)<300', 'p(99)<900'],
    checks: ['rate>0.99'],
  },
};

export default function () {                 // one iteration = one user journey
  group('browse', () => {
    const id = Math.floor(Math.random() * 50) + 1;
    const res = http.get(`${BASE_URL}/api/products/${id}`, { tags: { name: 'product' } });
    check(res, { 'product 200': (r) => r.status === 200 });  // checks do NOT stop the test
    productLatency.add(res.timings.duration);
  });
  sleep(Math.random() * 2 + 1);              // think time
}
```

Key parts:
- **Lifecycle**: `init` code (top of file, runs once per VU), optional `setup()` (once, before load, for example log in and return a token), `default` or named scenario functions (the load), optional `teardown()`, optional `handleSummary()` (custom end-of-test output).
- **Checks** are assertions that record pass/fail but do not stop the iteration. A failing check only fails the run if a threshold on `checks` says so.
- **Thresholds** are the pass/fail rules. Add `abortOnFail: true` to stop a test early once it is clearly broken.
- **Scenarios** let one script run several workloads at once, each with its own executor, function (`exec`), start time and tags, so you can set thresholds per scenario (`http_req_duration{scenario:buyers}`).
- **Tags** (`name`, `scenario`, `group`, your own) slice the results. Always tag URLs with IDs in them (`/products/17`) with a `name`, or every ID becomes its own metric series.
- **Built-in metrics** you will use most: `http_req_duration`, `http_req_failed`, `http_reqs`, `iterations`, `iteration_duration`, `vus`, `checks`, `dropped_iterations`, `data_received`.
- **Output**: end-of-test summary, `--summary-export` to JSON, `handleSummary()` for custom files, and `--out` to stream metrics to a time-series store (for example Prometheus remote write or InfluxDB) for graphs.

### JMeter and Gatling compared

| | k6 | JMeter | Gatling |
|---|---|---|---|
| Test language | JavaScript | XML test plan built in a GUI (`.jmx`); Groovy for scripting | Scala, Java or Kotlin DSL; recent versions also offer a JavaScript/TypeScript SDK |
| Runtime | Go binary | Java (JVM) | JVM |
| Default model | Closed (VUs) and open (arrival-rate executors) | Closed (Thread Groups); open needs timers or plugins | Open (users per second) and closed injection both built in |
| Protocols | HTTP/1.1, HTTP/2, WebSockets, gRPC; browser module for real browser tests | Very wide: HTTP, JDBC, JMS, FTP, LDAP and more | HTTP, WebSockets, JMS, MQTT and more |
| Code review / Git | Plain JS, easy to diff | XML is hard to diff and review | Code, easy to diff |
| Reports | Text summary, JSON, streamed metrics | HTML dashboard from `-e -o` | Detailed HTML report built in |
| Best fit | Dev-friendly API load tests in CI | Teams with existing JMX suites, non-HTTP protocols | JVM teams, very high load from one machine, open models |

Run JMeter in non-GUI mode for real tests: `jmeter -n -t plan.jmx -l results.jtl -e -o report/`. The GUI is for building and debugging plans only; it eats memory and skews results.

### Front-end performance: Lighthouse and Web Vitals
Backend load tests do not tell you how fast the page *feels*. That depends on JavaScript size, rendering, images and layout.

- **Core Web Vitals** (Google's user-centred metrics), "good" thresholds at the 75th percentile of page loads:
  - **LCP (Largest Contentful Paint)**: when the main content appears. Good is 2.5 s or less.
  - **INP (Interaction to Next Paint)**: how fast the page responds to clicks and key presses. Good is 200 ms or less. INP replaced FID as a Core Web Vital in March 2024.
  - **CLS (Cumulative Layout Shift)**: how much the layout jumps around. Good is 0.1 or less.
- **Lab vs field data.** Lighthouse is a *lab* tool: one simulated load on one machine. Field data (real user monitoring, RUM) comes from actual users. Lighthouse cannot measure INP because nobody clicks during a lab load; it reports **TBT (Total Blocking Time)** as a lab stand-in.
- **Lighthouse CI** (`@lhci/cli`) runs Lighthouse several times and asserts on scores and metrics, so a heavy new script can fail a pull request (Lab 8).
- Playwright can read browser performance timings (`performance.getEntriesByType('navigation')`) inside a functional test, but it is not a load tool. One browser is one user.

**Common misconceptions.**
- "A Lighthouse score of 100 means users are happy." It is one simulated device on one network. Field data decides.
- "Load-test the front end with 1,000 browsers." Browsers are heavy. Load-test the APIs and static assets at the protocol level, and measure page experience with a few real browsers alongside.

---

## 7. Test environment realism

A performance result only transfers to production if the test environment is close enough in the ways that matter:

- **Size and shape**: same instance types, same number of replicas, same database tier, same connection pool settings. A test on 1 small pod says little about 10 large ones, and results rarely scale linearly.
- **Data volume**: a query that takes 2 ms on 1,000 rows can take 2 s on 10 million. Seed realistic volume and distribution (many customers with few orders, a few with thousands).
- **Data variety**: use many different IDs and search terms. Hitting `/products/1` a million times tests the cache, not the system (Lab 6).
- **Dependencies**: third-party APIs (payment, email) are usually mocked. Give the mock realistic latency, or the system looks faster than it is.
- **Network**: the load generator should be close to the system but *not on the same machine*, or they fight for CPU.
- **Configuration**: same feature flags, logging level, TLS, caching and autoscaling rules as production.
- **Noise**: shared test environments have other people's jobs running. Note what else was running, or book the environment.

**What a senior answer adds.** List the known differences in the test report ("staging DB is one tier smaller; payment is mocked at 150 ms") and say how they change the conclusion. A result with stated limits is useful; a result that pretends to be production is dangerous.

---

## 8. Analysing results and finding bottlenecks

The load tool tells you *that* something is slow. The server-side metrics tell you *why*. You do this together with developers and SRE; a QA engineer is not expected to tune the JVM, but is expected to bring evidence and ask the right questions.

```
  k6 says: p95 jumped at 120 req/s, errors started at 140 req/s
        |
        v
  Line up the time series (same clock!) for that moment:
    app:   CPU %, memory, GC pauses, event-loop lag, thread pool busy
    DB:    CPU, slow queries, locks, connection pool in-use / waiting
    infra: pod restarts, autoscaler events, network, disk I/O
    deps:  latency of downstream services
        |
        v
  Which resource hit 100% (or its limit) first?  -> that is the bottleneck
```

A useful habit is the **USE method** (Brendan Gregg): for each resource check **U**tilisation (how busy), **S**aturation (how much work is queued), **E**rrors.

Common bottlenecks and their fingerprints:

| Bottleneck | What you see |
|---|---|
| **CPU saturated** | App CPU near 100%, latency rises steadily with load, throughput plateaus |
| **DB slow queries** | DB CPU or I/O high, a few query patterns dominate slow-query logs, often a missing index |
| **Connection pool exhausted** | App CPU *low*, latency jumps in steps, errors like "timeout acquiring connection" or 503, pool "waiting" count above zero |
| **Thread pool / worker limit** | Same shape as pool exhaustion; requests queue inside the app |
| **Garbage collection (GC)** | Periodic latency spikes hitting p99 hard; GC pause metrics line up with the spikes; memory sawtooth |
| **Memory leak** | Memory climbs during a soak test and never comes back down; eventually restarts (out-of-memory kills) |
| **Lock contention** | Throughput stops rising while CPU is moderate; many requests waiting on the same row or mutex |
| **Downstream dependency** | Your service is idle but waiting; the called service's latency rises first |
| **Load generator** | Generator CPU near 100%, `dropped_iterations`, latency rising on *every* endpoint at once, including trivial ones |

Steps that work:
1. Confirm the test itself is valid (generator healthy, checks passing, right environment).
2. Find the **first** moment things got worse and the load level at that moment.
3. Line up server metrics for that moment. Use one time zone (UTC) everywhere.
4. Form one hypothesis, change one thing, re-run the same test, compare.
5. Write it up: load level, symptom, evidence, cause, fix, before/after numbers.

**Common misconceptions.**
- "Add more servers." If the bottleneck is a shared database or a pool of 5 connections, more app servers make it worse.
- "Low CPU means there's spare capacity." Low CPU with high latency usually means waiting: on a pool, a lock, a disk or another service.

---

## 9. Performance testing in CI

Full load tests are slow, need a production-like environment and cost money. CI needs fast, stable feedback. So split:

| Where | What | Thresholds |
|---|---|---|
| Every pull request | k6 **smoke** (1 to a few VUs, under a minute) against an ephemeral environment; Lighthouse CI on key pages | Script works, no errors, generous latency limits, Lighthouse budgets |
| Nightly or before release | Load test at expected peak on a stable, production-sized environment | SLO thresholds, plus "no worse than baseline by X%" |
| Before big events / quarterly | Stress, spike, soak, capacity | Reviewed by people, not just a gate |

Rules for perf in CI:
- **Fail on thresholds, not on eyeballing.** k6 returns a non-zero exit code when thresholds fail.
- **Keep the raw results as artifacts** (`--summary-export`, `handleSummary`), so you can compare runs over time.
- **Run on dedicated or consistent runners.** Shared CI runners are noisy; small latency differences between runs mean little there.
- **Compare against a baseline**, not just a fixed number, to catch slow creep.
- **Do not load test production from CI by accident.** Pin `BASE_URL` per environment and refuse to run against unknown hosts.

**What a senior answer adds.** Performance is a trend, not a single pass/fail. Store results somewhere you can graph (a dashboard fed by `--out`), review the trend in release meetings, and treat a slow creep (5% slower every sprint) as a bug before it becomes an incident.

---

## Related

- [Troubleshooting](troubleshooting.md) · [Interview Q&A](interview-qa.md) · [Labs](labs.md) · [Cheatsheet](cheatsheet.md) · [Links](links.md)
- Running these tests in pipelines: [CI/CD for QA](../10-ci-cd-for-qa/concepts.md)
