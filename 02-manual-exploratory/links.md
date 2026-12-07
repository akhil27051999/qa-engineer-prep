# Manual and exploratory testing: links

> Primary sources for exploratory testing, heuristics, bug reporting, usability, internationalisation and browser DevTools, plus the practice sites used in the labs. All levels; the Bach, Bolton and Kaner material is what `[4-5]` interviewers expect you to know by name.

All links checked and returning HTTP 200 on 2026-12-07.

## Exploratory testing and heuristics

- [James Bach: Session-Based Test Management](https://www.satisfice.com/download/session-based-test-management): the original SBTM paper by Jonathan and James Bach, with charters, session sheets and metrics.
- [James Bach: Heuristic Test Strategy Model](https://www.satisfice.com/download/heuristic-test-strategy-model): source of SFDIPOT and the quality criteria lists; the best single page for building a test strategy.
- [Satisfice: Exploratory Testing](https://www.satisfice.com/exploratory-testing): James Bach's definition and resources on exploratory testing.
- [Michael Bolton: FEW HICCUPPS](https://developsense.com/blog/2012/07/few-hiccupps): the consistency oracles explained letter by letter, with later updates.
- [DevelopSense](https://developsense.com/): Michael Bolton's site, with articles on oracles, testing vs checking and reporting.
- [Elisabeth Hendrickson: Explore It! (Pragmatic Bookshelf)](https://pragprog.com/titles/ehxta/explore-it/): the book behind the "Explore target with resources to discover information" charter template.

## Bug reporting and advocacy

- [Cem Kaner: Bug Advocacy (PDF)](https://kaner.com/pdfs/BugAdvocacy.pdf): the classic material on writing reports that get the right decision.
- [Mozilla: Bug writing guidelines](https://bugzilla.mozilla.org/page.cgi?id=bug-writing.html): a large open-source project's rules for summaries, steps and expected/actual results. (This page rejects some command-line clients; it opens normally in a browser.)
- [Chromium: Bug reporting guidelines](https://www.chromium.org/for-testers/bug-reporting-guidelines/): what browser engineers need in a report, including version and reduced test cases.
- [ISTQB Glossary](https://glossary.istqb.org/): official definitions of severity, priority, confirmation testing and exploratory testing.
- [ISTQB Foundation Level v4.0](https://www.istqb.org/certifications/certified-tester-foundation-level-ctfl-v4-0/): experience-based techniques, acceptance testing and defect management in the syllabus.

## Usability

- [Nielsen Norman Group: 10 Usability Heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/): the standard checklist for a heuristic evaluation.
- [Nielsen Norman Group: Why You Only Need to Test with 5 Users](https://www.nngroup.com/articles/why-you-only-need-to-test-with-5-users/): the argument for small, repeated usability rounds.
- [W3C WAI: Accessibility, Usability, and Inclusion](https://www.w3.org/WAI/fundamentals/accessibility-usability-inclusion/): how usability and accessibility overlap and differ.

## Internationalisation and localisation

- [W3C: Localization vs. Internationalization](https://www.w3.org/International/questions/qa-i18n): clear definitions of i18n and l10n.
- [W3C Internationalization](https://www.w3.org/International/): techniques and articles on character encoding, RTL, dates and language tags.
- [W3C: Language tags in HTML and XML](https://www.w3.org/International/articles/language-tags/): what `de-DE` and `ja-JP` mean and how to choose them.
- [MDN: Intl](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl): the browser API for locale-aware numbers, dates and sorting, used in Lab 8.
- [Unicode CLDR](https://cldr.unicode.org/): the locale data (formats, plural rules) most platforms use; the oracle for "what is the correct format in this locale?".

## Browser DevTools

- [Chrome DevTools: Network panel](https://developer.chrome.com/docs/devtools/network): inspecting requests, filtering and preserve log.
- [Chrome DevTools: Network features reference](https://developer.chrome.com/docs/devtools/network/reference): blocking requests, copy as cURL, HAR export, timing details.
- [Chrome DevTools: Throttling](https://developer.chrome.com/docs/devtools/settings/throttling): network and CPU throttling presets and custom profiles.
- [Chrome DevTools: Console](https://developer.chrome.com/docs/devtools/console): reading errors and running JavaScript.
- [Chrome DevTools: Local storage](https://developer.chrome.com/docs/devtools/storage/localstorage): view and edit local storage, as in Lab 4.
- [Chrome DevTools: Cookies](https://developer.chrome.com/docs/devtools/application/cookies): view, edit and delete cookies.
- [Chrome DevTools: Device mode](https://developer.chrome.com/docs/devtools/device-mode): mobile viewport and touch emulation, and its limits.
- [Chrome DevTools: Local overrides](https://developer.chrome.com/docs/devtools/overrides): change responses and headers locally to test UI behaviour.
- [Chrome DevTools: Recorder](https://developer.chrome.com/docs/devtools/recorder): record user flows and replay or export them (JSON, Puppeteer, or other formats via extensions).
- [Firefox DevTools user docs](https://firefox-source-docs.mozilla.org/devtools-user/): the Firefox equivalents for cross-browser investigation.
- [MDN: HTTP response status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Status): what each status code means when you read the Network panel.
- [MDN: Window.localStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage): how local storage works and its limits.

## Playwright features used in the labs

- [Playwright: Emulation](https://playwright.dev/docs/emulation): devices, viewport, locale, time zone, offline and colour scheme.
- [Playwright: Projects](https://playwright.dev/docs/test-projects): running the same tests across browsers and devices (Lab 7).
- [Playwright: Browsers](https://playwright.dev/docs/browsers): which engines are supported and how they relate to Chrome, Firefox and Safari.
- [Playwright: Network](https://playwright.dev/docs/network): listening to requests and responses, and routing to block or mock them.
- [Playwright: Retries](https://playwright.dev/docs/test-retries): how retries work and how tests are classified as flaky (Lab 6).
- [Playwright: Trace viewer](https://playwright.dev/docs/trace-viewer): recording and opening traces to attach to bug reports.
- [Playwright: Codegen](https://playwright.dev/docs/codegen): recording manual exploration into a script.
- [Can I use](https://caniuse.com/): browser support tables for web features, useful when a bug appears in one engine only.

## Practice sites

- [Sauce Demo](https://www.saucedemo.com): login, inventory, cart and checkout with deliberately buggy accounts.
- [The Internet](https://the-internet.herokuapp.com): one page per UI edge case: broken images, dynamic loading, disappearing elements, status codes.
- [Playwright TodoMVC demo](https://demo.playwright.dev/todomvc): a small app with local-storage state, good for i18n and offline drills.
