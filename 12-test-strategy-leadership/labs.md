# Test strategy and leadership: labs

> Nine drills that turn strategy ideas into artefacts you can show in an interview: a strategy page, a risk ranking, flaky-rate and DRE reports, an ROI estimate, a go/no-go script, a synthetic check, testable ACs and an escaped-bug retro. Mixed levels; labs 3, 6 and 7 lean `[2-4]`, labs 1, 5 and 9 lean `[4-5]`.

All labs run locally and free. Labs 1, 8 and 9 are writing exercises with a small shell check. The others are short TypeScript scripts run with `tsx`, or Playwright tests that **do not need a browser** (they use plain tests and the `request` fixture), so no browser download is required.

## Shared setup

Needs Node.js 18 or newer (written and run with Node 26.7 and Playwright 1.65.2). `jq` is used in two Verify steps (`brew install jq` or `apt install jq`).

```bash
mkdir strategy-labs && cd strategy-labs
npm init -y
npm i -D @playwright/test tsx typescript
mkdir -p tests synthetic
```

Every script below goes in the `strategy-labs` folder and is run with `npx tsx <file>.ts`.

---

## Lab 1 `[4-5]` Write a one-page test strategy

**Goal:** Produce a two-page-maximum strategy for a product you know (or the fictional ShopLite), covering the sections interviewers expect.

**Setup:** Read the ShopLite example in [concepts.md](concepts.md#1-test-strategy-vs-test-plan-0-2). Pick a product: a past project, or a public practice site such as `https://www.saucedemo.com` treated as if you owned it.

**Steps:**
1. Create `strategy.md` with these level-2 headings, in this order: `Quality goals`, `Top risks`, `Test levels and owners`, `What we automate`, `What we do not automate`, `Environments`, `Test data`, `CI gates`, `Exit criteria`, `Metrics`.
2. Under each, write 2 to 5 bullet points. Each bullet in `What we automate` must name the risk it covers.
3. Under `Metrics`, list at most four metrics, and for each the decision it informs.
4. Read it aloud in under three minutes. If you cannot, cut it.

**Verify:**
```bash
for h in "Quality goals" "Top risks" "Test levels and owners" "What we automate" "What we do not automate" "Environments" "Test data" "CI gates" "Exit criteria" "Metrics"; do grep -qi "^## $h" strategy.md && echo "ok      $h" || echo "MISSING $h"; done
wc -w strategy.md
```
Expected: ten `ok` lines and a word count you can defend (around 400 to 800 words reads in a few minutes).

**Break it:** Delete the `What we do not automate` heading and run the check again. You should see `MISSING What we do not automate`. Then ask yourself: without that section, what stops someone automating everything? That is the answer to give when an interviewer asks why the section exists.

---

## Lab 2 `[0-2]` Rank risks with a likelihood x impact score

**Goal:** Turn a list of feature areas into a ranked test plan with a repeatable rule.

**Setup:** Create `risks.json`:

```json
[
  { "area": "Checkout payment", "likelihood": 3, "impact": 5 },
  { "area": "Promo code stacking", "likelihood": 4, "impact": 3 },
  { "area": "Login and session", "likelihood": 2, "impact": 5 },
  { "area": "Product search", "likelihood": 3, "impact": 3 },
  { "area": "Wishlist", "likelihood": 2, "impact": 1 },
  { "area": "Order history page", "likelihood": 2, "impact": 2 },
  { "area": "Address autocomplete", "likelihood": 4, "impact": 2 }
]
```

Create `risk-score.ts`:

```ts
import { readFileSync } from "node:fs";

type Risk = { area: string; likelihood: number; impact: number };

const risks: Risk[] = JSON.parse(readFileSync(process.argv[2] ?? "risks.json", "utf8"));

function tier(score: number): string {
  if (score >= 12) return "HIGH   -> automate + deep exploratory every release";
  if (score >= 6) return "MEDIUM -> automate happy path + key negatives";
  return "LOW    -> smoke or sample only";
}

for (const r of risks) {
  if (r.likelihood < 1 || r.likelihood > 5 || r.impact < 1 || r.impact > 5) {
    throw new Error(`Scores must be 1-5: ${r.area}`);
  }
}

risks
  .map((r) => ({ ...r, score: r.likelihood * r.impact }))
  .sort((a, b) => b.score - a.score)
  .forEach((r) =>
    console.log(`${String(r.score).padStart(2)}  ${r.area.padEnd(22)} ${tier(r.score)}`),
  );
```

**Steps:**
1. Run the script.
2. Change two scores based on your own reasoning (for example, a recent incident in search raises its likelihood). Run again and see the ranking move.
3. Write one sentence per HIGH item saying *why* it scored high.

**Verify:**
```bash
npx tsx risk-score.ts
```
Expected output with the file above:
```
15  Checkout payment       HIGH   -> automate + deep exploratory every release
12  Promo code stacking    HIGH   -> automate + deep exploratory every release
10  Login and session      MEDIUM -> automate happy path + key negatives
 9  Product search         MEDIUM -> automate happy path + key negatives
 8  Address autocomplete   MEDIUM -> automate happy path + key negatives
 4  Order history page     LOW    -> smoke or sample only
 2  Wishlist               LOW    -> smoke or sample only
```

**Break it:** Set `"likelihood": 6` for Checkout payment and run again. The script stops with `Error: Scores must be 1-5: Checkout payment`. Discuss: why does a fixed scale matter when several people score risks together?

---

## Lab 3 `[2-4]` Measure flaky rate from a Playwright JSON report

**Goal:** Produce a flaky-test report from real Playwright output, the way you would after each CI run.

**Setup:** Create `playwright.config.ts`:

```ts
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  retries: 2,
  reporter: [["list"], ["json", { outputFile: "results.json" }]],
});
```

Create `tests/cart.spec.ts`. The third test is deliberately flaky: it fails on the first attempt and passes on retry.

```ts
import { test, expect } from "@playwright/test";

test("cart total adds item prices @smoke", async () => {
  expect(19.99 + 5.01).toBeCloseTo(25.0);
});

test("empty cart shows zero @regression", async () => {
  expect([].length).toBe(0);
});

// Simulates a flaky test: fails on the first attempt, passes on retry.
test("promo banner loads @regression", async ({}, testInfo) => {
  expect(testInfo.retry, "fails on first try only").toBeGreaterThan(0);
});

test("discount never makes total negative @smoke", async () => {
  const total = Math.max(0, 10 - 15);
  expect(total).toBe(0);
});
```

Create `flaky-report.ts`:

```ts
import { readFileSync } from "node:fs";

type Test = { status: "expected" | "unexpected" | "flaky" | "skipped" };
type Spec = { title: string; file: string; tests: Test[] };
type Suite = { specs?: Spec[]; suites?: Suite[] };

const report = JSON.parse(readFileSync(process.argv[2] ?? "results.json", "utf8"));

const specs: Spec[] = [];
const walk = (s: Suite) => {
  specs.push(...(s.specs ?? []));
  (s.suites ?? []).forEach(walk);
};
report.suites.forEach(walk);

const counts = { expected: 0, unexpected: 0, flaky: 0, skipped: 0 };
for (const spec of specs) {
  for (const t of spec.tests) {
    counts[t.status]++;
    if (t.status === "flaky") console.log(`FLAKY: ${spec.file} > ${spec.title}`);
  }
}
const ran = counts.expected + counts.unexpected + counts.flaky;
console.log(counts);
console.log(`flaky rate = ${((counts.flaky / ran) * 100).toFixed(1)}% of ${ran} executed tests`);
```

**Steps:**
1. `npx playwright test`. Note the run *passes* overall and the summary says `1 flaky`.
2. `npx tsx flaky-report.ts` to turn the JSON into a report.
3. `npx playwright test --grep @smoke --list` to see which tests a PR smoke gate would run. Watch out: with the JSON reporter configured, `--list` overwrites `results.json` with every test marked `skipped` (seen with Playwright 1.65.2). Rerun the tests before reading the report again.

**Verify:**
```bash
npx playwright test; echo "exit=$?"
npx tsx flaky-report.ts
jq '.stats | {expected, unexpected, flaky, skipped}' results.json
```
Expected: the Playwright summary ends with `1 flaky` and `3 passed`, `exit=0`, then:
```
FLAKY: cart.spec.ts > promo banner loads @regression
{ expected: 3, unexpected: 0, flaky: 1, skipped: 0 }
flaky rate = 25.0% of 4 executed tests
```
and `jq` prints the same four counts (`expected: 3`, `unexpected: 0`, `flaky: 1`, `skipped: 0`).

**Break it:**
- `npx playwright test --fail-on-flaky-tests; echo "exit=$?"` prints `exit=1`: the same run now blocks. This is how you make flakiness visible on main once the rate is low.
- `npx playwright test --retries=0` makes the flaky test a plain failure (`1 failed`, `3 passed`). Explain in one sentence why retries can hide problems.

---

## Lab 4 `[0-2]` Compute DRE and escaped defects from a bug export

**Goal:** Calculate defect removal efficiency per release and see how easily it can be gamed.

**Setup:** Create `bugs.csv` (an export from your bug tracker would have the same columns):

```csv
id,release,found_in,severity
B-101,2.4,dev,major
B-102,2.4,qa,critical
B-103,2.4,qa,minor
B-104,2.4,qa,major
B-105,2.4,uat,major
B-106,2.4,prod,critical
B-107,2.4,prod,minor
B-108,2.5,qa,major
B-109,2.5,qa,minor
B-110,2.5,prod,major
B-111,2.5,prod,major
B-112,2.5,prod,minor
```

Create `metrics.ts`:

```ts
import { readFileSync } from "node:fs";

const rows = readFileSync(process.argv[2] ?? "bugs.csv", "utf8")
  .trim()
  .split("\n")
  .slice(1)
  .map((line) => {
    const [id, release, foundIn, severity] = line.split(",");
    return { id, release, foundIn, severity };
  });

const releases = [...new Set(rows.map((r) => r.release))];

for (const rel of releases) {
  const bugs = rows.filter((r) => r.release === rel);
  const escaped = bugs.filter((r) => r.foundIn === "prod");
  const caughtBefore = bugs.length - escaped.length;
  // DRE = defects removed before release / all defects found (before + after release)
  const dre = (caughtBefore / bugs.length) * 100;
  const escapedCritical = escaped.filter((r) => r.severity === "critical").length;
  console.log(
    `release ${rel}: total=${bugs.length} caught_before_prod=${caughtBefore} ` +
      `escaped=${escaped.length} (critical=${escapedCritical}) DRE=${dre.toFixed(1)}%`,
  );
}
```

**Steps:**
1. Run the script.
2. Write two sentences: what changed between 2.4 and 2.5, and what you would look at next (hint: which areas the 2.5 escapes came from).

**Verify:**
```bash
npx tsx metrics.ts
```
Expected:
```
release 2.4: total=7 caught_before_prod=5 escaped=2 (critical=1) DRE=71.4%
release 2.5: total=5 caught_before_prod=2 escaped=3 (critical=0) DRE=40.0%
```

**Break it:** Simulate gaming the metric: relabel two production bugs as QA bugs and rerun.
```bash
sed 's/B-110,2.5,prod/B-110,2.5,qa/; s/B-111,2.5,prod/B-111,2.5,qa/' bugs.csv > bugs-relabelled.csv
npx tsx metrics.ts bugs-relabelled.csv
```
Release 2.5 now shows `escaped=1` and `DRE=80.0%`, with no change in real quality. Note also that 2.5 has fewer escapes that are critical (0) than 2.4 (1), even though its DRE is worse. Which number would you show leadership, and why should you show both?

---

## Lab 5 `[4-5]` Estimate automation ROI honestly

**Goal:** Build a break-even estimate you could put in front of a manager, and see when automation never pays back on time alone.

**Setup:** Create `roi.ts`:

```ts
// All inputs are YOUR team's estimates in hours. Change them; there are no industry defaults here.
const input = {
  manualRunHours: 6, // one manual run of this regression pack
  runsPerMonth: 8, // how often you would run it
  buildHours: 80, // one-off cost to automate it
  maintainHoursPerMonth: 10, // fixing locators, data, flaky tests
  triageHoursPerMonth: 4, // reading failures from CI
};

const monthlySaving = input.manualRunHours * input.runsPerMonth;
const monthlyCost = input.maintainHoursPerMonth + input.triageHoursPerMonth;
const netPerMonth = monthlySaving - monthlyCost;

console.log(`manual effort avoided per month: ${monthlySaving} h`);
console.log(`automation upkeep per month:     ${monthlyCost} h`);
if (netPerMonth <= 0) {
  console.log("never pays back on time saved alone: justify it on speed or risk, or do not automate");
} else {
  const months = input.buildHours / netPerMonth;
  console.log(`net saving per month:            ${netPerMonth} h`);
  console.log(`break-even after:                ${months.toFixed(1)} months`);
}
```

**Steps:**
1. Run with the defaults.
2. Replace the inputs with honest estimates for a suite you know.
3. Write three non-time benefits you would mention (for example: runs on every PR, consistent at night, safer refactoring).

**Verify:**
```bash
npx tsx roi.ts
```
Expected with the defaults:
```
manual effort avoided per month: 48 h
automation upkeep per month:     14 h
net saving per month:            34 h
break-even after:                2.4 months
```

**Break it:** Model a feature that is redesigned every sprint: set `runsPerMonth: 1` and `maintainHoursPerMonth: 20`. The script prints `never pays back on time saved alone: ...`. This is the numbers version of "do not automate unstable features".

---

## Lab 6 `[2-4]` Script a go/no-go recommendation

**Goal:** Turn a release readiness checklist into a repeatable check that lists blockers and known risks separately.

**Setup:** Create `release.json`:

```json
{
  "release": "2.6.0",
  "openBugs": [
    { "id": "B-201", "severity": "critical", "waived": false },
    { "id": "B-202", "severity": "major", "waived": true },
    { "id": "B-203", "severity": "minor", "waived": false }
  ],
  "smokePassed": true,
  "regressionPassRate": 98.5,
  "untestedHighRiskAreas": ["Refund flow"],
  "rollbackTested": true,
  "monitoringReady": true
}
```

Create `go-no-go.ts`:

```ts
import { readFileSync } from "node:fs";

type Bug = { id: string; severity: "critical" | "major" | "minor"; waived: boolean };
type Release = {
  release: string;
  openBugs: Bug[];
  smokePassed: boolean;
  regressionPassRate: number;
  untestedHighRiskAreas: string[];
  rollbackTested: boolean;
  monitoringReady: boolean;
};

const r: Release = JSON.parse(readFileSync(process.argv[2] ?? "release.json", "utf8"));
const blockers: string[] = [];
const risks: string[] = [];

r.openBugs
  .filter((b) => b.severity === "critical" && !b.waived)
  .forEach((b) => blockers.push(`open critical bug ${b.id}`));
r.openBugs
  .filter((b) => b.severity === "major" && b.waived)
  .forEach((b) => risks.push(`major bug ${b.id} shipped under waiver`));
if (!r.smokePassed) blockers.push("smoke suite failed");
if (r.regressionPassRate < 98) blockers.push(`regression pass rate ${r.regressionPassRate}% < 98%`);
if (!r.rollbackTested) blockers.push("rollback not tested");
if (!r.monitoringReady) risks.push("no dashboard/alerts for new feature");
r.untestedHighRiskAreas.forEach((a) => risks.push(`high-risk area not tested: ${a}`));

console.log(`Release ${r.release}: ${blockers.length ? "NO-GO" : "GO"}`);
blockers.forEach((b) => console.log(`  BLOCKER: ${b}`));
risks.forEach((x) => console.log(`  KNOWN RISK: ${x}`));
```

The 98% pass-rate threshold is an example rule for this lab, not a standard. Your team agrees its own.

**Steps:**
1. Run it and read the output.
2. Write the two-line message you would send the product owner, using the output.

**Verify:**
```bash
npx tsx go-no-go.ts
```
Expected:
```
Release 2.6.0: NO-GO
  BLOCKER: open critical bug B-201
  KNOWN RISK: major bug B-202 shipped under waiver
  KNOWN RISK: high-risk area not tested: Refund flow
```

**Break it:** Waive the critical bug and rerun:
```bash
sed 's/"critical", "waived": false/"critical", "waived": true/' release.json > release-waived.json
npx tsx go-no-go.ts release-waived.json
```
It now prints `Release 2.6.0: GO` with only the two known risks. The script did what it was told. Discuss: who is allowed to waive a critical bug, and where is that decision recorded? (Note that the script does not even list a waived critical as a known risk: a real version should.)

---

## Lab 7 `[2-4]` Build a synthetic check

**Goal:** Write a small scheduled-style check against a live API that fails loudly when the service is down or slow.

**Setup:** Create `synthetic.config.ts`:

```ts
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./synthetic",
  retries: 1,
  timeout: 15_000,
  reporter: [["line"], ["json", { outputFile: "synthetic-results.json" }]],
  use: { baseURL: process.env.SYNTH_BASE_URL ?? "https://jsonplaceholder.typicode.com" },
});
```

Create `synthetic/health.spec.ts`:

```ts
import { test, expect } from "@playwright/test";

// A synthetic check: a tiny, read-only journey run on a schedule against a live environment.
test("catalogue API answers fast with real data @synthetic", async ({ request }) => {
  const started = Date.now();
  const res = await request.get("/posts/1");
  const elapsedMs = Date.now() - started;

  expect(res.status()).toBe(200);
  const body = await res.json();
  expect(body).toHaveProperty("id", 1);
  expect(typeof body.title).toBe("string");
  expect(elapsedMs, `slow response: ${elapsedMs} ms`).toBeLessThan(3000);
});

test("missing resource returns 404, not 500 @synthetic", async ({ request }) => {
  const res = await request.get("/posts/999999");
  expect(res.status()).toBe(404);
});
```

The check is read-only and runs twice at most per invocation (one retry). Do not put it on a tight loop against a public site; in real life you point it at your own service.

**Steps:**
1. Run it once.
2. Write down how you would schedule it (a CI cron trigger every 15 minutes is enough for practice), who gets alerted, and after how many consecutive failures.

**Verify:**
```bash
npx playwright test -c synthetic.config.ts; echo "exit=$?"
```
Expected: `2 passed` and `exit=0`. Timings vary with your network.

**Break it:** Point it at a port where nothing is listening:
```bash
SYNTH_BASE_URL=http://localhost:9 npx playwright test -c synthetic.config.ts --retries=0; echo "exit=$?"
```
Expected: both tests fail with `connect ECONNREFUSED` and `exit=1`. Bonus finding: setting `SYNTH_BASE_URL=https://jsonplaceholder.typicode.com/nope` does **not** break it, because a request path that starts with `/` replaces the base URL's path. A check that cannot fail is worse than no check: always prove your synthetic checks can go red.

---

## Lab 8 `[0-2]` Rewrite vague acceptance criteria (three amigos drill)

**Goal:** Practise the tester's part of a three amigos session: turning a vague story into testable examples.

**Setup:** The story: *"As a shopper I want to use promo codes so that I save money. ACs: promo codes should work properly; invalid codes show an error; checkout should be fast."*

**Steps:**
1. List at least six "what if" questions you would ask (expired code, minimum spend, applied twice, combined with another code, gift card in basket, code in lower case).
2. Pick answers yourself (label them "assumed") and write at least five ACs in `ac.md`, one per line, in the form `ACn: Given ..., when ..., then ...` with concrete values.
3. Rewrite "checkout should be fast" as a measurable AC or move it to a separate non-functional story.

**Verify:**
```bash
grep -cE "^AC[0-9]+: Given .+ when .+ then .+" ac.md
grep -c "^AC" ac.md
grep -nEiw "fast|easy|user.friendly|should work|properly|etc" ac.md || echo "no vague words found"
```
Expected: the first two numbers are equal (every AC uses Given/When/Then) and at least 5, and the last line prints `no vague words found`.

**Break it:** Append the original line: `echo "AC6: Checkout should be fast and work properly." >> ac.md` and rerun. The counts now differ (5 vs 6) and `grep` prints line 6 with the vague words. In a real session, this is the AC you would push back on.

---

## Lab 9 `[4-5]` Run an escaped-bug retro on paper

**Goal:** Practise a blameless review that ends in owned actions at the cheapest layer.

**Setup:** The incident: *"After release 2.5, customers who refreshed the payment page had the promo discount applied twice. Support found it from three tickets two days after release."*

**Steps:**
1. In `retro.md`, write: `Title:`, `Severity:`, `Detected by:`, then at least three `Why n:` lines that end at a process or system cause (not a person).
2. Write one `Cheapest layer:` line using one of: requirement, unit, API, UI, review, exploratory, monitoring.
3. Write at least two `Action:` lines in the form `Action: <what> | owner: <role> | due: <when>`.
4. Add one sentence on how detection could have been faster than two days.

**Verify:**
```bash
grep -cE "^Why [0-9]+:" retro.md
grep -E "^Cheapest layer: (requirement|unit|API|UI|review|exploratory|monitoring)$" retro.md
grep -E "^Action:" retro.md | grep -vE "owner: .+ \| due: .+" || echo "all actions have owner and due date"
```
Expected: a number of 3 or more, your `Cheapest layer:` line echoed back, and `all actions have owner and due date`.

**Break it:** Add `Action: be more careful with promo codes` with no owner and rerun. The last check prints that line. Discuss why "be more careful" is not an action, and why "QA missed it" is not a root cause.
