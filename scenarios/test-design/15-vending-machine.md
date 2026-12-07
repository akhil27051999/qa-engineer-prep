# 15 How would you test a vending machine? (and the elevator variant)

> The classic open-ended puzzle prompt. There's no app to look at, so the interviewer is checking how you structure your thinking: users, states, inputs, failures and safety. Targets `[0-2]` most, with senior depth at the end.

## The prompt

> "Forget software for a minute. How would you test a vending machine?"

Variant you may get instead: "How would you test an elevator?" (see the section at the end).

The worst answer is a list of 40 random tests. The best answer starts with questions, then gives a structure, then picks the most important tests and explains why.

## Clarifying questions to ask

1. Who are the users: customers, the person who restocks it, the technician, the owner who collects the money?
2. What does it sell (drinks, snacks, hot food)? Fixed slots or a spiral per product?
3. Payment: coins, notes, cards, contactless, phone? Does it give change?
4. Is it connected to the internet (remote stock reports, price updates, card payments)?
5. Where is it: indoors, outdoors (heat, cold, rain), a hospital, a school?
6. Which coins and notes does it accept? Which currency?
7. Is this a new design (test everything) or a firmware update to an existing machine (focus on what changed)?
8. Accessibility requirements (height of buttons, screen readers, braille)?
9. What are the most expensive failures for the owner: lost money, lost stock, injury?

<details><summary>Risk map</summary>

| Risk | Who is hurt | Impact |
|---|---|---|
| Customer pays, no product | Customer, brand | High: the most common complaint |
| Wrong change or keeps money | Customer | High |
| Product given without payment | Owner | High |
| Injury (hands caught in the flap, machine tips over, electrical) | Anyone | Critical |
| Food safety (fridge temperature fails) | Customer | Critical |
| Card data stolen (card reader tampered with) | Customer | Critical |
| Machine unusable by wheelchair users or blind users | Customer | High |
| Stock report wrong, so slots run empty | Owner | Medium |

Lead with this in the interview: "I'd start with money, safety and 'paid but no product', because those cost the most."

</details>

<details><summary>Test ideas</summary>

**Model the states first.** Drawing a simple state diagram on the whiteboard impresses more than any single test:

```
 Idle ──insert money──▶ Has credit ──select item──▶ Dispensing ──item drops──▶ Giving change ──▶ Idle
   ▲                        │                          │
   │                   cancel / timeout           item stuck
   └──── refund ◀───────────┘                          └──▶ Refund or retry ──▶ Idle
```

Then test every arrow, and every "impossible" arrow (select item in Idle, insert money while Dispensing).

**Functional**

- Exact money, then select an in-stock item: item dispensed, no change.
- More money than the price: correct change.
- Card payment: correct amount charged, receipt if offered.
- Cancel after inserting money: full refund.
- Restocker: open, refill, set prices, close; new prices shown.

**Negative and edge**

- Select an empty slot: message, money kept as credit or refunded.
- Not enough money: shows how much more is needed.
- Fake, foreign or bent coins; notes inserted the wrong way; torn notes.
- Machine can't make change (out of coins): warns before accepting a large note ("exact change only").
- Item gets stuck: sensor detects no drop and refunds or retries.
- Power cut in the middle of a sale: on restart, credit is refunded or kept, never lost silently.
- Network down: cash still works; card payments are refused or stored as agreed.
- Two buttons pressed at once; button held down.
- Customer walks away with credit left: timeout behaviour.

**Boundary values** (example: item costs $1.50; machine accepts up to a $5 note; max credit $10.00)

| Input | Values |
|---|---|
| Money inserted for a $1.50 item | $1.45 (not enough), $1.50 (exact), $1.55 ($0.05 change), $5.00 ($3.50 change) |
| Max credit | $9.95, $10.00, $10.05 (rejected/returned) |
| Change available | Exactly enough coins for $3.50, one coin short |
| Last item in slot | 1 left (sold), 0 left (shows sold out) |
| Fridge temperature (e.g. must stay at or below 5 °C) | 5 °C OK, 6 °C triggers a warning and stops sales of chilled items (if that's the rule) |

**Security**

- Can't get free items by pressing buttons in a special order or forcing the flap.
- Service mode needs a key or PIN.
- Card reader is tamper-evident and certified; no card data stored in the machine.
- Cash box locked; remote price changes authenticated.

**Performance**

- Time from payment to item dropping; time to give change; card authorisation time on a weak mobile network.
- Many sales in a row (busy break time) without jams or overheating.

**Accessibility (usability)**

- Buttons and slot within reach from a wheelchair; collection tray reachable without bending deeply.
- Tactile buttons or braille labels, audio feedback, high-contrast display, display readable in sunlight.
- Language options; prices clearly shown before payment.

**Compatibility and environment**

- All coin and note types of the currency, including new and old designs.
- Heat, cold, humidity, being moved, uneven floor (tipping risk).
- Different products: tall bottles, cans, thin bags all drop correctly.

**Data**

- Sales and stock reports match the physical stock and the cash box after a day of use (reconciliation).
- Audit log of service-mode access and price changes.

</details>

<details><summary>What to automate, at which level, and why</summary>

The interviewer may ask this to see if you can map a physical product to test levels:

| Level | What | Why |
|---|---|---|
| Unit | Change calculation, credit and timeout rules, state machine transitions | Pure firmware logic; every boundary is cheap |
| Integration / hardware-in-the-loop | Firmware with simulated coin acceptor, motors and sensors | Tests stuck items, power cuts and sensor failures safely and repeatedly |
| API | Remote management (stock reports, price updates, card payment service) | Same as any backend |
| UI | The display/touchscreen flows, if it has one (could be a web app driven by Playwright in a kiosk browser) | Common in modern machines |
| Manual / field test | Real coins, real products, real weather, real users with disabilities | Physical behaviour can't be fully simulated |

</details>

<details><summary>Sample test cases</summary>

| ID | Title | Steps | Expected |
|---|---|---|---|
| VM-01 | Exact money | Insert $1.50, select A1 ($1.50) | A1 dispensed; no change |
| VM-02 | Change | Insert $5.00, select A1 | A1 dispensed; $3.50 returned |
| VM-03 | Not enough | Insert $1.45, select A1 | "Insert $0.05 more"; nothing dispensed |
| VM-04 | Sold out | A2 empty; insert $2.00, select A2 | "Sold out"; credit kept for another choice or refunded |
| VM-05 | Cancel | Insert $2.00, press cancel | $2.00 returned |
| VM-06 | Stuck item | Simulate drop sensor not triggered | Refund of $1.50 or retry, logged as a fault |
| VM-07 | Power cut | Insert $2.00, cut power, restore | Credit restored or refunded; event logged |
| VM-08 | Can't make change | Coin tubes empty; insert $5.00 note | Note rejected or "Exact change only" shown before acceptance |

</details>

<details><summary>Playwright snippet: change calculation on the touchscreen UI</summary>

Many modern machines run their touchscreen as a web app in a kiosk browser. This targets a made-up `VendLite` kiosk UI running locally with a simulated coin acceptor exposed by a test-only endpoint `/sim/insert-coin`.

```ts
import { test, expect } from '@playwright/test';

test('inserting $5.00 for a $1.50 item returns $3.50 change', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.getByTestId('credit')).toHaveText('$0.00');

  await request.post('/sim/insert-coin', { data: { valueCents: 500, type: 'note' } });
  await expect(page.getByTestId('credit')).toHaveText('$5.00');

  await page.getByRole('button', { name: 'A1 Sparkling Water $1.50' }).click();

  await expect(page.getByRole('status')).toHaveText(/take your item/i);
  await expect(page.getByTestId('change-returned')).toHaveText('$3.50');
  await expect(page.getByTestId('credit')).toHaveText('$0.00');
});
```

In a puzzle interview you would describe this, not write it. Showing that you know where automation fits in a physical product is the point.

</details>

<details><summary>Variant: how would you test an elevator?</summary>

Same structure, different risks. Lead with safety.

**Clarifying questions:** How many floors and cars? Passenger or freight? Weight limit? Building type (hospital, office, home)? Fire mode and emergency rules? Who maintains it? Is the controller software being changed, or is this a new install?

**Top risks:** doors closing on people, moving with doors open, overload, people trapped with no way to call for help, wrong floor, fire mode not working.

**Test ideas, short version:**

- **States:** idle, moving up, moving down, doors opening, open, closing; every arrow, and that "moving with doors open" is impossible.
- **Functional:** call from each floor up and down; select floors inside; several calls at once served in a sensible order (the scheduling algorithm).
- **Negative and edge:** press every button at once; call from the floor it's already on; obstruct the door sensor (doors reopen); power cut (stops safely, emergency light, alarm works); emergency phone connects.
- **Boundaries** (example: 8 persons, 630 kg limit; floors 0–10): load of 629 kg, 630 kg, 631 kg (overload alarm, won't move); call from floor 0 and floor 10; requests for floor −1 or 11 impossible.
- **Accessibility:** braille buttons, audio floor announcements, button height, door open time long enough for wheelchair users, visual and audible signals.
- **Performance:** average wait time at morning rush in an office (scheduler), time between floors.
- **Security:** restricted floors need a key card.
- **Fire mode:** all cars return to the agreed floor and open, then stay out of normal service.

**Automation angle:** the scheduler and state machine are unit-tested in simulation (many passengers, random calls, measuring wait times); door safety and load are tested on hardware and certified by inspectors.

</details>

<details><summary>What interviewers listen for</summary>

- `[0-2]`: Asks who the users are before listing tests; groups ideas (functional, negative, boundaries, usability, safety); gives concrete boundary values ($1.45, $1.50, $1.55); remembers people with disabilities.
- `[2-4]`: Draws the state machine and tests transitions, including impossible ones; separates firmware logic (unit), hardware simulation and field testing; covers power cuts and network loss.
- `[4-5]`: Prioritises by risk and cost to the owner, asks whether this is a new design or a change (and scopes regression), mentions certification and regulation, field data (fault logs, refund rates) to guide testing, and how they'd split work across a team.

</details>
