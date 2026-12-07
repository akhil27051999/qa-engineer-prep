# 13 How would you test a feature-flagged rollout of a new pricing page?

> Test design for releasing a redesigned pricing page behind a feature flag to a percentage of users: both variants, targeting, stickiness, kill switch and measurement. Targets `[2-4]` and `[4-5]` most.

## The prompt

> "ShopLite Pro, our subscription product, has a new pricing page with new plan names and an annual discount. It's behind a feature flag. We'll roll it out to 5% of visitors, then 25%, 50%, 100%, and run it as an A/B test. How would you test this?"

A **feature flag** is a runtime switch that turns code paths on or off without a new deploy. A **percentage rollout** turns it on for a share of users, usually by hashing a stable ID so the same user always gets the same answer (**sticky bucketing**).

## Clarifying questions to ask

1. What is the bucketing key: user ID, anonymous cookie ID, account ID? What happens when an anonymous visitor logs in?
2. Do pricing page, checkout, invoices and emails all read the same flag? Or could a user see the new price and be charged the old one?
3. Are the prices themselves different between variants, or only the layout?
4. Can a user force a variant (query parameter, cookie, internal staff override)? Is that disabled in production?
5. What is the kill switch, and how fast does turning it off take effect (cache, CDN)?
6. What metrics decide success, and who watches them during rollout?
7. Are there regions or currencies excluded from the experiment?
8. Is the page cached at the CDN? How does caching handle two variants?
9. When the flag reaches 100%, when is the old code removed?
10. Is there a legal requirement to show the same price to everyone in some markets?

<details><summary>Risk map</summary>

| Risk | Impact | Notes |
|---|---|---|
| Price shown differs from price charged | Critical | Flag read in one service but not another |
| Users flip between variants (refresh, login, devices) | High | Confusing; ruins experiment data |
| CDN caches one variant and serves it to everyone | High | Rollout percentage meaningless; possibly wrong prices |
| Kill switch slow or partial | High | Can't stop a bad rollout |
| Flag override available to the public | Medium | Users pick the cheaper variant |
| Old variant broken because nobody tests it any more | Medium | Both paths ship to production |
| Analytics events missing or wrong variant label | Medium | Wrong business decision |
| Flag left on/off wrongly after the experiment | Medium | See [escaped bug 06](../escaped-bugs/06-feature-flag-left-on-for-everyone.md) |

</details>

<details><summary>Test ideas</summary>

**Functional**

- Flag off: old page exactly as before (regression).
- Flag on: new page; plan names, monthly and annual prices, discount calculation, "Choose plan" leads to checkout with the same plan and price.
- Annual discount maths: for example, monthly $12.00, annual "save 20%" = $115.20 per year ($12.00 × 12 × 0.8), shown as $9.60/month.
- Checkout, confirmation, invoice and receipt email all match the variant the user saw.
- Existing subscribers see their current plan correctly on both variants.

**Bucketing and rollout**

- Same user gets the same variant on refresh, new tab, new device after login.
- Anonymous visitor who logs in: variant stays the same (or changes in a documented way).
- At 5%, a sample of IDs lands roughly 5% in the new variant (check the bucketing function with many generated IDs in a unit test; expect close to, not exactly, 5%).
- Increasing from 5% to 25% keeps the original 5% in the new variant (users don't flip back).
- Excluded regions never see the new variant.

**Negative and edge**

- Flag service unreachable: app falls back to a safe default (usually the old page), and doesn't crash.
- Flag changes while a user is mid-checkout: they complete with the price they saw (or a clear message).
- Override parameter (`?variant=new`) works in test, is ignored in production.
- Kill switch: turn flag off; within the agreed time, new visitors and refreshed pages see the old page.
- Browser with cookies blocked: bucketing still stable (or falls back to control).

**Boundary values**

| Input | Values |
|---|---|
| Rollout percentage | 0% (nobody), 1%, 5%, 100% (everybody), and the step from 5% to 25% |
| Bucket boundary | IDs whose hash lands exactly at the cut-off (bucket 4 vs 5 out of 0–99 for a 5% rule): include in a unit test |
| Annual price rounding | prices where 20% off gives a fraction of a cent (e.g. $12.99 × 12 × 0.8 = $124.704 → $124.70) |

**Security**

- Price is decided on the server from the user's bucket; the client can't send "variant=new" to get a lower price at checkout.
- Staff override requires authentication.
- Flag configuration changes are audited (who changed what, when).

**Performance**

- Flag evaluation doesn't add noticeable latency (evaluate locally from a cached rule set, not a network call per request).
- New page meets the same page-speed budget as the old one.

**Accessibility**

- New plan comparison table is a real table with headers, or an accessible list; toggles (monthly/annual) are buttons with state; prices read correctly ("$9.60 per month, billed annually").
- Automated scan plus a manual keyboard and screen reader pass on the new page.

**Compatibility**

- Both variants on supported browsers and mobile.
- CDN: `Vary` or cache keys include the variant, or the variant is decided after the cached HTML (client-side or edge logic).

**Data**

- Analytics events carry the variant and the bucketing ID; event counts per variant match the expected split.
- Subscriptions record which price version was sold, so later reports and renewals are correct.

</details>

<details><summary>What to automate, at which level, and why</summary>

| Level | What | Why |
|---|---|---|
| Unit | Bucketing function (stability, distribution, boundary IDs, ramp-up keeps existing users), price maths for both variants | Deterministic and fast |
| API | Checkout price for users in each bucket; override ignored in production config; flag-service-down fallback | The money rule must hold on the server |
| UI (Playwright) | Run the same journey with flag forced on and off (test-only override); visual check of the new page; a11y scan | Both variants must keep working until the old one is removed |
| Production checks | Synthetic monitoring of both variants; dashboards for errors and conversion per variant; kill-switch drill | Rollout safety lives in production |

Tag tests by flag state so CI runs both, and delete the old-variant tests when the old code is removed.

</details>

<details><summary>Sample test cases</summary>

| ID | Title | Setup | Steps | Expected |
|---|---|---|---|---|
| FF-01 | Old page unchanged | Flag off | Open `/pricing` | Old plans and prices |
| FF-02 | New page prices | Flag forced on (test override) | Toggle to annual | $9.60/month, $115.20 billed yearly for the $12 plan |
| FF-03 | Price consistency | User bucketed into new | Choose annual plan, go to checkout | Checkout total $115.20; invoice the same |
| FF-04 | Sticky across login | Anonymous visitor in new variant | Log in | Still new variant |
| FF-05 | Ramp-up keeps users | IDs in the 5% group | Raise to 25% | All still in new variant |
| FF-06 | Override blocked in prod config | Production-like config | Open `/pricing?variant=new` as an outsider | Bucket unchanged |
| FF-07 | Kill switch | Flag on | Turn off in flag service | Old page for new sessions within the agreed time |
| FF-08 | Flag service down | Block flag service | Open `/pricing` | Old page; no error |

</details>

<details><summary>Playwright snippet: price on the page matches the price at checkout, for both variants</summary>

Targets the made-up ShopLite Pro site in a test environment where a `ff_override` cookie forces a variant (that cookie must not work in production). The prices are the example values above.

```ts
import { test, expect } from '@playwright/test';

const variants = [
  { name: 'control', annualText: '$144.00' },
  { name: 'new_pricing', annualText: '$115.20' },
];

for (const v of variants) {
  test(`annual price matches checkout for variant ${v.name}`, async ({ page, context, baseURL }) => {
    await context.addCookies([
      { name: 'ff_override', value: `pricing_page=${v.name}`, url: baseURL ?? 'http://localhost:3000' },
    ]);

    await page.goto('/pricing');
    await page.getByRole('button', { name: /annual/i }).click();
    await expect(page.getByTestId('plan-pro-annual-total')).toHaveText(v.annualText);

    await page.getByRole('button', { name: 'Choose Pro' }).click();
    await expect(page).toHaveURL(/\/checkout/);
    await expect(page.getByTestId('checkout-total')).toHaveText(v.annualText);
  });
}
```

The control price of $144.00 is the old page charging the full $12.00 × 12 with no annual discount, an assumption made for this example.

</details>

<details><summary>What interviewers listen for</summary>

- `[0-2]`: Tests both flag states, the price maths with real numbers, and that checkout matches the page.
- `[2-4]`: Sticky bucketing (refresh, login, ramp-up), server-side price decision, override disabled in production, flag-service-down fallback, CDN caching of variants, running CI for both states.
- `[4-5]`: Rollout plan with guard metrics and a kill-switch drill, experiment integrity (analytics labels, sample split check), legal/pricing constraints, flag ownership and removal dates so flags don't pile up as tech debt.

</details>
