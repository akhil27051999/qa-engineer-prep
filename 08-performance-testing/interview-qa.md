# Performance Testing: Interview Q&A

> 36 questions on test types, metrics, workload models, k6, tools, analysis and performance in CI, from `[0-2]` basics to `[4-5]` strategy. Spread evenly across the three levels.

Answer out loud before you open each block. Numbers quoted from "the lab" come from real runs in [labs.md](labs.md) on a local server.

---

## Test types

### Q1 `[0-2]` What is the difference between load, stress and soak testing?
<details><summary>Answer</summary>

A load test runs the system at its expected peak traffic to check it meets its targets, for example "checkout p95 under 400 ms at 120 orders per second". A stress test goes beyond that peak to find how the system fails and whether it recovers when load drops. A soak test, also called an endurance test, runs normal load for hours to catch problems that build up over time, like memory leaks, connection leaks or disks filling. Same tool, different question, different load shape and length.

**Follow-up they'll ask:** Which one would catch a memory leak? A soak test, because a leak needs time to show; a 10-minute load test usually ends before memory runs out.
</details>

### Q2 `[0-2]` What is a spike test and when would you run one?
<details><summary>Answer</summary>

A spike test jumps from low load to very high load in seconds, holds briefly, then drops. It mimics a flash sale starting, a TV advert, or a push notification sent to every user at once. It checks whether autoscaling reacts in time, whether queues and pools absorb the burst, and whether the system recovers afterwards. I'd run one before any planned marketing event or when the team switches to autoscaling.

**Follow-up they'll ask:** What do you look at after the spike? Recovery: error rate and latency should return to normal on their own within an agreed time, without restarts.
</details>

### Q3 `[0-2]` What is a performance smoke test?
<details><summary>Answer</summary>

A very small run, one or a few virtual users for a short time, that proves the script works and the system responds correctly. It catches broken scripts, wrong URLs, expired test credentials and dead environments before you spend an hour on a real load test. It is also the right size for every pull request in CI. In the lab, a 1-user, 10-iteration smoke test with zero-error and p95 thresholds took about 10 seconds.

**Follow-up they'll ask:** Should the smoke test use production SLO numbers? Usually not; its thresholds are "no errors and nothing absurdly slow". The SLO belongs to the full-size test.
</details>

### Q4 `[2-4]` What is the difference between capacity testing and breakpoint testing?
<details><summary>Answer</summary>

Capacity testing finds the highest load the system can handle *while still meeting the SLO*. Breakpoint testing keeps raising load until the system actually fails, then stops. The difference between the two numbers is the safety margin. In k6 I'd run a breakpoint test with a `ramping-arrival-rate` executor and thresholds with `abortOnFail: true`, so the run stops once it is clearly broken instead of hammering a dead system. In the lab, the breakpoint test aborted at about 135 requests per second when p95 crossed 500 ms.

**Follow-up they'll ask:** Why use `delayAbortEval`? So the first noisy seconds, with few samples, cannot abort the test by accident.
</details>

### Q5 `[4-5]` What does scalability testing tell you that a load test doesn't?
<details><summary>Answer</summary>

A load test tells you whether one setup handles one load. Scalability testing runs the same test at different sizes, say 1, 2 and 4 app instances, and checks whether capacity grows in proportion. If doubling instances only adds 20% capacity, something shared is the limit, usually the database, a cache, a lock or a downstream service. That finding changes the plan from "buy more servers" to "fix the shared bottleneck".

**Follow-up they'll ask:** What would you expect if the database is the limit? Capacity stays flat or even drops as you add app instances, because more instances open more DB connections and compete harder.
</details>

### Q6 `[4-5]` A product manager asks you to "load test the new release". How do you scope it?
<details><summary>Answer</summary>

I'd turn the vague ask into concrete questions. Which journeys matter most (search, checkout, login)? What traffic do we expect: requests per second per endpoint at peak, taken from production analytics, plus growth and any events? What are the targets: p95, p99 and error rate per journey, agreed with product and SRE? Then I pick test types from the risks: load at forecast peak, a stress run to know the margin, a spike if a launch is planned, a soak if caching or connection code changed. I also state what's out of scope, the environment limits, and who joins the analysis.

**Follow-up they'll ask:** What if nobody can give you traffic numbers? Use access logs or APM from the current system, take the busiest hour of the last few months, and agree a multiplier with the team. Write down the assumption.
</details>

---

## Metrics and maths

### Q7 `[0-2]` What do p50, p95 and p99 mean?
<details><summary>Answer</summary>

They are percentiles of response time. p50, the median, means half the requests were faster than that value. p95 means 95% were faster and 1 in 20 was slower. p99 means 1 in 100 was slower. Together they describe the shape of the experience, from typical to unlucky users.

**Follow-up they'll ask:** Why not just report the maximum? The max is a single request and changes wildly between runs; it's a clue to investigate, not a stable goal.
</details>

### Q8 `[0-2]` Why is the average response time misleading?
<details><summary>Answer</summary>

Because response times are not evenly spread; most are fast and a few are very slow, and the average blends them into a number that describes nobody. In my lab run, the product endpoint had avg 34.5 ms, p95 31.4 ms and p99 682 ms. The average looked fine, but 1 request in 100 took about 0.7 seconds. If a page makes many calls, lots of page loads include at least one slow one. So I set goals on p95 and p99.

**Follow-up they'll ask:** How can p95 be below the average? When a small group of very slow requests sits above the 95th percentile, they raise the average but don't move p95.
</details>

### Q9 `[0-2]` What is throughput?
<details><summary>Answer</summary>

The amount of work done per unit of time: requests per second, transactions per second or orders per minute. In k6 it shows as `http_reqs` with a per-second rate, and `iterations` per second for whole user journeys. Throughput and latency together describe performance; high throughput with terrible latency is not a pass.

**Follow-up they'll ask:** What does it mean when throughput stops rising as you add load? You hit a limit somewhere; latency will rise and errors will follow. Find the saturated resource.
</details>

### Q10 `[0-2]` What counts as an error in a load test?
<details><summary>Answer</summary>

Non-success status codes, timeouts, connection errors, and responses that are "successful" but wrong, like a 200 with an error page or an empty list. That's why I add checks on status and on content, such as "body has 50 products". In k6, `http_req_failed` tracks HTTP failures and `checks` tracks my content assertions; I set thresholds on both.

**Follow-up they'll ask:** Does a failed check stop the k6 test? No, checks only record a result. A threshold on `checks` is what fails the run.
</details>

### Q11 `[2-4]` Explain Little's Law and use it on an example.
<details><summary>Answer</summary>

For a stable system, average concurrency equals arrival rate times average time in the system: L = λ × W. Example: the app has a pool of 5 database connections and each query holds one for about 50 ms. Maximum throughput through that pool is about 5 / 0.05 = 100 queries per second. Above that, requests queue and wait. In the lab, 50 orders per second passed easily, 150 per second produced 34% errors from pool exhaustion, and the breakpoint test failed around 135 per second, which all fit the estimate.

**Follow-up they'll ask:** How does it help size a test? To get 60 requests per second from users who spend 0.2 s waiting and 3 s thinking, you need about 60 × 3.2 ≈ 192 virtual users.
</details>

### Q12 `[2-4]` What is the difference between concurrency and arrival rate?
<details><summary>Answer</summary>

Concurrency is how many users or requests are in progress at the same moment. Arrival rate is how many new ones start per second. "200 virtual users" is a concurrency setting; "50 orders per second" is an arrival rate. Real public traffic is set by arrival rate. If the server slows, real users keep arriving and concurrency grows, which a fixed-VU test doesn't model.

**Follow-up they'll ask:** Which one do business people usually give you? Neither directly; they say "10,000 users". You turn that into a rate per endpoint using session length and actions per session.
</details>

### Q13 `[4-5]` Why can't you average p99 values from several servers?
<details><summary>Answer</summary>

Percentiles don't combine like that. If server A's p99 is 100 ms and server B's is 900 ms, the combined p99 depends on how many requests each served and on the full shape of both distributions; the average of 500 ms may be nowhere near it. You need the raw samples or mergeable histograms to compute a combined percentile. The same applies to averaging per-minute p99s into an hourly p99.

**Follow-up they'll ask:** How do monitoring tools handle it? They store histograms (buckets of counts) and compute percentiles from merged buckets, accepting some approximation.
</details>

### Q14 `[4-5]` How would you turn an SLO into load test thresholds?
<details><summary>Answer</summary>

Say the SLO is "99% of checkout requests under 400 ms and fewer than 0.1% errors over 28 days". For a full-size test at forecast peak, I'd set `http_req_duration{name:checkout}` to `p(99)<400` and `http_req_failed{name:checkout}` to `rate<0.001`, plus a threshold on `dropped_iterations` so the test fails if the load wasn't applied. In CI on a small environment, I'd not use the SLO directly; I'd compare against a stored baseline and fail on a meaningful regression. I'd also make sure enough samples exist for p99 to mean something.

**Follow-up they'll ask:** Who decides the numbers? Product and SRE own the SLO; QA turns it into executable thresholds and pushes back when they can't be tested meaningfully.
</details>

---

## Workload models

### Q15 `[2-4]` What is the difference between an open and a closed workload model?
<details><summary>Answer</summary>

In a closed model, there's a fixed number of virtual users; each one sends a request, waits for the response, thinks, and repeats. In an open model, new iterations start at a set rate regardless of how the server is doing. In k6, `constant-vus` and `ramping-vus` are closed; `constant-arrival-rate` and `ramping-arrival-rate` are open. Public websites behave like open systems; a call centre with 300 agents behaves like a closed one.

**Follow-up they'll ask:** Which did you use for an e-commerce checkout test? Open, because shoppers don't wait for each other.
</details>

### Q16 `[4-5]` What is coordinated omission?
<details><summary>Answer</summary>

It's a measurement bias in closed-model tests. When the server stalls, each virtual user is stuck waiting, so it stops sending requests during exactly the period when the system is worst. The tool records fewer slow samples than real users would have produced, so percentiles look better than reality. The fix is an open model, where requests keep arriving on schedule and the slow ones get measured. In k6, if it can't keep the rate, it reports `dropped_iterations`, which I treat as a failure.

**Follow-up they'll ask:** Who named it? Gil Tene, in talks about measuring latency correctly.
</details>

### Q17 `[0-2]` What is think time and why add it?
<details><summary>Answer</summary>

Think time is the pause a real user takes between actions: reading a page, typing an address. In k6 it's `sleep()`. Without it, each virtual user fires requests back to back and behaves like many real users, so the test models a workload that never happens. I randomise it, for example 1 to 3 seconds, so users don't move in lock-step.

**Follow-up they'll ask:** Do you add think time in arrival-rate tests? Usually not; the executor already controls when iterations start.
</details>

### Q18 `[0-2]` Why ramp up load instead of starting at full load?
<details><summary>Answer</summary>

Ramping lets caches, connection pools and autoscalers warm up the way they would in real life, and it shows the load level where things start to degrade. Jumping straight to peak mixes cold-start problems with capacity problems and makes the result hard to read. A ramp-down at the end lets in-flight requests finish so you don't count artificial errors. The exception is a spike test, where the sudden jump is the point.

**Follow-up they'll ask:** Do you include the ramp-up in thresholds? Often I exclude warm-up by running it as a separate scenario or by tagging and thresholding only the steady phase.
</details>

---

## k6 and tools

### Q19 `[0-2]` What are checks and thresholds in k6?
<details><summary>Answer</summary>

Checks are assertions inside the script, like "status is 200" or "body has an order id"; they record pass or fail but don't stop the test. Thresholds are pass/fail rules on metrics for the whole run, like `http_req_failed: ['rate<0.01']` or `http_req_duration: ['p(95)<300']`. If any threshold fails, k6 exits with a non-zero code, which fails the CI job. I usually add a threshold on `checks` too, so failed checks count.

**Follow-up they'll ask:** What exit code did you see? 99 in the k6 version I used, with the message that thresholds had been crossed.
</details>

### Q20 `[0-2]` What is a virtual user (VU) in k6?
<details><summary>Answer</summary>

A VU is a simulated user that runs your default function in a loop, each in its own JavaScript runtime inside the k6 engine. It's not a browser; it sends protocol-level HTTP requests, which is why one machine can run many of them. Each VU keeps its own cookies and state. In an arrival-rate scenario, VUs are just workers that k6 uses to start iterations on time.

**Follow-up they'll ask:** Can you use npm packages in k6? Mostly no; k6 isn't Node.js. You can bundle some pure-JS libraries, or use k6's own modules and extensions.
</details>

### Q21 `[2-4]` How do scenarios work in k6 and why use them?
<details><summary>Answer</summary>

Scenarios let one script run several workloads at once, each with its own executor, function (`exec`), start time and tags. For example 10 VUs browsing in a closed model while buyers arrive at 5 per second in an open model, starting 5 seconds later. k6 tags every metric with the scenario name, so I can set thresholds per scenario, like `http_req_duration{scenario:buyers}`. That gives a realistic traffic mix and separate verdicts per journey.

**Follow-up they'll ask:** How do you weight a traffic mix? Either separate scenarios with their own rates matching production ratios, or one function that picks a journey by random weight.
</details>

### Q22 `[2-4]` How do you handle test data and authentication in a k6 script?
<details><summary>Answer</summary>

For data, I load a CSV or JSON once with `SharedArray`, so all VUs share one read-only copy in memory, and pick rows by VU and iteration so users don't collide. For auth, I log in once in `setup()` if a shared token is fine, or per VU in the first iteration if each user needs a session. Secrets come in through environment variables (`-e` or `__ENV`) from the CI secret store, never hard-coded. I also make sure the data is varied enough not to just hit the cache.

**Follow-up they'll ask:** What goes wrong if every VU uses the same account? Lock contention and caching that wouldn't happen in production, plus rate limits on a single user.
</details>

### Q23 `[2-4]` Why tag requests with a `name` in k6?
<details><summary>Answer</summary>

Because URLs with IDs, like `/products/17`, would otherwise produce a separate metric series per ID, which makes results unreadable and can bloat memory and metric stores. Tagging with `{ tags: { name: 'product' } }` groups them. It also lets me set thresholds per endpoint, like `http_req_duration{name:product}`. In the lab, that tag is what made the slow tail visible on one endpoint.

**Follow-up they'll ask:** Is there a built-in way to group URLs? Yes, k6 has an `http.url` tagged template that groups by the template, but an explicit `name` tag is clearer.
</details>

### Q24 `[4-5]` How do you choose between k6, JMeter and Gatling for a team?
<details><summary>Answer</summary>

I start from the team and the protocols. k6 fits teams who write JavaScript, review tests in pull requests and run them in CI; scripts are plain code and easy to diff. JMeter fits teams with a large existing `.jmx` suite or non-HTTP protocols like JDBC or JMS, but its XML plans are hard to review and the GUI must not be used for real runs. Gatling fits JVM teams and open-model-heavy work, with strong reports. I'd also weigh how results flow into our dashboards, licensing for any cloud runners, and who maintains the scripts. Then I'd run a short proof of concept on one real journey before deciding.

**Follow-up they'll ask:** Would you migrate an existing JMeter suite? Only if the cost of maintaining it is high; a working suite is worth a lot. I'd write new tests in the new tool and retire old ones gradually.
</details>

### Q25 `[2-4]` What are Core Web Vitals and how does Lighthouse relate to them?
<details><summary>Answer</summary>

Core Web Vitals are Google's user-centred page metrics: LCP for loading (good is 2.5 s or less), INP for responsiveness (200 ms or less) and CLS for visual stability (0.1 or less), judged at the 75th percentile of real page loads. Lighthouse is a lab tool: it loads the page once in a controlled setup and reports metrics and a score. It can't measure INP because nobody interacts, so it reports Total Blocking Time instead. I use Lighthouse CI on pull requests to catch regressions and field data from real users to judge actual experience.

**Follow-up they'll ask:** What replaced FID? INP became the responsiveness Core Web Vital in March 2024.
</details>

### Q26 `[4-5]` Can Playwright be used for load testing?
<details><summary>Answer</summary>

Not for real load. Each Playwright worker drives a full browser, which costs a lot of CPU and memory, so you can't create realistic traffic levels with it. What works is a split: load the APIs and static assets at protocol level with k6 or similar, and at the same time run a few real browsers (Playwright or a browser-based load module) to measure what users actually see under that load. Playwright can also collect navigation timings in functional tests to catch big front-end regressions.

**Follow-up they'll ask:** Doesn't k6 have a browser module? Yes, it can drive real browsers for a small number of VUs, alongside protocol VUs. Same principle: few browsers, many protocol users.
</details>

---

## Environment, analysis and bottlenecks

### Q27 `[4-5]` What makes a performance test environment realistic enough?
<details><summary>Answer</summary>

The things that drive performance must match: instance sizes, replica counts, DB tier, pool sizes, cache settings, autoscaling rules and feature flags. Data volume and variety matter a lot; queries that are instant on a small table can be slow on millions of rows. Mocked dependencies need realistic latency. The load generator must run on separate machines. Where something differs, I write it in the report and explain how it affects the conclusion.

**Follow-up they'll ask:** What if you can't get a production-sized environment? Test a smaller one, measure how capacity changes from 1 to 2 instances, be careful about extrapolating, and confirm with production monitoring after release.
</details>

### Q28 `[2-4]` Response times jump at 120 requests per second. How do you find the bottleneck?
<details><summary>Answer</summary>

First I check the test is valid: generator CPU healthy, no dropped iterations, checks passing. Then I find the exact time the jump started and line up server metrics for that moment on one clock: app CPU and memory, GC pauses, thread and connection pool usage, DB CPU and slow queries, and downstream latency. Whichever resource hit its limit first is the lead suspect. I bring that evidence to the developers and SRE, agree one change, re-run the same test and compare.

**Follow-up they'll ask:** CPU is only 20% at that point. Now what? Low CPU with rising latency means waiting, usually a pool, lock or downstream service; check pool waiting counts and DB locks.
</details>

### Q29 `[2-4]` How do garbage collection pauses show up in load test results?
<details><summary>Answer</summary>

As latency spikes that hit p99 and max much harder than the median, often at regular intervals, and on all endpoints of that service at the same time. Memory graphs show a sawtooth that drops when a collection runs. If GC pause metrics line up with the spikes, that's the cause. Fixes are for developers: reduce allocation, tune heap and collector settings, or fix a leak that makes collections more frequent.

**Follow-up they'll ask:** What's the equivalent in Node.js? Event-loop blocking: one slow synchronous task delays every request on that process; event-loop lag metrics show it.
</details>

### Q30 `[4-5]` The load test passed, but production is slow after the release. How do you investigate, and what changes next time?
<details><summary>Answer</summary>

I compare test and production systematically: workload mix and rate per endpoint, environment configuration, data volume, mocked dependencies and their real latency, feature flags and front-end changes. Usually one of these explains the gap, like a test that only browsed while production checks out, or a test DB with 1% of production data. I reproduce with the corrected model to confirm the cause. Then I change the process: build the workload from production analytics, refresh test data volume, use an open model, give mocks real latency, and compare test results with production metrics after every release.

**Follow-up they'll ask:** How do you avoid blame in that review? Focus on the model's gaps, not people. The fix is a better model and a check after each release.
</details>

### Q31 `[4-5]` How do you present load test results to stakeholders?
<details><summary>Answer</summary>

Lead with the verdict against agreed targets: "checkout met its p95 and error targets at forecast peak; capacity limit is about 135 orders per second, reached when the DB pool saturates". Then the margin versus forecast, the main risk and the recommended action with an owner. Then the details: workload model, environment differences, graphs of latency percentiles and error rate over time against load, and what was not tested. I keep raw results and scripts linked so anyone can re-run them.

**Follow-up they'll ask:** What if the result is borderline? Say so plainly, give the margin and its uncertainty, and propose a decision: fix first, release with a feature flag, or release with extra monitoring.
</details>

### Q32 `[4-5]` How would you build a performance testing practice in a team that has none?
<details><summary>Answer</summary>

Start small and useful. Pick the two or three journeys that make money, write k6 scripts for them, and run a smoke version on every pull request so scripts stay alive. Add a nightly load test on a stable environment with SLO-based thresholds, and send results to a dashboard so trends are visible. Agree SLOs with product and SRE. Before big events, run stress and spike tests together with SRE. Teach developers to run the scripts locally, and make performance a definition-of-done item for risky changes.

**Follow-up they'll ask:** What would you not do first? Buy an expensive platform or script every endpoint. Value comes from a few well-modelled journeys that run all the time.
</details>

---

## Performance in CI

### Q33 `[0-2]` How does a k6 test fail a CI pipeline?
<details><summary>Answer</summary>

Through thresholds. When a threshold fails, k6 prints which one and exits with a non-zero code, 99 in the version I used. Most CI systems, including GitHub Actions, fail a step when a command exits non-zero, so the job goes red. Checks alone don't fail the run unless a threshold covers them.

**Follow-up they'll ask:** How do you keep the results? Export a JSON summary with `--summary-export` or write files in `handleSummary()`, and upload them as build artifacts.
</details>

### Q34 `[2-4]` What performance tests belong in a pull request pipeline, and what doesn't?
<details><summary>Answer</summary>

On pull requests: a k6 smoke test of the key journeys, a minute or less, with error and generous latency thresholds, plus Lighthouse CI on key pages with budgets. That catches broken scripts, big regressions and heavy new front-end code. Not on pull requests: full load, stress or soak tests; they need a production-like environment, take too long and are too noisy on shared runners. Those run nightly, before releases or before events.

**Follow-up they'll ask:** How do you catch slow creep then? Store nightly results and compare against a baseline; alert when the trend moves by more than an agreed percentage.
</details>

### Q35 `[2-4]` A perf gate in CI fails randomly. What do you do?
<details><summary>Answer</summary>

First check if it's noise or real: look at sample counts, runner type and how close the value is to the threshold. In my lab, a p95 threshold flapped because about 5% of requests were slow by design, which put p95 right on the edge. Fixes: run longer for more samples, add a warm-up excluded from thresholds, move to dedicated runners, or switch the CI gate to a baseline comparison and keep strict SLO thresholds for nightly runs. I don't leave a flapping gate in place; people learn to ignore it.

**Follow-up they'll ask:** Would you just raise the threshold? Only with a reason. Raising it until it passes removes the gate's value.
</details>

### Q36 `[4-5]` How do you prevent someone accidentally load testing production or a third party?
<details><summary>Answer</summary>

Make the target explicit and checked. Scripts read `BASE_URL` from the environment, and a check in `setup()` refuses to run unless the host is on an allow-list of test environments. CI jobs set the URL per environment from protected configuration, not free text. Production load tests, if ever needed, go through a change request with SRE, a time window and a kill switch. Third-party endpoints are mocked in the test environment so a test never generates load on a partner.

**Follow-up they'll ask:** What happens if it does happen? Stop the test, tell the owning team at once, and add the guardrail that would have blocked it.
</details>
