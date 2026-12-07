# 10 Accessibility regression blocked screen-reader users

> A checkout redesign turned "Place order" into an icon-only button with no accessible name, and screen-reader users could not find it. The end-to-end test noticed, and was "fixed" to stop noticing. Covers accessibility testing, role-based locators, automated scans and their limits. Targets `[0-2]` most.

## The bug report

ShopLite redesigned the last checkout step on **2026-11-03**. The big "Place order" text button became a round icon button (a cart with an arrow), with a tooltip on mouse hover.

- **2026-11-05**: the accessibility feedback inbox gets an email from a customer who is blind and uses a screen reader:
  > "On the last step of checkout my screen reader just says 'button' for several buttons. I can't tell which one places the order. I pressed one and it emptied my cart. I gave up and ordered somewhere else."
- **2026-11-06**: a second customer, who uses only a keyboard, says the focus outline has disappeared on the checkout page, so they cannot see which element is selected.
- Over the next week the accessibility inbox and support receive **37** similar contacts.
- The team **cannot measure** how many users were affected: analytics does not show whether someone uses a screen reader, and should not try to.

## Before you open the answers: how would testing have caught this?

1. What does a screen reader announce for a button? Where does that text come from?
2. If your Playwright test used `getByRole('button', { name: 'Place order' })`, what would have happened after the redesign?
3. What can an automated accessibility scanner find, and what can it not find?
4. Which manual checks take under five minutes and catch the most?
5. Which WCAG success criteria are involved?

<details><summary>Investigation</summary>

1. **Reproduce with a screen reader.** On macOS, turn on VoiceOver (Cmd+F5), open checkout in Safari, move through the page with VoiceOver keys. The new buttons are announced only as "button". With NVDA on Windows the result is similar.
2. **Inspect the markup.**
   ```html
   <button class="icon-btn" data-testid="place-order"><svg viewBox="0 0 24 24"><path d="M3 3h2l3 12h11"/></svg></button>
   <button class="icon-btn" data-testid="clear-cart"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
   ```
   No text inside, no `aria-label`, and the SVGs have no `<title>`. The buttons have no **accessible name**, which is the text assistive technology reads out. The tooltip appears only on mouse hover.
3. **Check focus.** The new stylesheet has `.icon-btn:focus { outline: none; }`. Keyboard focus is invisible.
4. **Check the test history.** The PR that shipped the redesign also changed the checkout test:
   ```diff
   - await page.getByRole('button', { name: 'Place order' }).click();
   + await page.getByTestId('place-order').click();
   ```
   The commit message says "make locator less brittle". The role-based locator had failed because the button no longer had the name "Place order", which was exactly the bug.

</details>

<details><summary>Root cause</summary>

- The redesign removed the visible text, which was also the button's accessible name, and did not add one back (for example `aria-label="Place order"`, or visually hidden text).
- The focus outline was removed for visual reasons, with no replacement focus style.
- The failing role-based locator was treated as a test problem, not as a product problem. Changing it to a test ID removed the only automated check that the button had the right name.
- Accessibility was not part of the design review or the definition of done for UI changes.

This breaks WCAG 2.x success criteria **4.1.2 Name, Role, Value** (level A: controls need an accessible name) and **2.4.7 Focus Visible** (level AA).

</details>

<details><summary>Why tests missed it</summary>

- **The test caught it, then was changed to stop catching it.** A role-and-name locator is a small accessibility check by itself: if the user can't find the button by name, neither can the test.
- **No automated accessibility scan** ran in CI, so the missing name was never reported.
- **No manual keyboard or screen-reader check** was in the test plan for the redesign.
- **Visual review only.** Designers and testers checked the new look with a mouse.

</details>

<details><summary>The test(s) that would have caught it</summary>

**1. Keep role-based locators, and test with the keyboard.** Targets the scenario app.

```ts
import { test, expect } from '@playwright/test';

test('a keyboard user can find and press Place order', async ({ page }) => {
  await page.goto('/checkout/review');
  const placeOrder = page.getByRole('button', { name: 'Place order' });
  await expect(placeOrder).toBeVisible();

  // Tab through the page until Place order has focus (or give up after 30 steps).
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press('Tab');
    if (await placeOrder.evaluate((el) => el === document.activeElement)) break;
  }
  await expect(placeOrder).toBeFocused();

  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Order confirmed' })).toBeVisible();
});
```

**2. Automated scan with axe.** `@axe-core/playwright` runs the axe-core rule set on the page. Its `button-name` rule reports buttons with no accessible name.

```ts
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('checkout review page has no detectable WCAG A/AA violations', async ({ page }) => {
  await page.goto('/checkout/review');
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);
});
```

Automated scanners only find part of accessibility problems. For example, axe cannot judge whether a name is *meaningful* or whether focus order makes sense, and checking visible focus usually needs a human. So scans are a floor, not a finish line.

**3. Five-minute manual checklist for UI changes:**

- Tab through the whole flow. Can you see focus at every step? Can you finish without a mouse?
- Turn on a screen reader (VoiceOver or NVDA) and move through the changed page. Does every control say what it does?
- Zoom to 200%. Does anything overlap or disappear?

**4. Review rule:** a PR that changes a `getByRole` locator to a test ID needs a sentence explaining why the role or name changed.

</details>

<details><summary>Postmortem</summary>

### Postmortem: Place order button unusable with a screen reader

**Date of incident:** 2026-11-03 to 2026-11-07  
**Status:** Final  
**Severity:** SEV2 (checkout blocked for users of assistive technology)  
**Author role:** QA engineer, web checkout

#### Summary

A checkout redesign replaced text buttons with icon-only buttons that had no accessible name and removed the focus outline. Screen-reader and keyboard users could not reliably place orders for four days. Names and a visible focus style were added; axe scans and keyboard tests now run in CI.

#### User impact

- Screen-reader users heard only "button" for the order and clear-cart buttons; at least one emptied their cart by mistake.
- Keyboard-only users could not see focus on the checkout page.
- 37 contacts received. The real number affected is unknown, because analytics does not identify assistive technology users.

#### Detection

A customer email to the accessibility inbox, two days after release.

#### Timeline

| Time (UTC) | Event |
|---|---|
| 2026-11-02 15:00 | Redesign PR merged, including the locator change in the checkout test |
| 2026-11-03 09:00 | Redesign released |
| 2026-11-05 08:40 | First customer email about unlabelled buttons |
| 2026-11-05 13:00 | QA engineer reproduces with VoiceOver and NVDA |
| 2026-11-05 17:00 | Hot-fix: `aria-label` on icon buttons; focus outline restored |
| 2026-11-07 12:00 | Visible text added back next to the icon after design review |
| 2026-11-12 10:00 | axe scan and keyboard tests added to CI for checkout pages |

#### Root cause

Removing visible text removed the buttons' accessible names, and no replacement was added. The focus style was removed. The one automated check that noticed (a role-based locator) was rewritten to a test ID in the same PR.

#### Why testing missed it

- The failing role-based locator was "fixed" instead of investigated.
- No automated accessibility scan in CI.
- No keyboard or screen-reader check in the test plan.

#### What went well

- The accessibility inbox existed and was monitored.
- The hot-fix was small and shipped the same day.

#### What went poorly

- A failing test was changed to pass without asking why it failed.
- Design review did not include accessibility.
- Users who rely on assistive technology found the bug for us.

#### Action items

| # | Action | Type | Owner role | Priority |
|---|---|---|---|---|
| 1 | axe scan (`wcag2a`, `wcag2aa`) on all checkout and account pages in CI | Test gap | SDET | P1 |
| 2 | Keyboard-only end-to-end test for checkout | Test gap | QA engineer | P1 |
| 3 | Locator guideline: prefer `getByRole` with name; changing one to a test ID needs a reason in the PR | Process | QA lead | P1 |
| 4 | Lint rule (for example an ESLint accessibility plugin) to flag icon-only buttons without a label | Tooling | Frontend lead | P2 |
| 5 | Accessibility checklist in design review and definition of done | Process | Design lead | P2 |
| 6 | Manual screen-reader pass before release of any checkout UI change | Process | QA engineer | P2 |

#### Lessons for the wider team

If a test can't find a button by its name, a screen-reader user can't either. Treat that failure as a product bug first.

</details>

<details><summary>What interviewers listen for</summary>

- `[0-2]`: You test with the keyboard and know a screen reader reads the accessible name. You prefer `getByRole` with a name and know why.
- `[2-4]`: You add axe scans in CI, say clearly that automated scans find only part of the problems, and keep a short manual checklist. You treat a broken role locator as a signal, not brittleness.
- `[4-5]`: You put accessibility into design review and definition of done, add lint and review rules, cite the WCAG criteria involved, and note that you can't measure affected users from analytics, so you rely on prevention and on feedback channels.

</details>
