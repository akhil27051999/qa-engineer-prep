# 10 How would you test a notification and email system?

> Test design for a service that sends emails, push notifications and in-app messages: triggers, templates, preferences, delivery, retries and unsubscribes. Targets `[2-4]` most.

## The prompt

> "ShopLite has a `notify-service`. Other services publish events like 'order shipped' or 'password changed', and `notify-service` sends an email, a push notification or an in-app message based on the user's preferences. Marketing can also send campaigns. How would you test it?"

## Clarifying questions to ask

1. Which events trigger which channels? Is there a table we can treat as the spec?
2. Which messages are transactional (always sent, like password changes) and which are marketing (need consent and an unsubscribe link)?
3. Who sends the email: our own server or an email provider? What does the provider's sandbox give us?
4. How are templates built and localised? Who edits them (developers or marketing)?
5. Retry policy when the provider fails? What stops the same event sending twice?
6. Quiet hours or batching (for example "no push between 22:00 and 08:00 in the user's timezone")?
7. Rate limits per user (no 50 emails in a minute)?
8. How do bounces and spam complaints feed back (stop sending to bad addresses)?
9. Which email clients matter most to our users?
10. How do we capture outgoing mail in test environments so real customers never get test emails?

<details><summary>Risk map</summary>

| Risk | Impact | Notes |
|---|---|---|
| Test or bulk emails sent to real customers | Critical | Reputational, legal |
| Duplicate notifications (retries, event replay) | High | Annoying; for some messages (payment) alarming |
| Wrong recipient or another user's data in the template | Critical | Privacy breach |
| Marketing sent without consent, or unsubscribe link broken | High | Legal risk in many regions |
| Security message suppressed by preferences | High | "Password changed" must always arrive |
| Broken template (missing variable shows `{{firstName}}`) | Medium | Looks unprofessional |
| Links point to the wrong environment | High | See [escaped bug 09](../escaped-bugs/09-email-links-point-to-staging.md) |
| Provider outage loses messages | Medium | Need retry and a dead-letter queue (a holding place for messages that failed every retry) |

</details>

<details><summary>Test ideas</summary>

**Functional**

- Each event in the trigger table produces the right channels and template.
- Preferences: user turns off marketing email; transactional email still arrives.
- Template variables filled correctly: name, order number, items, totals, tracking link.
- Localisation: language and date/number formats per user locale; fallback language when a translation is missing.
- Unsubscribe link: one click works without login (as required), the preference updates, and no further campaigns are sent.
- In-app messages appear and can be marked read.

**Negative and edge**

- Same event delivered twice by the queue: only one email (de-duplication by event ID).
- Provider returns an error, then succeeds on retry: one email, not two.
- Provider down for an hour: messages retried with backoff; after the retry limit they go to the dead-letter queue and an alert fires.
- User has no email address, an invalid one, or a bounced one.
- Variable missing or null (no first name): template uses a fallback ("Hi there").
- Names with HTML (`<b>Ana</b>`) or very long names: escaped and wrapped.
- User deletes their account between event and send: nothing sent.
- Device token for push expired or app uninstalled.

**Boundary values** (example rules: max 5 marketing emails per user per week, quiet hours 22:00–08:00 local)

| Input | Values |
|---|---|
| Weekly cap | 5th campaign sent, 6th suppressed |
| Quiet hours | push at 21:59 (sent), 22:00 (held), 07:59 (held), 08:00 (sent) in the user's timezone |
| Retry limit (say 5) | fails 4 times then succeeds (sent once); fails 5 times (dead-letter, alert) |
| Subject length | Long subjects truncated by clients; check the first 40–50 characters carry the meaning |

**Security**

- Template rendering escapes user data (no HTML injection into emails).
- Emails contain no secrets beyond what's needed (no full card numbers, no passwords).
- Links are HTTPS and point to the production domain from config.
- Unsubscribe and "view in browser" links can't be changed to act on another user (signed tokens).
- Email authentication records (SPF, DKIM, DMARC) are set up for the sending domain so mail isn't spoofed or sent to spam.

**Performance**

- Campaign to a large list in staging with the provider stubbed: throughput, no starvation of transactional messages (separate queues or priorities).
- Time from event to delivery for transactional messages (agree a target).

**Accessibility**

- Emails have real text (not one big image), alt text on images, a logical reading order, sufficient colour contrast, and a plain-text version.
- Push and in-app text makes sense without colour or icons.

**Compatibility**

- Rendering in the main email clients your users use (desktop, web and mobile), light and dark mode. Tools that render screenshots across clients help; check their terms first.
- Push on iOS and Android, app in foreground and background.

**Data**

- Notification log: one row per send with status (queued, sent, delivered, bounced) and the event ID.
- Consent records stored with time and source.

</details>

<details><summary>What to automate, at which level, and why</summary>

| Level | What | Why |
|---|---|---|
| Unit | Routing rules (event → channels by preference), quiet-hours maths, template rendering with missing/escaped variables | Pure logic, many combinations |
| Integration | Publish an event to the queue in a test environment, read the result from a mail catcher (a fake SMTP server that stores mail and has an API) | Proves the pipeline without real inboxes |
| API | Preferences endpoints, unsubscribe token, de-duplication by event ID | Server-side rules |
| UI (Playwright) | Open the captured email HTML in a page; check links and visible text; one a11y scan | Cheap way to check rendered content |
| Manual | Real clients and dark mode, before big template changes | Rendering varies by client |

Guardrail worth suggesting: in non-production environments, the email provider is configured to deliver only to an allow-list of test domains, so a bug can't email real customers.

</details>

<details><summary>Sample test cases</summary>

| ID | Title | Steps | Expected |
|---|---|---|---|
| NT-01 | Order shipped email | Publish `order.shipped` for order `o_5001` | One email to the buyer with order number and tracking link |
| NT-02 | Duplicate event | Publish the same event ID twice | One email |
| NT-03 | Marketing opt-out | Turn off marketing; send a campaign | No campaign email; `password.changed` still sent |
| NT-04 | Missing first name | User without first name; trigger email | "Hi there," not "Hi {{firstName}}," or "Hi null," |
| NT-05 | Quiet hours boundary | User in `Europe/Berlin`; event at 22:00 local | Push held until 08:00 local |
| NT-06 | Retry then success | Provider stub fails 4 times then succeeds | Exactly one email delivered |
| NT-07 | Unsubscribe token tampering | Change the user ID inside the unsubscribe link | Rejected; other user's preference unchanged |
| NT-08 | Link environment | Trigger any email in staging and prod-like config | All links start with the configured base URL |

</details>

<details><summary>Playwright snippet: rendered email has correct links and no unfilled variables</summary>

Targets a test environment where `notify-service` sends to a mail catcher. The mail catcher URL and its JSON shape are assumptions; `EXPECTED_BASE_URL` is the site URL that environment should use.

```ts
import { test, expect } from '@playwright/test';

const MAIL_API = process.env.MAIL_API ?? 'http://localhost:8025/api/messages';
const EXPECTED_BASE_URL = process.env.EXPECTED_BASE_URL ?? 'https://shoplite.example.com';

test('order shipped email renders with real values and correct links', async ({ page, request }) => {
  await request.post('/test-support/events', {
    data: { type: 'order.shipped', eventId: `evt-${Date.now()}`, orderId: 'o_5001' },
  });

  let html = '';
  await expect
    .poll(async () => {
      const res = await request.get(MAIL_API);
      const body = (await res.json()) as { messages: { subject: string; html: string }[] };
      html = body.messages.find((m) => m.subject.includes('o_5001'))?.html ?? '';
      return html.length;
    }, { timeout: 30_000 })
    .toBeGreaterThan(0);

  await page.setContent(html);

  await expect(page.locator('body')).not.toContainText('{{');
  await expect(page.locator('body')).not.toContainText('undefined');

  const hrefs = await page.locator('a[href]').evaluateAll((links) =>
    links.map((a) => a.getAttribute('href') ?? ''),
  );
  expect(hrefs.length).toBeGreaterThan(0);
  for (const href of hrefs.filter((h) => h.startsWith('http'))) {
    expect(href.startsWith(EXPECTED_BASE_URL), `unexpected link: ${href}`).toBeTruthy();
  }
});
```

`/test-support/events` is an assumed test-only endpoint that publishes an event. If the email includes third-party links (social icons, provider tracking), allow-list those hosts explicitly.

</details>

<details><summary>What interviewers listen for</summary>

- `[0-2]`: Each trigger sends the right message, preferences and unsubscribe, template variables, localisation, email links.
- `[2-4]`: Duplicate events and retries, mail catcher for automation, dead-letter handling, quiet hours with timezone boundaries, escaping in templates, transactional vs marketing rules.
- `[4-5]`: Guardrails so test environments can't email real people, separate priorities for transactional and bulk, deliverability (SPF/DKIM/DMARC, bounce handling), consent records, and production metrics (send failures, bounce and complaint rates) with alerts.

</details>
