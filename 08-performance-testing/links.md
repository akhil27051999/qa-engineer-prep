# Performance Testing: Links

> Official docs and primary sources for load testing, latency measurement, SLOs and front-end performance. Useful at all levels; the SRE and latency talks matter most at `[4-5]`.

Every link below returned HTTP 200 when checked on 2026-12-07.

## k6

- [k6 documentation](https://grafana.com/docs/k6/latest/): home of the official docs; start here for anything k6.
- [Install k6](https://grafana.com/docs/k6/latest/set-up/install-k6/): native packages and the Docker image for every OS.
- [Test lifecycle](https://grafana.com/docs/k6/latest/using-k6/test-lifecycle/): init, `setup()`, VU code and `teardown()`, and what runs how often.
- [Checks](https://grafana.com/docs/k6/latest/using-k6/checks/): assertions that record pass/fail without stopping the test.
- [Thresholds](https://grafana.com/docs/k6/latest/using-k6/thresholds/): pass/fail rules, tag filters, `abortOnFail` and `delayAbortEval`.
- [Scenarios](https://grafana.com/docs/k6/latest/using-k6/scenarios/): running several workloads in one script.
- [Executors](https://grafana.com/docs/k6/latest/using-k6/scenarios/executors/): every executor and its options, the reference behind the cheatsheet table.
- [Open and closed models](https://grafana.com/docs/k6/latest/using-k6/scenarios/concepts/open-vs-closed/): k6's own explanation of arrival-rate vs VU-based load and coordinated omission.
- [Built-in metrics reference](https://grafana.com/docs/k6/latest/using-k6/metrics/reference/): what each metric measures, including `http_req_*` timings.
- [Tags and groups](https://grafana.com/docs/k6/latest/using-k6/tags-and-groups/): naming requests and slicing results per endpoint or scenario.
- [Options reference](https://grafana.com/docs/k6/latest/using-k6/k6-options/reference/): every option and its CLI flag and environment variable.
- [Test types guide](https://grafana.com/docs/k6/latest/testing-guides/test-types/): smoke, average-load, stress, soak, spike and breakpoint, with load shapes.
- [Data parameterization](https://grafana.com/docs/k6/latest/examples/data-parameterization/): `SharedArray`, CSV and JSON test data.
- [Custom summary](https://grafana.com/docs/k6/latest/results-output/end-of-test/custom-summary/): `handleSummary()` for JSON, JUnit-style or text output in CI.
- [Running large tests](https://grafana.com/docs/k6/latest/testing-guides/running-large-tests/): tuning the load generator so it isn't the bottleneck.
- [grafana/setup-k6-action](https://github.com/grafana/setup-k6-action): the official GitHub Action to install k6 in a workflow.

## JMeter and Gatling

- [JMeter user manual](https://jmeter.apache.org/usermanual/index.html): the full official manual.
- [JMeter getting started](https://jmeter.apache.org/usermanual/get-started.html): install, and why to run real tests in non-GUI (CLI) mode.
- [JMeter HTML dashboard](https://jmeter.apache.org/usermanual/generating-dashboard.html): generating the report with `-e -o`.
- [Gatling documentation](https://docs.gatling.io/): official docs for the Gatling DSLs and reports.
- [Gatling injection profiles](https://docs.gatling.io/concepts/injection/): open vs closed workload injection, explained clearly.

## Latency, SLOs and bottlenecks

- ["How NOT to Measure Latency" by Gil Tene (Strange Loop, video)](https://www.youtube.com/watch?v=lJ8ydIuPFeU): the talk that named coordinated omission; why averages and naive percentiles mislead.
- [Same topic on InfoQ](https://www.infoq.com/presentations/latency-response-time/): another recording of the same talk, hosted by InfoQ.
- [Google SRE book: Service Level Objectives](https://sre.google/sre-book/service-level-objectives/): SLIs, SLOs and SLAs from the people who popularised them.
- [Google SRE workbook: Implementing SLOs](https://sre.google/workbook/implementing-slos/): turning SLOs into measurements and error budgets.
- [The USE method (Brendan Gregg)](https://www.brendangregg.com/usemethod.html): utilisation, saturation, errors; a checklist for finding the saturated resource.
- [Systems Performance, 2nd edition (Brendan Gregg)](https://www.brendangregg.com/systems-performance-2nd-edition-book.html): the standard book on OS and application performance analysis.
- [Java garbage collection tuning guide (Java 21)](https://docs.oracle.com/en/java/javase/21/gctuning/introduction-garbage-collection-tuning.html): how GC pauses arise and what developers tune.
- [Node.js: Don't block the event loop](https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop): why one slow synchronous task slows every request in Node.

## Front-end performance

- [Web Vitals](https://web.dev/articles/vitals): Core Web Vitals and their "good" thresholds.
- [Largest Contentful Paint (LCP)](https://web.dev/articles/lcp): what LCP measures and how to improve it.
- [Interaction to Next Paint (INP)](https://web.dev/articles/inp): the responsiveness metric that replaced FID.
- [Cumulative Layout Shift (CLS)](https://web.dev/articles/cls): measuring visual stability.
- [Lab vs field data](https://web.dev/articles/lab-and-field-data-differences): why Lighthouse and real-user numbers differ.
- [Lighthouse overview](https://developer.chrome.com/docs/lighthouse/overview): running Lighthouse from DevTools, CLI and Node.
- [Total Blocking Time](https://developer.chrome.com/docs/lighthouse/performance/lighthouse-total-blocking-time): the lab stand-in for responsiveness.
- [Lighthouse CI](https://github.com/GoogleChrome/lighthouse-ci): running Lighthouse in CI with assertions.
- [Lighthouse CI configuration](https://github.com/GoogleChrome/lighthouse-ci/blob/main/docs/configuration.md): every `lighthouserc` option, including assertions and budgets.

## Certification

- [ISTQB Certified Tester Performance Testing (CT-PT)](https://istqb.org/certifications/certified-tester-performance-testing-ct-pt/): the syllabus is a solid, vendor-neutral checklist of performance testing terms.
