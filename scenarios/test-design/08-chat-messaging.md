# 08 How would you test a chat / messaging feature?

> Test design for real-time one-to-one and group chat: delivery, ordering, offline behaviour, read receipts and multi-device sync. Targets `[2-4]` and `[4-5]` most.

## The prompt

> "ShopLite is adding chat between buyers and sellers. Messages should appear in real time, work across the web and mobile apps, show 'sent', 'delivered' and 'read' ticks, and messages typed while offline should send when the connection comes back. How would you test it?"

## Clarifying questions to ask

1. What transport: WebSocket (a long-lived two-way connection), server-sent events, or polling? What happens when it drops?
2. Is order guaranteed per conversation? Ordered by the sender's clock or by the server's?
3. What counts as "delivered": reached the server, or reached the recipient's device?
4. Offline: are unsent messages kept after the app is closed? How long are they retried?
5. One user, several devices: do all devices get all messages and read states?
6. Group chats: maximum members? What happens when someone leaves or is removed?
7. Message size limit? Attachments, links with previews, emoji?
8. Edit and delete: for me only or for everyone? Time limit?
9. Moderation: blocked users, reporting, profanity filters?
10. Push notifications when the app is in the background?

<details><summary>Risk map</summary>

| Risk | Impact | Notes |
|---|---|---|
| Messages lost (sent offline, never delivered, no error shown) | Critical | User thinks they replied |
| Duplicate messages after reconnect or retry | High | Retry without a client message ID |
| Wrong order | High | Device clocks differ; parallel sends |
| Message shown to the wrong person or conversation | Critical | Privacy breach |
| Read receipts wrong or leaking | Medium | Trust and privacy |
| Connection storms on reconnect (all clients reconnect at once after an outage) | High | Server overload |
| XSS through message content or link previews | Critical | Messages are user-generated HTML risks |

</details>

<details><summary>Test ideas</summary>

**Functional**

- A sends to B; B sees it without refreshing; ticks go sent, then delivered, then read when B opens the chat.
- B replies; conversation shows both in order.
- Same user on web and phone: message sent on one appears on the other; reading on one clears unread on both.
- Unread counter on the conversation list.
- Edit and delete (for everyone) reach the other side.
- History loads when scrolling up (pagination); no gaps or duplicates.

**Negative and edge**

- A goes offline, sends 3 messages, comes back: all 3 delivered once, in order, with "pending" shown while offline.
- A closes the app while offline, reopens later online: pending messages still sent (if required).
- Connection drops during a send: no duplicate after the retry.
- B is offline for an hour: on reconnect B gets everything that was missed, in order.
- A and B send at the same moment: both see the same final order.
- Device clock set 10 minutes wrong: order still correct (server ordering).
- Blocked user tries to message: refused, and no hint about the block (as specified).
- User removed from a group no longer receives messages and can't read new ones.
- Message with only spaces; only emoji; right-to-left text; very long word without spaces (layout).

**Boundary values** (example: max 2,000 characters, max group size 50)

| Input | Values |
|---|---|
| Message length | 0 (send disabled), 1, 2,000 (accepted), 2,001 (blocked with counter) |
| Emoji and multi-byte characters near the limit | 2,000 characters where some are emoji: does the limit count characters, UTF-16 units or bytes? (A single emoji can be 2 UTF-16 units.) |
| Group members | 49, 50 (OK), 51 (refused) |
| Offline duration | 1 s, 5 min, longer than the server's reconnect/session timeout |

**Security**

- Message content is escaped; `<script>` and `javascript:` links don't run.
- Link previews are fetched by the server safely (no internal-network fetches: SSRF, server-side request forgery).
- A user can't subscribe to another conversation's channel by changing the conversation ID.
- Authentication on the WebSocket connection, not only on page load; expired token closes the socket.
- Rate limit on sends (spam).

**Performance**

- Delivery latency between two clients under normal load (agree a target).
- Many concurrent connections in a staging environment; memory per connection.
- Reconnect storm: all clients reconnect after a server restart; backoff with jitter (random delay) spreads them out.
- Very long history (10,000 messages) scrolls smoothly.

**Accessibility**

- New messages announced politely (a live region) without stealing focus.
- Message list navigable by keyboard; ticks have text alternatives ("Read"), not only colour or icons.

**Compatibility**

- Web browsers, iOS and Android apps, mixed versions (old app talking to new app).
- Background and foreground switching on mobile; battery saver modes.
- Corporate networks that block WebSockets: fallback works.

**Data**

- Messages stored once per message ID; server timestamps in UTC.
- Deleted messages really removed (or flagged) as the privacy policy says.

</details>

<details><summary>What to automate, at which level, and why</summary>

| Level | What | Why |
|---|---|---|
| Unit | Ordering logic, pending queue, de-duplication by client message ID, retry backoff | Deterministic logic with many edge cases |
| API / protocol | Send via a WebSocket client in tests: auth, wrong conversation, rate limits, reconnect and catch-up | Fast, no browser needed |
| UI (Playwright) | Two browser contexts (two users) for real-time delivery, offline send via `context.setOffline`, read receipts | Playwright can drive two users in one test |
| Mobile (Appium or platform tools) | Background/foreground, push notifications, app killed while offline | Device behaviour |
| Load | Concurrent connections and reconnect storm, staging only | Only visible at scale |

</details>

<details><summary>Sample test cases</summary>

| ID | Title | Steps | Expected |
|---|---|---|---|
| CH-01 | Real-time delivery | A and B in the same chat; A sends "hi" | B sees "hi" without refresh; A sees delivered tick |
| CH-02 | Read receipt | B opens the chat | A's tick changes to read |
| CH-03 | Offline send | A goes offline, sends "1", "2", "3", goes online | B gets 1, 2, 3 once each, in order |
| CH-04 | No duplicate on retry | Drop connection right after A sends | B sees the message exactly once |
| CH-05 | Multi-device | A logged in on web and phone; A sends on web | Message appears on A's phone in the sent position |
| CH-06 | Length boundary | Type 2,001 characters | Send disabled; counter shows the limit |
| CH-07 | XSS | Send `<img src=x onerror=alert(1)>` | Shown as text; no script runs on B's side |
| CH-08 | Removed member | Remove C from group; A sends | C does not receive it; C's API calls for new messages are refused |

</details>

<details><summary>Playwright snippet: offline messages are delivered once, in order</summary>

Targets the made-up ShopLite chat. `buyer.json` and `seller.json` are saved login states (`storageState`) created in a setup project.

```ts
import { test, expect } from '@playwright/test';

test('messages sent while offline arrive once and in order', async ({ browser }) => {
  const buyerContext = await browser.newContext({ storageState: 'playwright/.auth/buyer.json' });
  const sellerContext = await browser.newContext({ storageState: 'playwright/.auth/seller.json' });
  const buyer = await buyerContext.newPage();
  const seller = await sellerContext.newPage();

  await buyer.goto('/chat/conv_test_1');
  await seller.goto('/chat/conv_test_1');

  await buyerContext.setOffline(true);
  const composer = buyer.getByRole('textbox', { name: 'Message' });
  for (const text of ['offline 1', 'offline 2', 'offline 3']) {
    await composer.fill(text);
    await composer.press('Enter');
  }
  await expect(buyer.getByText('Waiting for connection')).toBeVisible();

  await buyerContext.setOffline(false);

  const received = seller.getByTestId('message-text').filter({ hasText: /^offline \d$/ });
  await expect(received).toHaveText(['offline 1', 'offline 2', 'offline 3']);

  await buyerContext.close();
  await sellerContext.close();
});
```

`toHaveText` with an array checks both count and order, so a duplicate or swapped message fails the test. `setOffline` emulates network loss for the browser context; it is not the same as a flaky mobile network, so keep device testing for that.

</details>

<details><summary>What interviewers listen for</summary>

- `[0-2]`: Send, receive, ticks, offline send, length limits, special characters, two users in the test.
- `[2-4]`: De-duplication by client message ID, server-side ordering, reconnect catch-up, auth on the socket, two browser contexts and `setOffline` in Playwright.
- `[4-5]`: Delivery guarantees as an explicit design question (at-least-once plus de-duplication), reconnect storms and backoff, mixed client versions, privacy of deletes, and production metrics (delivery latency, failed sends) as part of the test strategy.

</details>
