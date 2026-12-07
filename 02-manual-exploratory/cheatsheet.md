# Manual and exploratory testing: cheatsheet

> One page of templates, mnemonics, checklists, DevTools shortcuts and Playwright one-liners for manual and exploratory work. Targets `[0-2]` and `[2-4]`.

## Charter and session

```
Explore <target> with <resources> to discover <information>.
e.g. Explore checkout step one with problem_user and long/Unicode/empty inputs
     to discover data entry and validation problems.
```

| SBTM part | Contents |
|---|---|
| Session | One charter, uninterrupted, time-boxed (roughly 60–120 min) |
| Session sheet | Charter, tester, start, duration, notes, bugs, issues, data/tools, time split (test / bug / setup) |
| Debrief (PROOF) | **P**ast, **R**esults, **O**bstacles, **O**utlook, **F**eelings |

## Heuristics

**SFDPOT (SFDIPOT):** Structure · Function · Data · (Interfaces) · Platform · Operations · Time

**FEW HICCUPPS** (product is suspect if inconsistent with): Familiar problems · Explainability · World · History · Image · Comparable products · Claims · Users' desires · Product · Purpose · Statutes and standards

**Tours (Whittaker):** Guidebook · Money · Landmark · FedEx (follow one piece of data) · Garbage collector · Back alley · Saboteur

**Quick attack list for any input:** empty · spaces only · leading/trailing spaces · max length and max+1 · very long (10k chars) · Unicode `Zoë 東京 مرحبا 📦` · quotes `' "` · `<b>x</b>` · `%` `_` · negative / zero / decimal · paste vs type · double-submit · Back / refresh mid-flow · two tabs · session expiry

## Bug report template

```
Title:      <Area>: <what goes wrong> (<key condition>)
Environment: URL, build/version, browser + version, OS, device, account/role, flags
Preconditions:
Steps:      1. 2. 3.   (minimal, exact data)
Expected:   (and the oracle: spec / history / product / comparable / user desire)
Actual:
Frequency:  5/5   or   3/20
Severity:   + one-line reason        Suggested priority:
Evidence:   video/screenshot, console error, failing request (status + body), HAR, trace.zip, request ID
Isolation:  what does NOT trigger it (other user, browser, data)
```

One problem per report. Remove secrets and personal data from HAR files and logs before attaching.

## Severity vs priority

| | Low priority | High priority |
|---|---|---|
| **High severity** | Crash in a feature being retired, used by one internal user | Checkout fails for all card payments |
| **Low severity** | Typo on a rarely visited help page | Brand name misspelled on the home page on launch day |

Severity = impact (tester sets). Priority = urgency (business decides).

## Regression selection

1. Always: smoke of core journeys (login, search, cart, checkout)
2. Changed areas (from diff, PRs, release notes)
3. Dependants of changed code (shared components, shared data)
4. Recent bug clusters
5. Rest by risk, as time allows; full run on a schedule

## Intermittent bug routine

Repeat and count (N/20) → capture evidence on every attempt (Preserve log, video, HAR) → change one variable at a time (network, browser, account, data, tabs, time) → report the condition, not "sometimes".

## i18n checks

Unicode round trip (save, reload, export) · text expansion · RTL layout · number format `1,234.5` vs `1.234,5` · date order and 24 h clock · time zone near midnight and DST · currency symbol, decimals, rounding · locale sorting and accent-insensitive search · untranslated strings · pseudo-localisation

## DevTools for testers (Chrome)

| Task | Where / shortcut |
|---|---|
| Open DevTools | F12, Ctrl+Shift+I (Windows/Linux), Cmd+Option+I (macOS) |
| Command menu (search any feature) | Ctrl+Shift+P / Cmd+Shift+P inside DevTools |
| Keep requests across reloads | Network → **Preserve log** |
| Only API calls | Network filter **Fetch/XHR** |
| Slow network / offline | Network → throttling dropdown |
| Fail one request on purpose | Right-click request → **Block request URL** |
| Replay outside the browser | Right-click request → Copy → **Copy as cURL** |
| Save evidence | Network → Export HAR (contains cookies/tokens: sanitise) |
| Cookies, local/session storage | Application → Storage |
| JS errors | Console (filter **Errors**) |
| Mobile layout | Toggle device toolbar: Ctrl+Shift+M / Cmd+Shift+M |
| Location / time zone | More tools → Sensors |
| Find selectors | Elements, look for `data-test` / `data-testid` / roles |

Console one-liners:

```js
navigator.language                                   // browser language
Intl.DateTimeFormat().resolvedOptions().timeZone     // browser time zone
Object.entries(localStorage)                         // everything in local storage
document.cookie                                      // non-HttpOnly cookies only
localStorage.removeItem('cart-contents')             // reset one key
```

## Terminal checks

```bash
curl -s -o /dev/null -w '%{http_code} %{time_total}s\n' https://the-internet.herokuapp.com/broken_images   # status + time
curl -sI https://www.saucedemo.com/ | grep -iE 'cache|age|server'      # caching and server headers
curl -sL https://demo.playwright.dev/todomvc/ | grep -io '<meta[^>]*viewport[^>]*>'   # viewport meta present?
TZ=Asia/Tokyo date                                                     # local time in another zone (macOS/Linux)
```

## Playwright for manual testers

```bash
npx playwright codegen https://www.saucedemo.com            # record clicks into a script
npx playwright codegen --device="Pixel 7" https://demo.playwright.dev/todomvc   # record on an emulated phone
npx playwright open --browser=webkit https://www.saucedemo.com   # explore in WebKit by hand
npx playwright test tests/x.spec.ts --headed                 # watch a test run
npx playwright test tests/x.spec.ts --repeat-each=20         # measure an intermittent failure
npx playwright test tests/x.spec.ts --trace on               # capture a trace for a bug report
npx playwright show-trace test-results/<test-folder>/trace.zip   # replay steps, DOM, network
```

```ts
test.use({ locale: 'de-DE', timezoneId: 'Asia/Tokyo' });    // locale + time zone emulation
await context.setOffline(true);                               // offline mode
await page.route('**/*.{png,jpg}', (route) => route.abort());  // block images
page.on('console', (m) => m.type() === 'error' && console.log(m.text()));   // console errors
page.on('response', (r) => r.status() >= 400 && console.log(r.status(), r.url()));  // failed requests
```

## Practice site facts used in the labs

| Site | Fact |
|---|---|
| saucedemo | Accounts on login page; password `secret_sauce`; cart in local storage `cart-contents`; session cookie `session-username` |
| saucedemo | `problem_user`: last name types into first name; sort Z→A does not reorder |
| saucedemo | `locked_out_user`: "Epic sadface: Sorry, this user has been locked out." |
| the-internet | `/broken_images`: `asdf.jpg`, `hjkl.jpg` return 404 |
| the-internet | `/disappearing_elements`: Gallery link appears on some loads only |
| the-internet | `/dynamic_loading/2`: about 5 s client-side timer, no request for the text |
| TodoMVC | State in local storage `react-todos`; works offline; no viewport meta tag |
