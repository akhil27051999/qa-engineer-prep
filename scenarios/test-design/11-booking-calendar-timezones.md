# 11 How would you test a date picker / booking calendar across timezones?

> Test design for booking time slots when the business and the customer are in different timezones: DST changes, date boundaries, availability and double booking. Targets `[2-4]` most.

## The prompt

> "StudioLite runs fitness classes in London. Customers book online from anywhere, including people who'll travel to London. The booking page shows a calendar, available slots, and a confirmation email with a calendar invite. How would you test it?"

## Clarifying questions to ask

1. Which timezone are slots shown in: the studio's (London) or the customer's device? Is the timezone written next to the time?
2. How are times stored: UTC plus the studio's IANA timezone name (for example `Europe/London`), or local time only?
3. How far ahead can people book, and how late (cut-off before the class)?
4. Cancellation window: "up to 24 hours before" measured in which clock?
5. What happens to bookings when a class is moved or the studio changes hours?
6. Can two people book the last spot at the same time?
7. Does the calendar invite (an `.ics` file) carry the timezone?
8. Which locales: date formats, first day of the week (Monday vs Sunday)?
9. Any recurring classes ("every Monday 07:00")? Do they stay at 07:00 local across DST changes?

Key terms: **UTC** is the global reference time with no daylight saving. **DST** (daylight saving time) moves local clocks forward in spring and back in autumn, on different dates in different countries. An **IANA timezone** name like `Europe/London` carries all of a region's offset rules; a fixed offset like `+01:00` does not.

<details><summary>Risk map</summary>

| Risk | Impact | Notes |
|---|---|---|
| Customer sees the wrong time and misses the class | High | Shown in device time without a label, or shifted by DST |
| Recurring class moves by an hour after a DST change | High | Stored as a fixed UTC time instead of local time + zone |
| Slots on DST change days missing, doubled or wrong | Medium | 23-hour and 25-hour days |
| Double booking of the last spot | High | Concurrency |
| Date shifts by one day near midnight | High | A UTC date shown as a local date |
| Cancellation window computed wrong | Medium | Refund disputes |
| Calendar invite in the wrong time | High | People trust their calendar more than the page |

</details>

<details><summary>Test ideas</summary>

**Functional**

- Book a slot; confirmation page, email, `.ics` invite and "My bookings" all show the same time with the timezone.
- Calendar navigation: next/previous month, today highlighted, past days disabled.
- Fully booked class shows as unavailable; spot count decreases after a booking.
- Cancel within and outside the window.

**Negative and edge**

- Device timezone different from London: `America/New_York`, `Asia/Kolkata` (UTC+5:30, a half-hour offset), `Asia/Kathmandu` (UTC+5:45), `Pacific/Auckland` (ahead of UTC, so "today" can differ from London's), `Pacific/Kiritimati` (UTC+14).
- Device clock wrong by a day.
- User changes timezone between viewing and booking (travel).
- Class at 23:30 London time viewed from a zone where it is already the next day.
- Leap day: 29 February exists in 2028, not in 2026 or 2027.
- Year boundary: 31 December to 1 January.
- Week starting on Monday vs Sunday per locale.

**Boundary values: DST dates in 2026**

| Event | Date and local time | What to test |
|---|---|---|
| US clocks go forward | 8 March 2026, 02:00 → 03:00 in `America/New_York` | New York and London are 4 hours apart (not 5) from 8 to 28 March |
| UK/EU clocks go forward | 29 March 2026, 01:00 → 02:00 in `Europe/London` | 01:30 London local does not exist that night; a 01:30 slot must not be offered or must be handled |
| UK/EU clocks go back | 25 October 2026, 02:00 → 01:00 in `Europe/London` | 01:30 London happens twice; a slot then is ambiguous |
| US clocks go back | 1 November 2026 | NY and London 4 hours apart again from 25 October to 31 October |

Worked example: a class at 09:00 London time.

| Class date | London offset | New York offset | Time shown to a New York viewer |
|---|---|---|---|
| 2 March 2026 | UTC+0 (GMT) | UTC−5 (EST) | 04:00 |
| 16 March 2026 | UTC+0 (GMT) | UTC−4 (EDT) | 05:00 |
| 30 March 2026 | UTC+1 (BST) | UTC−4 (EDT) | 04:00 |

If the app adds a fixed "−5 hours", the 16 March booking is shown an hour early. This is exactly the bug a good test finds.

**Other boundaries** (example rules: book up to 30 days ahead, cut-off 60 minutes before, cancel up to 24 hours before)

| Rule | Values |
|---|---|
| Booking horizon | day 30 (bookable), day 31 (not) |
| Cut-off | 61 min before (bookable), 60 min (agree inclusive or not), 59 min (closed) |
| Cancel window | 24 h 1 min before (refund), 23 h 59 min (no refund); also across a DST change, where 24 hours and "same time tomorrow" differ by an hour |

**Security**

- Booking IDs not guessable; can't cancel another person's booking.
- Server ignores client-sent price or slot capacity.
- Rate limit on bookings (bots grabbing all spots).

**Performance**

- Availability for a month loads quickly with many classes.
- Booking a popular class the moment booking opens: many requests at once, no overbooking.

**Accessibility**

- Date picker usable by keyboard (arrow keys between days, Enter to choose) and by screen reader (each day has a full accessible name like "Monday 16 March 2026, 3 slots").
- A typed date input as an alternative to the grid.
- Disabled days are announced as unavailable, not only greyed out.

**Compatibility**

- Native `<input type="date">` looks and behaves differently between browsers and mobile OSs.
- Browsers resolve timezones from the OS; test with Playwright's `timezoneId` and on real devices.

**Data**

- Stored as UTC instant plus `Europe/London`; recurring classes stored as local time plus zone rule.
- `.ics` file includes the timezone (a `TZID` parameter or UTC times) so calendar apps convert correctly.

</details>

<details><summary>What to automate, at which level, and why</summary>

| Level | What | Why |
|---|---|---|
| Unit | Conversions with a date library and IANA zones: every row of the DST tables above, cut-off and cancel windows, recurring rule expansion | Time logic is where the bugs are; unit tests with fixed dates are exact and fast |
| API | Availability endpoint returns UTC instants with zone info; booking concurrency for the last spot; cancel window enforced server-side | Rules can't depend on the browser |
| UI (Playwright) | Same booking viewed with different `timezoneId` values and a fixed clock; keyboard navigation of the date picker | Playwright can set the browser's timezone and clock per test |
| Manual | Real phone calendar import of the `.ics` invite | Calendar apps differ |

Never let these tests depend on "now": fix the clock (Playwright `page.clock`, available from v1.45) or pass dates explicitly.

</details>

<details><summary>Sample test cases</summary>

| ID | Title | Setup | Steps | Expected |
|---|---|---|---|---|
| BK-01 | Label shows zone | Device in `Europe/London` | Open calendar | Times labelled "London time" (or as designed) |
| BK-02 | US-only DST week | Device in `America/New_York`; class 16 March 2026 09:00 London | View slot | Shown as 05:00 (if shown in device time) |
| BK-03 | Missing hour | Studio schedules 01:30 on 29 March 2026 | Admin saves class | Rejected or moved, with a clear message |
| BK-04 | Repeated hour | Class at 01:30 on 25 October 2026 | Book | Booking shows which 01:30 (BST or GMT) consistently |
| BK-05 | Date line | Device in `Pacific/Auckland`; class 23:30 London on 10 June | View | Shown on 11 June local, with time 10:30 |
| BK-06 | Last spot race | 1 spot left | Two parallel booking requests | One succeeds, one "Class full" |
| BK-07 | Cancel window | Booking at 10:00; clock at 09:59 previous day | Cancel | Refund given (24 h 1 min before) |
| BK-08 | ICS timezone | Book any class | Open `.ics` | Event has `TZID=Europe/London` or UTC times |

BK-05 check: London is UTC+1 in June, Auckland is UTC+12 in June (New Zealand winter), so 23:30 London = 22:30 UTC = 10:30 next day in Auckland.

</details>

<details><summary>Playwright snippet: same class, different viewer timezone</summary>

Targets the made-up StudioLite site. The test fixes the clock so "today" never changes, and sets the browser timezone per test file. The class `cls_0316_0900` is seeded for 16 March 2026 09:00 London time.

```ts
import { test, expect } from '@playwright/test';

test.use({ timezoneId: 'America/New_York', locale: 'en-US' });

test('class at 09:00 London shows 05:00 for a New York viewer in mid-March 2026', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-03-10T12:00:00Z'));

  await page.goto('/classes/cls_0316_0900');

  const time = page.getByTestId('class-start-local');
  await expect(time).toHaveText(/5:00\s?AM/);
  await expect(page.getByTestId('class-start-studio')).toHaveText(/09:00.*London/);
});
```

This assumes the page shows both the viewer's local time and the studio time. A sibling test with `timezoneId: 'Europe/London'` should show 09:00 for both. `setFixedTime` freezes `Date.now()` but lets timers run, which is enough for a page that only reads the date.

</details>

<details><summary>What interviewers listen for</summary>

- `[0-2]`: Asks which timezone times are shown in; tests past dates, booking horizon, cut-off boundaries, keyboard use of the date picker.
- `[2-4]`: Names DST transitions with real dates, missing and repeated hours, half-hour offsets, the date line; stores UTC plus IANA zone; sets `timezoneId` and a fixed clock in Playwright; concurrency on the last spot.
- `[4-5]`: Pushes most time logic into unit tests around one shared date library, defines the domain rules (recurring classes follow local time), checks calendar invites, and plans a review of time-related tests ahead of each DST change.

</details>
