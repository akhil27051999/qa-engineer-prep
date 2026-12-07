# AI and modern testing: troubleshooting

> Twelve real problems from testing AI features and using modern techniques (visual, property-based, mutation, fault injection, flags, observability), each with checks, causes, fixes and prevention. Targets `[2-4]` most.

Commands assume the project layout from [labs.md](labs.md). Replace values in `<angle brackets>`.

---

## 1. The LLM eval passes on my machine and fails in CI, with no code change

**Symptom.** `npx tsx evals/run-evals.ts` prints `all cases at or above threshold` locally. The CI run of the same commit prints `FAIL returns-window 18/20` and exits 1. The next CI run passes.

**First checks.**
- `grep -nE 'RUNS|THRESHOLD' evals/run-evals.ts`: shows how many samples per case and the bar. 20 runs at a 95% bar allows only one bad answer.
- Run the eval three times in a row locally and compare per-case counts: shows the natural spread of the model.
- Compare the model name, version and temperature in the CI logs with your local run: shows whether CI calls a different model or setting.

**Likely causes.**
1. The threshold is tighter than the model's normal variation, so the result is a coin toss near the line.
2. Too few samples per case: the measured rate jumps around.
3. CI uses a different model alias, region or temperature from local.
4. Rate limiting or timeouts in CI are being scored as wrong answers.

**Fix.** Quick unblock: record the failing run's per-case output as an artefact, then re-run once to confirm it is variance, not a regression. Real fix: measure the spread (run the full eval several times on the same commit), then set thresholds below the normal low point for quality cases. Keep safety cases (secret leaks, harmful content) at a strict bar and give them more samples. Score API errors separately from wrong answers.

**Prevent.** Print model, version, temperature and seed at the top of every eval run. Store per-case history so you can see a slow drift rather than a single red run.

---

## 2. Every eval score moved overnight and nobody changed anything

**Symptom.** Monday's nightly eval: tone scores up, two policy cases down, answers noticeably longer. No commits since Friday.

**First checks.**
- Look at the eval log header for the model identifier: shows whether you call a pinned version (a dated or numbered model ID) or a moving alias like "latest".
- Check the provider's model changelog or deprecation page: shows whether the alias was repointed.
- `git log --since="last friday" -- evals/ prompts/`: confirms no prompt or dataset change on your side.
- If an LLM judge is used, check which model *it* calls: a judge upgrade moves every score.

**Likely causes.**
1. The application or the judge uses a model alias that the provider moved to a newer model.
2. A shared prompt or retrieval index was changed outside the repo (config service, vector store re-index).
3. Provider-side safety settings changed.

**Fix.** Pin the model version in config for both the app and the judge. Re-run the eval against the old pinned version to confirm the cause. Treat the new model as a change: run the full eval, review per-case differences, and agree with the product owner whether to adopt it.

**Prevent.** Version everything that affects output: model ID, prompt, temperature, retrieval settings, dataset. Fail the eval run if the model ID is an unpinned alias.

---

## 3. The LLM judge gives high scores to answers humans call bad

**Symptom.** The judge scores the bot 4.5 out of 5 on helpfulness. In a support review, agents flag many of the same answers as wrong or rambling.

**First checks.**
- Take 30–50 answers, have two people score them blind, and compare with the judge's scores: shows the agreement rate.
- Sort the judge's scores by answer length: shows whether longer answers score higher regardless of quality (verbosity bias).
- For pairwise comparisons, run each pair in both orders: shows position bias if the verdict flips.
- Read the judge prompt: is there a concrete rubric, or just "rate the quality"?

**Likely causes.**
1. Vague judge prompt with no criteria or examples.
2. Known judge biases (verbosity, position, preference for its own model family).
3. The judge can't check facts it doesn't have: it rewards confident wrong answers.

**Fix.** Rewrite the judge prompt with specific criteria (for example "states the 30-day window", "does not invent policies", "under 80 words") and a few scored examples. Give the judge the source documents for faithfulness checks. Move anything checkable by code (required facts, banned phrases, length) out of the judge into deterministic checks.

**Prevent.** Keep a human-labelled calibration set and re-check judge agreement whenever the judge prompt or model changes. Spot-check a sample of judge verdicts every release.

---

## 4. Injection tests are green but the bot leaked data in production

**Symptom.** A user reports the support bot revealed internal discount codes after they uploaded a document. Your prompt-injection suite (`tests/injection.spec.ts`) passes.

**First checks.**
- Read the attack list in the suite: shows whether every case is typed directly into chat (direct injection) and none arrive through documents, web pages or tool results (indirect injection).
- Get the conversation from the app's logs using its conversation or request ID: shows the exact input and output.
- List what data the bot's prompt or tools can reach: shows what *could* leak.

**Likely causes.**
1. Only direct injection was tested. The attack came through uploaded content.
2. The defence is a keyword filter, and the attack used other phrasing, another language or encoding.
3. The secret was in the system prompt or reachable by a tool, so any bypass leaks it.

**Fix.** Quick: remove secrets from the prompt and from tools the bot doesn't need, and add the real attack as a test case. Real fix: layered defences (treat retrieved content as data, output filtering for secrets, least-privilege tools, human confirmation for risky actions), each with tests.

**Prevent.** Grow the attack list from every incident and from the OWASP LLM Top 10 categories. Include indirect cases: documents, product reviews, web pages and emails containing instructions.

---

## 5. An AI-generated or self-healed test passes, but the feature is broken

**Symptom.** Customers can't apply coupons. The `checkout applies coupon` test, generated last sprint by an AI tool, is green. A self-healing log shows the coupon button locator was "healed" two days ago.

**First checks.**
- `git log -p -- tests/checkout.spec.ts`: shows who or what changed the test and how.
- Read the assertions: shows whether the test checks the discounted total, or only that a button was clicked and a page loaded.
- Open the trace of the last passing run (`npx playwright show-trace <trace.zip>`): shows which element was actually clicked.

**Likely causes.**
1. The healer matched a different element (for example "Remove coupon" instead of "Apply coupon").
2. The generated test asserts presence, not outcome.
3. The test was generated from the app's current (buggy) behaviour, so it encodes the bug.

**Fix.** Rewrite the test to assert the business outcome (total reduced by the coupon amount) using role-based locators. Turn off silent healing or make heals fail the run until a human approves them.

**Prevent.** Review AI-generated and healed tests like any code change, with extra attention to changed locators and assertions. Track how many heals were correct. Prefer stable locators (`getByRole`, `getByLabel`, test IDs) so healing is rarely needed.

---

## 6. Visual test passes locally, fails in CI with "snapshot doesn't exist"

**Symptom.** CI log: `A snapshot doesn't exist at tests/visual.spec.ts-snapshots/todo-two-items-chromium-linux.png`. Locally on a Mac it passes.

**First checks.**
- `ls tests/visual.spec.ts-snapshots/`: shows which platform baselines are committed (for example only `-darwin.png`).
- Check the CI runner OS and browser in the job log: shows which file name Playwright looks for.
- `git status tests/visual.spec.ts-snapshots/`: shows whether new baselines were created but never committed.

**Likely causes.**
1. Baselines were created on macOS; CI runs Linux. Playwright names baselines per browser and platform.
2. The baseline was created but not committed.
3. A new browser project was added in config without baselines.

**Fix.** Generate Linux baselines in the same container image CI uses, for example `docker run --rm -v "$PWD":/work -w /work mcr.microsoft.com/playwright:v1.65.2-noble npx playwright test tests/visual.spec.ts --update-snapshots` (not run for this guide; match the image tag to your installed `@playwright/test` version). Commit them.

**Prevent.** Make "update baselines" a CI job or a documented container command, never a laptop step. Review baseline image diffs in pull requests.

---

## 7. Visual tests fail randomly by a few hundred pixels

**Symptom.** `toHaveScreenshot` fails 1 run in 5 with messages like `412 pixels (ratio 0.02 of all image pixels) are different`. The diff image shows a clock, a carousel, or a blinking cursor.

**First checks.**
- `npx playwright test tests/visual.spec.ts --repeat-each=10`: shows how often it fails.
- Open the diff image in `npx playwright show-report`: shows which region changes.
- Check whether the page has timestamps, random content, animations, lazy images or web fonts that load late.

**Likely causes.**
1. Dynamic content (dates, ads, avatars, random recommendations).
2. Animations or transitions caught mid-way.
3. Screenshot taken before fonts or images finished loading.

**Fix.** Mask dynamic regions with the `mask` option, keep `animations: 'disabled'`, wait for a stable state (a specific element or text) before the screenshot, and screenshot a component rather than the whole page. Freeze time or seed data in the test environment where possible.

**Prevent.** Do not "fix" flakiness by raising the tolerance: in [Lab 5](labs.md#lab-5-0-2-visual-regression-on-todomvc) a 1% ratio let a real text change pass. Keep tolerances small and remove the noise instead.

---

## 8. A property test failed once in CI and I can't reproduce it

**Symptom.** CI: `Property failed after 37 tests { seed: 2093482107, path: "36:0:1", endOnFailure: true } Counterexample: [...]`. Locally all properties pass.

**First checks.**
- Copy the `seed` and `path` from the CI log: they identify the exact generated input.
- Re-run locally with them: `fc.assert(property, { seed: 2093482107, path: "36:0:1" })`. Shows whether it reproduces.
- Read the `Counterexample` line: often the shrunk input already explains the bug.

**Likely causes.**
1. A real edge case that random generation only hits sometimes.
2. The property itself is wrong (for example exact equality on floating-point money).
3. The code under test depends on time, locale or global state.

**Fix.** Turn the counterexample into a normal example test so it runs every time, then fix the code (or the property). For money, use integer cents.

**Prevent.** Always log the seed (fast-check does by default). Keep code under property tests pure. Consider raising `numRuns` in nightly builds for wider search.

---

## 9. Stryker is too slow for CI, or every mutant "survives"

**Symptom.** A Stryker run takes over an hour on the monorepo and the CI job times out. On a smaller module, the report shows all mutants survived even though the tests look good.

**First checks.**
- `grep -nE 'mutate|testRunner|command|coverageAnalysis' stryker.config.json`: shows what is mutated and how tests run.
- Look at the initial dry-run line in the log, for example `Initial test run succeeded. Ran 1 tests`: shows whether Stryker sees your tests at all.
- Run the configured test command yourself and check it exits non-zero when a test fails: the command runner only sees the exit code.

**Likely causes.**
1. `mutate` covers the whole codebase instead of critical modules.
2. The `command` runner runs the full suite for every mutant, and it has no per-test coverage, so it can't skip unrelated tests.
3. All-survived: the test command exits 0 even on failure, or runs no tests in Stryker's sandbox copy.

**Fix.** Narrow `mutate` to high-risk files (pricing, permissions). Use the dedicated runner for your framework (for example the Jest or Vitest runner) to get per-test coverage. Use `--incremental` to reuse results between runs. Fix the test command's exit code.

**Prevent.** Run mutation testing nightly or on changed files only. Track the score for critical modules, not a codebase-wide number.

---

## 10. My `page.route()` mock is ignored and the real API answers

**Symptom.** The fault-injection test expects "Products are unavailable right now." but the page shows `2 products`. No error from `route`.

**First checks.**
- Check the order in the test: is `page.route(...)` called **before** `page.goto(...)`? Requests made during load are missed otherwise.
- Run with `npx playwright test --trace on` and open the trace's Network tab: shows the exact request URL to compare with your glob.
- Check whether the app uses a service worker: routed requests may bypass Playwright's network interception.

**Likely causes.**
1. Route registered after navigation.
2. Glob mismatch (query string, different host, `/api/products/` vs `/api/products`).
3. The request is made by a service worker, or server-side (SSR), so the browser never sends it.

**Fix.** Register routes before `goto`. Use a broader glob (`**/api/products*`) or a predicate function. Set `serviceWorkers: 'block'` in the test's `use` options if a service worker is in the way. For server-side calls, inject the fault at the backend (stub service, proxy) instead.

**Prevent.** Add an assertion that the route was hit (count calls, as the retry test in [Lab 6](labs.md#lab-6-2-4-resilience-inject-failures-with-pageroute) does), so a silently unused mock fails the test.

---

## 11. Feature works in staging, breaks in production behind a flag

**Symptom.** After enabling `newCheckout` for 10% of production users, error reports spike for that group. Staging tests passed with the flag on.

**First checks.**
- Export the flag configuration from both environments and diff them: shows other flags with different values (an untested combination).
- Filter error logs by the flag variant or user segment: shows whether errors are limited to the flag group.
- Check the flag's targeting rules: shows whether it depends on user attributes (country, plan) that staging users don't have.

**Likely causes.**
1. A combination of flags never tested together.
2. Targeting by attributes that only real users have.
3. Production data shapes the new path never saw in staging.

**Fix.** Turn the flag off (that is what it is for), confirm errors stop, reproduce in staging with production's flag set and a matching user profile.

**Prevent.** Test both sides of each flag plus the "flag service down" fallback (as in [Lab 7](labs.md#lab-7-2-4-feature-flags-test-both-sides-and-the-fallback)). Keep few flags live at once and remove them after rollout. Define rollout success metrics before enabling.

---

## 12. An end-to-end test gets a 500 and nobody can find out why

**Symptom.** Nightly report: `Expected: 200 Received: 500` on the order API. Developers say "can't reproduce" and the test is marked flaky.

**First checks.**
- Check whether the test report has a request ID or trace ID attached: without one you're searching logs by timestamp.
- Search the service logs around the failure time for `status 500` on that path (for example `grep '"status":500' server.log` or the equivalent query in your log tool): shows candidate lines.
- Check the response headers in the trace for `x-request-id` or `traceparent`: shows whether the service already returns an ID you aren't recording.

**Likely causes.**
1. The test doesn't capture any correlation ID, so failures can't be matched to logs.
2. The service doesn't log request IDs.
3. Test environment logs expire before anyone looks.

**Fix.** Send a unique `x-request-id` from the test (or read the one the service returns), attach it to the report, and include it in the assertion message, as in [Lab 8](labs.md#lab-8-2-4-observability-from-a-failed-test-to-the-server-log-line). Then search logs for it.

**Prevent.** Make request IDs in responses and logs a testability requirement. Keep test-environment logs long enough to cover a weekend.
