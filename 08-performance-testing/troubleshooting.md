# Performance Testing: Troubleshooting

> Twelve problems you hit when running and reading load tests, with the checks and fixes that work. Mostly `[2-4]`; the "test passes but prod is slow" and analysis items reach `[4-5]`.

Commands assume the local `ShopLite` server from [Lab 0](labs.md#lab-0-setup-the-local-shoplite-server) on `http://localhost:3000` and k6 installed natively (`brew install k6`) or via the `grafana/k6` Docker image. Never run these against a host you do not own.

---

## 1. Results are not reproducible: same test, very different numbers

**Symptom**
Monday's run: p95 = 180 ms. Tuesday's run, same script, same build: p95 = 420 ms. Nobody changed anything (they say).

**First checks**
- `git log --oneline -5 -- perf/` : shows whether the script or its data changed between runs.
- `k6 run --summary-trend-stats "med,p(95),p(99),count" load.js` : the `count` tells you how many samples each percentile is based on; a p99 from a few hundred samples is noise.
- Compare the start and end times of both runs with the deploy log and the environment's other jobs (CI schedules, batch jobs, backups): shows whether something else was running.
- On the system under test during the run: `kubectl top pods -n <namespace>` (or `docker stats --no-stream` locally) : shows if the app was starved by a neighbour.
- Check the load generator: `top -l 1 | head -15` (macOS) or `top -bn1 | head -15` (Linux) on the machine running k6 : shows if the generator itself was busy.

**Likely causes**
1. Shared, noisy test environment (other teams' tests, nightly batch jobs, backups).
2. Too few samples, or tests too short to get past warm-up (JIT, caches, connection pools).
3. Different data state: a database that grew, or a cache that was warm one day and cold the next.
4. Different build, config or feature flag than you thought.
5. The load generator was overloaded in one run (see problem 2).

**Fix**
Quick: re-run both versions back to back on the same environment, at a quiet time, and compare. Real fix: book or isolate the environment for perf runs, reset data to a known snapshot before each run, add a warm-up stage that you exclude from thresholds (use a separate scenario with its own tag), and run long enough to get thousands of samples per endpoint.

**Prevent**
Record environment facts with every result: build SHA, data snapshot ID, replica counts, flags, start/end time in UTC. Run each test 3 times and look at the spread before calling a change a regression.

---

## 2. The load generator is the bottleneck

**Symptom**
Latency rises on *every* endpoint at the same time, including `/health`. k6 prints `dropped_iterations` above zero, or a warning that the test could not reach the target rate. The app's CPU is fine.

**First checks**
- Look for `dropped_iterations` in the k6 summary : any value above 0 in an arrival-rate test means k6 did not start iterations on time.
- `top` on the generator machine during the run : k6 near 100% CPU, or memory near the limit, means the generator is saturated.
- `docker stats --no-stream` if k6 runs in Docker : shows the container's CPU and memory, and whether a limit is set.
- `ulimit -n` on the generator : a low open-file limit caps how many connections k6 can hold.
- Run `curl -s -o /dev/null -w '%{time_total}\n' http://localhost:3000/health` from a *different* machine during the test : if that is fast while k6 reports slow, the slowness is on the generator side.

**Likely causes**
1. Generator machine too small for the VU count or rate, or running on the same host as the app.
2. Heavy script work per iteration: big JSON parsing, large payloads kept in memory, `console.log` on every request.
3. `maxVUs` too low for an arrival-rate test when responses slow down (k6 needs more VUs to keep the rate).
4. OS limits: open files, ephemeral ports.

**Fix**
Quick: lower the load or move the generator to a bigger machine that is not running the app. Real fix: remove per-request logging, parse only the fields you need, raise `maxVUs`, raise `ulimit -n`, and split very large tests across several generator machines (or a managed cloud runner) with results streamed to one store.

**Prevent**
Monitor the generator like any other server during perf runs. Add a threshold `dropped_iterations: ['count==0']` so a test that could not apply its load fails instead of reporting good-looking numbers.

---

## 3. High p99 while the average looks fine

**Symptom**
Report says "average 35 ms, all good". Users complain that some product pages hang for close to a second. The summary shows `avg=34.53ms ... p(95)=31.41ms p(99)=681.76ms` (a real line from Lab 2).

**First checks**
- `k6 run --summary-trend-stats "avg,med,p(90),p(95),p(99),max" load.js` : shows the whole distribution, not just the average.
- Tag requests by endpoint (`tags: { name: 'product' }`) and read `http_req_duration{name:product}` : shows which endpoint owns the tail.
- Stream results with `k6 run --out json=results.json load.js`, then count slow samples: `grep '"metric":"http_req_duration"' results.json | grep -c '"value":[5-9][0-9][0-9]\.'` : rough count of samples between 500 and 999 ms; shows whether the tail is a constant trickle or a burst at one moment.
- On the server, check GC pause logs or event-loop lag metrics for the same time window : shows whether pauses line up with the slow requests.

**Likely causes**
1. A slow code path for some inputs (cache miss, unindexed query for some IDs, large records).
2. Garbage collection pauses or a blocked event loop.
3. Queueing at a pool or a lock that only bites when several requests collide.
4. One slow replica behind the load balancer.
5. Retries or timeouts on a downstream call.

**Fix**
Quick: report p95/p99 alongside the average so the problem is visible. Real fix: find which requests are slow (by endpoint, by input, by replica), then fix the cause with the dev team: add an index, warm or extend the cache, tune GC, or move blocking work off the request path.

**Prevent**
Set thresholds on p95 and p99 per endpoint, never on the average. Keep the percentile list in `summaryTrendStats` so every report shows the tail.

---

## 4. Errors only appear at scale

**Symptom**
Functional tests pass. A load test at 50 orders/s passes. At 150 orders/s, a third of orders fail with `503 {"error":"db pool exhausted"}` (real output from Lab 3), or with timeouts, `connection reset` or `too many open files`.

**First checks**
- Read the error breakdown: `k6 run open-model.js` and look at the checks line (`↳ 65% — ✓ 1924 / ✗ 992`) : shows how many failed.
- Log a sample of failures in the script: `if (res.status !== 201) console.warn(res.status, res.body.slice(0, 100));` : shows the actual error text (remove it after; logging every request slows k6).
- App logs during the run, filtered for errors: `docker logs <app-container> 2>&1 | grep -iE "timeout|pool|refused|too many" | head` : shows the server-side reason.
- DB or pool metrics: connections in use, waiting, max : a "waiting" count above zero at the failure point means pool exhaustion.

**Likely causes**
1. Connection pool too small, or connections held too long (slow queries, missing `release`).
2. Thread or worker limits reached; requests queue until they time out.
3. Rate limits or quotas on a dependency.
4. Race conditions and deadlocks that only happen with concurrent writes to the same rows.
5. File descriptor or ephemeral-port limits on the app host.

**Fix**
Quick: run at the highest rate that passes and report that as current capacity. Real fix: work out the real limit with Little's Law (pool size divided by query time), then fix the slow query, size the pool to match the database's limit, add back-pressure (fail fast with 503 and `Retry-After` instead of piling up), and fix races with proper locking or idempotency keys.

**Prevent**
Run a stepped stress test before every major release. Alert on pool saturation in production. Add a concurrency test (many writes to the same record) to the regression suite.

---

## 5. Caching skews the results

**Symptom**
Search looks amazingly fast in the load test: `avg=928µs`, about 9,800 requests/s. In production it is about 200 ms per search. In Lab 6 the same endpoint gave `avg=200.18ms` and about 50 requests/s once every request used a different query.

**First checks**
- Look at the test data: `grep -n "q=" search.js` : a fixed query string means every request after the first is a cache hit.
- Check cache headers or flags in the response: `curl -s -D - 'http://localhost:3000/api/search?q=Item%201' | head -20` : `Age`, `X-Cache: HIT`, or a `cached: true` field reveal caching.
- Compare first-request vs repeat timings with `curl -w '%{time_total}\n'` twice : a big drop on the second call means a cache.
- Check the CDN or cache hit ratio dashboard for the test window : a hit ratio far above production's is a red flag.

**Likely causes**
1. Same IDs or query strings in every iteration.
2. Warm cache from previous runs; cold cache in production after a deploy.
3. CDN or reverse proxy in front of the test environment caching responses.
4. Database buffer cache warm from an earlier run.

**Fix**
Quick: feed realistic, varied test data (k6 `SharedArray` from a CSV of many real-looking IDs and terms). Real fix: decide what you want to measure and test it on purpose: a cold-cache run right after a cache flush, and a warm-cache run with production-like hit ratios.

**Prevent**
Make "data variety" a review item for every perf script. Record the cache hit ratio alongside latency in reports.

---

## 6. Test passes, but production is slow

**Symptom**
The pre-release load test passed every threshold. After release, users and dashboards show checkout p95 at three times the tested value.

**First checks**
- Compare the test workload with production traffic: requests per second *per endpoint* at peak from access logs or APM : shows whether the test mix matched reality.
- Compare environment facts: replica counts, instance sizes, DB tier, pool sizes, feature flags (`kubectl get deploy -n <namespace> -o wide` in both) : shows config drift.
- Compare data volume: row counts of the big tables in test vs production (ask the DBA or SRE for a count) : shows the "small database" trap.
- Check what production calls that the test mocked (payment, search, email) and their real latency in APM : shows hidden dependency cost.
- Check the release diff for anything enabled only in production (flags, analytics scripts, logging levels).

**Likely causes**
1. Unrealistic workload mix (only browsing, no checkout; one user type).
2. Smaller data volume in test; queries that scale badly with table size.
3. Mocked dependencies with zero or tiny latency.
4. Different config (pool size, autoscaling, cache size, debug logging).
5. Closed-model test hid queueing (coordinated omission).
6. Real users on slow devices and networks (front-end cost not covered by API tests).

**Fix**
Quick: reproduce with production's real mix and rate, against production-like data, and give mocks realistic delays. Real fix: build the workload model from production analytics, refresh test data volume regularly, use an open model for public traffic, and add front-end checks (Lighthouse CI, RUM).

**Prevent**
Write the known differences between test and prod into every perf report. Compare test results with production metrics after each release, and adjust the model when they disagree.

---

## 7. The target arrival rate is never reached

**Symptom**
`constant-arrival-rate` set to 150/s, but the summary shows `iterations: 142/s` and `dropped_iterations: 85` (real Lab 3 numbers), and k6 warns about insufficient VUs.

**First checks**
- Read `vus_max` in the summary (`vus_max: 98 min=38 max=98`) : shows how many VUs k6 actually used versus `maxVUs`.
- Work out VUs needed with Little's Law: `rate × average iteration duration` : at 150/s with 0.5 s iterations you need about 75 VUs busy at once, more with spikes.
- Check generator health as in problem 2.

**Likely causes**
1. The system slowed down, so each iteration takes longer and needs more concurrent VUs than allocated.
2. `preAllocatedVUs` too low; k6 allocates extra VUs during the test, which takes time.
3. The generator is out of CPU.

**Fix**
Quick: raise `preAllocatedVUs` close to your estimate and `maxVUs` well above it. Real fix: treat dropped iterations as a finding: if the app slowed, that is the result; if the generator struggled, fix the generator.

**Prevent**
Always add `dropped_iterations: ['count==0']` (or a small budget) to arrival-rate tests.

---

## 8. k6 in Docker cannot reach the app on localhost

**Symptom**
`WARN Request Failed error="Get \"http://localhost:3000/api/products\": dial tcp 127.0.0.1:3000: connect: connection refused"`, but `curl localhost:3000` works on your machine. Or: `The moduleSpecifier "smoke.js" couldn't be found on local disk`.

**First checks**
- `curl -s localhost:3000/health` on the host : proves the app is up.
- `docker run --rm --add-host=host.docker.internal:host-gateway alpine:3 wget -qO- http://host.docker.internal:3000/health` : proves the container can reach the host.
- `docker context ls` : shows which Docker engine you use (Docker Desktop, Colima and others mount different host folders).

**Likely causes**
1. Inside a container, `localhost` is the container itself, not your machine.
2. The script folder is not mounted into the container, or it is outside the folders your Docker engine shares (Colima shares your home folder by default; `/tmp` paths may not be visible).
3. The app listens on `127.0.0.1` only and the container reaches it through another interface.

**Fix**
Pass the host address and feed the script on stdin, which needs no mount:
`docker run --rm -i --add-host=host.docker.internal:host-gateway -e BASE_URL=http://host.docker.internal:3000 grafana/k6 run - < smoke.js`
(stdin works for single-file scripts; for scripts that import local files, mount the folder with `-v "$PWD":/scripts -w /scripts` from inside your home folder.)

**Prevent**
Read the base URL from `__ENV.BASE_URL` in every script. Document the Docker command in the repo's README.

---

## 9. Latency creeps up during a soak test

**Symptom**
A 4-hour soak at normal load: p95 starts at 120 ms and is 600 ms by hour three. Error rate rises near the end. Pods restart.

**First checks**
- Plot p95 over time (stream with `k6 run --out json=soak.json soak.js` or to your metrics store) : a steady upward slope means something grows with time, not with load.
- App memory over the same window (`kubectl top pods` repeatedly, or the dashboard) : memory that only goes up means a leak.
- `kubectl get pods -n <namespace>` : the `RESTARTS` column, and `kubectl describe pod <pod> | grep -i -A2 "last state"` for `OOMKilled`.
- DB connection count and table/queue sizes over time : growing numbers mean leaked connections or unbounded queues.

**Likely causes**
1. Memory leak (unbounded in-memory cache, listeners never removed).
2. Connection leak (connections not returned to the pool).
3. Growing data: log tables, queues, temp files, disk filling up.
4. Scheduled jobs (backups, reports) that start during the soak.

**Fix**
Quick: note the time to degradation; it tells ops how often the service survives without restarts. Real fix: take heap snapshots at the start and end with the developers, find what grows, bound caches (size limit and TTL), fix leaks, and add data retention.

**Prevent**
Run a soak before major releases and after changes to caching or connection handling. Alert in production on memory growth rate, not just absolute memory.

---

## 10. Perf thresholds flap in CI

**Symptom**
The k6 smoke stage in the pipeline fails one run in five with `✗ 'p(95)<300' p(95)=477.92ms`, then passes on re-run. People start ignoring it.

**First checks**
- Look at the sample count for that metric (`count` in `summaryTrendStats`) : a few hundred samples make p95 jumpy when a small share of requests is slow.
- Check runner type in the job log (shared hosted runner vs dedicated) : shared runners vary in speed.
- Compare the failing value with the distribution: if 5% of requests are slow by design, p95 sits right on the edge (this happened in Lab 5 with a p95 threshold and was fixed by asserting on p90 for that scenario).

**Likely causes**
1. Threshold set on a percentile that sits on the edge of the slow tail.
2. Too few samples for that percentile.
3. Noisy shared runners or a shared test environment.
4. Cold start: first requests after deploy hit empty caches.

**Fix**
Quick: run longer to get more samples, and add a warm-up scenario excluded from thresholds. Real fix: in CI, use thresholds that catch big regressions (relative to a baseline) and keep strict SLO thresholds for the full-size nightly test on a stable environment.

**Prevent**
Track the threshold's pass rate. A gate that fails randomly trains people to ignore gates; fix or loosen it within a week, never leave it flapping.

---

## 11. Throughput plateaus while CPU stays low

**Symptom**
You double the arrival rate; throughput stays at about 100/s, latency climbs, app CPU sits at 20%.

**First checks**
- Do the Little's Law sum for each limited resource: `pool size / average hold time` : if it equals the plateau, you found it (Lab 3: 5 connections / 0.05 s = 100/s).
- App metrics for pool in-use and waiting counts, thread pool queue length : shows queueing inside the app.
- DB lock waits (ask the DBA, or check the DB's lock views) : shows contention.
- Downstream service latency in tracing or APM : shows if you are waiting on someone else.

**Likely causes**
1. Connection pool or thread pool limit.
2. Lock contention on hot rows or a global mutex.
3. A rate-limited downstream service.
4. Single-threaded component (one consumer, one worker).

**Fix**
Quick: report the plateau as current capacity and name the limit. Real fix: raise the limit only if the resource behind it can take it (the DB's own max connections), shorten hold time (faster queries, no remote calls while holding a connection), or remove the contention.

**Prevent**
Expose pool and queue metrics on every service. Include them in the standard perf dashboard.

---

## 12. Front-end performance regresses but API tests stay green

**Symptom**
API p95 is unchanged, but Lighthouse CI fails: `categories.performance ... expected: >=0.9 found: 0.65` and `largest-contentful-paint ... found: 3162.94215` (real output from Lab 8 after adding a blocking script).

**First checks**
- Open the saved Lighthouse HTML report (Lighthouse CI writes it to the `outputDir` in `lighthouserc.json`) : the "Opportunities" and "Diagnostics" sections name the scripts and images costing time.
- `git diff --stat main -- src/ public/` : shows newly added scripts, fonts or images.
- Compare bundle sizes between builds (your bundler's stats output) : shows a dependency that grew the bundle.

**Likely causes**
1. A new render-blocking script or third-party tag.
2. Large unoptimised images, or the main image loaded lazily.
3. Bundle growth from a new dependency.
4. Layout shifts from images or ads without reserved space (CLS).

**Fix**
Quick: revert or defer the offending script (`defer`, `async`, or load after interaction). Real fix: set performance budgets (bundle size, LCP, CLS) in Lighthouse CI, compress and size images, and review third-party tags.

**Prevent**
Run Lighthouse CI on key pages in every pull request, with assertions, and watch field data (RUM / Core Web Vitals reports) after release.
