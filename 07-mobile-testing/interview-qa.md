# Mobile testing: interview questions

> 38 questions on mobile app types, Appium, devices, lifecycle, mobile-only test types and strategy, with spoken-style answers. Even mix of `[0-2]`, `[2-4]` and `[4-5]`.

See [concepts.md](concepts.md) for the long explanations and [labs.md](labs.md) to practise.

---

## Mobile basics

### Q1 `[0-2]` What is the difference between a native, a hybrid and a mobile web app?
<details><summary>Answer</summary>

A native app is built with the platform's own SDK, Kotlin or Java on Android and Swift on iOS, and installed from a store. A hybrid app is a native shell that shows web pages inside a WebView, so part of it is HTML. A mobile web app is just a website opened in the phone's browser, with no install. The type changes how I test it: mobile web I can mostly cover with browser tools, native needs Appium, Espresso or XCUITest, and hybrid needs a tool that can switch between the native layer and the WebView.

**Follow-up they'll ask:** Where does React Native fit? It ships as an installable app and renders real native views, so I automate it like a native app, not like a WebView.
</details>

### Q2 `[0-2]` What is different about testing a mobile app compared with a website?
<details><summary>Answer</summary>

- Many device models, screen sizes and OS versions instead of a few browsers.
- The app can go to the background, be killed by the OS and be restored.
- The network changes: Wi-Fi to mobile data, tunnels, airplane mode.
- Permissions such as camera and location, which the user can deny or revoke.
- Touch, gestures and an on-screen keyboard that hides content.
- Releases go through store review and users update late, so a shipped bug lives longer.

**Follow-up they'll ask:** Which of these do people forget most? Upgrade from an older version with real data, and process death, where the OS kills the app in the background.
</details>

### Q3 `[0-2]` What is an emulator, a simulator and a real device, and when would you use each?
<details><summary>Answer</summary>

The Android Emulator runs a full Android system image in a virtual machine. The iOS Simulator runs iOS app builds compiled for the Mac, on top of macOS, so it is not a full phone. A real device is the hardware. I run most automation on emulators and simulators because they are free, fast and reset cleanly. I use real devices for release checks, performance, camera, push notifications, biometrics and vendor-specific bugs.

**Follow-up they'll ask:** Name a bug a simulator would miss. A crash from running out of memory on an older iPhone, or a Samsung keyboard covering a button, or a battery saver that kills background sync.
</details>

### Q4 `[2-4]` What is a deep link and how would you test one?
<details><summary>Answer</summary>

A deep link is a URL that opens a specific screen inside the app, for example `shoplite://product/42` or a web link like `https://shoplite.example.com/product/42` that the app claims. I test that it opens the right screen when the app is closed and when it is already running, when the user is logged in and logged out, and what happens if the app is not installed. On Android I can trigger it with `adb shell am start -W -a android.intent.action.VIEW -d "<url>" <package>`, and on the iOS Simulator with `xcrun simctl openurl booted "<url>"`.

**Follow-up they'll ask:** What if a logged-out user taps it? The app should ask them to log in and then continue to the linked screen, not drop them on the home page.
</details>

### Q5 `[4-5]` How do you decide which devices and OS versions to test on?
<details><summary>Answer</summary>

I start from our own analytics, not from a generic list. I pick the devices and OS versions that cover most of our active users, plus the oldest OS version we still officially support, at least one low-end device and at least one non-Google Android vendor because their skins and battery savers behave differently. I split that into a small set that runs on every merge and a wider set that runs nightly or before release. I review the list every quarter because the user base moves.

**Follow-up they'll ask:** What if there is no analytics yet? Use market share data for the target countries as a starting point and replace it with real data after launch.
</details>

---

## Appium architecture and setup

### Q6 `[0-2]` What are the main parts of Appium?
<details><summary>Answer</summary>

There is a client library in my test language, such as WebdriverIO, which sends W3C WebDriver commands over HTTP. There is the Appium server, a Node.js process, usually on port 4723, that manages sessions. And there are drivers, one per platform: UiAutomator2 for Android and XCUITest for iOS. Each driver puts a small helper app on the device, the UiAutomator2 server on Android and WebDriverAgent on iOS, which calls the platform's own automation framework. Optional plugins can change or extend the server's behaviour.

**Follow-up they'll ask:** Where does the server run? On my machine or a farm host, not on the phone. Only the helper app runs on the device.
</details>

### Q7 `[0-2]` What are desired capabilities in Appium?
<details><summary>Answer</summary>

Capabilities are the settings I send when starting a session. They tell Appium which platform, which driver, which device and which app. Standard keys like `platformName` have no prefix, and Appium-specific keys need the `appium:` prefix, for example `appium:automationName: 'UiAutomator2'`, `appium:app` with the path to the APK, `appium:udid` to pick a device, and `appium:noReset` to keep app data between sessions.

**Follow-up they'll ask:** What happens if you forget the prefix? Recent Appium versions reject or ignore non-standard keys without a vendor prefix, unless you use the relaxed-caps plugin.
</details>

### Q8 `[2-4]` What changed with Appium 2, and what does that mean for setting up CI?
<details><summary>Answer</summary>

Appium 2 removed the bundled drivers. You install the server with npm and then install each driver and plugin separately with `appium driver install uiautomator2` or `appium plugin install images`. They live in `APPIUM_HOME`, by default `~/.appium`. Appium 3 and 4 kept this model and tightened other things: Appium 3 made a driver prefix mandatory for insecure features, and Appium 4 requires a newer Node and is ESM-only. For CI it means the setup script must install pinned driver versions as the same user that runs the server, and run `appium driver doctor` to catch missing SDK settings early.

**Follow-up they'll ask:** Why pin driver versions? Because a driver update can change behaviour or require a new Appium major. Unpinned updates on a shared host are a classic cause of sudden failures with no code change.
</details>

### Q9 `[2-4]` Walk me through what happens when a test calls `click()` on an Android element through Appium.
<details><summary>Answer</summary>

The client sends an HTTP request to the Appium server, something like POST `/session/<id>/element/<element-id>/click`. The server looks up the session and hands the command to the UiAutomator2 driver. The driver forwards it to the UiAutomator2 server app running on the device, through a port forwarded by adb. That app uses Android's UI Automator framework to find the element and perform a tap. The result comes back the same way. Knowing this chain helps debugging: connection refused is the server, "no driver" is the install, and a timeout on the device side points to the helper app or the device.

**Follow-up they'll ask:** Where do you look first when it fails? The Appium server log, which shows each command, the driver's response and any device-side error.
</details>

### Q10 `[2-4]` How do you test a hybrid app with Appium?
<details><summary>Answer</summary>

The session starts in the `NATIVE_APP` context. When the screen shows a WebView, I call `getContexts()`, find the `WEBVIEW_<package>` entry and switch to it. In that context Appium uses ChromeDriver on Android, so I can use normal web locators. When I am done I switch back to native. Two things must be true: the build must have WebView debugging enabled, and the ChromeDriver major version must match the device's WebView. The UiAutomator2 driver can download a matching ChromeDriver if the server allows the `chromedriver_autodownload` insecure feature.

**Follow-up they'll ask:** What if `getContexts()` only shows `NATIVE_APP`? Either the WebView is not loaded yet, or debugging is not enabled in that build.
</details>

---

## Locators and waits

### Q11 `[0-2]` Which locator strategy do you prefer in Appium, and why?
<details><summary>Answer</summary>

Accessibility id first. It maps to `content-desc` on Android and to the accessibility identifier on iOS, so one value can work on both platforms, and it is fast because the driver asks the platform directly. Next I use resource ids on Android, then platform-specific queries such as UiAutomator selectors or iOS predicate strings. XPath is the last resort because the driver has to dump the whole screen as XML and search it, which is slow and breaks when the layout changes.

**Follow-up they'll ask:** What if the app has no accessibility ids? I ask developers to add them. It is a small change that also helps screen-reader users, and I bring a list of the screens that need them.
</details>

### Q12 `[0-2]` What is Appium Inspector used for?
<details><summary>Answer</summary>

It is a GUI that connects to an Appium server, starts a session and shows a screenshot of the app next to its element tree. I click an element to see its attributes, such as accessibility id, resource id and text, and I can try a locator before putting it in code. It is also useful for checking whether developers added the ids I asked for. It runs as a desktop app or a web app, and there is also an `inspector` plugin for the server.

**Follow-up they'll ask:** Any risk? Inspecting on a different device or language than CI uses, so the locator works in Inspector and fails in CI.
</details>

### Q13 `[2-4]` Why are mobile tests often flakier than web tests, and how do you reduce it?
<details><summary>Answer</summary>

Appium is black-box, so it does not know when the app is busy, unlike Espresso, which waits for the main thread. Devices vary in speed, animations move elements, popups appear, and the network is less stable. To reduce flakiness I wait for states instead of sleeping, use accessibility ids, disable system animations on emulators, handle permission dialogs in setup, reset app state per test, and set up test data through APIs. I also record retries per test so flaky ones are visible and fixed, not hidden.

**Follow-up they'll ask:** How do you disable animations? `adb shell settings put global window_animation_scale 0`, and the same for `transition_animation_scale` and `animator_duration_scale`.
</details>

### Q14 `[2-4]` How do you find an element that is further down in a long list?
<details><summary>Answer</summary>

Native lists only create views for the rows on screen, so the element does not exist until I scroll. On Android I can use a UiAutomator `UiScrollable` selector that scrolls until it finds text, or the `mobile: scrollGesture` command in a loop. In general I write a helper that swipes inside the list element, checks for the target, and stops after a fixed number of swipes with a clear error. That way a missing item fails quickly instead of swiping forever.

**Follow-up they'll ask:** Why swipe inside the list element and not on screen coordinates? Coordinates change with screen size; element-relative gestures survive device changes.
</details>

---

## Devices, emulators and farms

### Q15 `[0-2]` How do you start an Android emulator from the command line?
<details><summary>Answer</summary>

I list the virtual devices with `emulator -list-avds`, then start one with `emulator -avd <name>`. For CI I add options like `-no-snapshot` for a clean boot and `-no-window` for headless runs. Then I wait until `adb shell getprop sys.boot_completed` prints `1` before starting tests. To create an AVD without Android Studio, I install a system image with `sdkmanager` and create the device with `avdmanager create avd`.

**Follow-up they'll ask:** Why wait for `sys.boot_completed`? `adb devices` shows the emulator long before Android is ready, and tests that start too early fail randomly.
</details>

### Q16 `[4-5]` What do you gain and lose by using a cloud device farm?
<details><summary>Answer</summary>

I gain many real device models and OS versions without buying them, parallel runs, and artefacts like video, device logs and network logs for each session. Tests usually stay the same; only the hub URL and capabilities change. I lose speed, because sessions start slower and there can be queues. It costs money per minute or per device, and the app build goes to a third party, so it must not contain production secrets or data. Some farms only run native frameworks, not Appium, so I check that before choosing.

**Follow-up they'll ask:** How do you control the cost? Run a smoke set across the full device matrix and the full suite on one or two reference devices, and cap parallel sessions to what the plan includes.
</details>

### Q17 `[4-5]` Your company wants to buy 40 phones for an in-house device lab. What questions do you ask?
<details><summary>Answer</summary>

- What problem are we solving: coverage, speed, cost, data privacy? A farm may solve it cheaper.
- Who maintains it: OS updates, battery swelling, USB hubs, cables, flaky adb connections. That is real ongoing work.
- How will tests reach it: a device-farm layer such as an Appium device-farm plugin or an open-source grid, plus scheduling and reservations.
- Which devices, based on our analytics, and how often do we refresh them?
- iOS signing for real devices, which needs an Apple developer team and provisioning.
- What does it cost per year including people, compared with the farm bill?

**Follow-up they'll ask:** When does in-house win? When data cannot leave the company, when you need special hardware like payment terminals or Bluetooth accessories, or when usage is high enough that per-minute pricing costs more than ownership.
</details>

---

## Gestures, lifecycle and interrupts

### Q18 `[2-4]` Which gestures would you test in a mobile app, and how do you automate a swipe?
<details><summary>Answer</summary>

Tap, double tap, long press, swipe, scroll, drag and drop, and pinch to zoom, wherever the app uses them. To automate a swipe I prefer the driver's gesture helper, for example `mobile: swipeGesture` on UiAutomator2, passing the element and a direction, because it is shorter and more reliable. When I need something custom I use W3C Actions, which describe pointer down, move and up with timing. I avoid fixed screen coordinates because they break on other screen sizes.

**Follow-up they'll ask:** What is a common gesture bug? A swipe-to-delete that also triggers a tap on the row underneath, or a pull-to-refresh that fires twice.
</details>

### Q19 `[0-2]` What is interrupt testing? Give examples.
<details><summary>Answer</summary>

Interrupt testing checks what happens when something outside the app takes over in the middle of a task. Examples: an incoming call while paying, a notification, switching to another app, locking the screen, rotating the phone, losing the network, low battery, or the OS killing the app in the background. The app should keep the user's data, resume at the same place and not double-submit anything. On an Android emulator I can trigger a call with `adb emu gsm call 5551234` and low battery with `adb emu power capacity 5`.

**Follow-up they'll ask:** Which interrupt finds the most bugs in your experience? Process death, because many apps only test background and resume, where the process stays alive.
</details>

### Q20 `[2-4]` What is the difference between backgrounding an app and process death, and how do you test the second one?
<details><summary>Answer</summary>

When the app is backgrounded, its process usually stays in memory, so returning to it is easy. With process death, the OS kills the process to free memory; when the user returns, Android recreates the screen and the app must restore its state from what it saved. To test it I put the app in the background and run `adb shell am kill <package>`, which kills it only if it is in the background, then reopen it from recents. Another way is the developer option "Don't keep activities". I check that typed form data, the scroll position and the current step are still there.

**Follow-up they'll ask:** What bug do you usually find? A screen that crashes on restore because something it expected in memory is now null, or a multi-step form that restarts at step one.
</details>

### Q21 `[2-4]` How would you automate offline and poor-network tests on Android?
<details><summary>Answer</summary>

On an emulator I can slow the network with `adb emu network speed edge` or the `mobile: networkSpeed` command, and turn Wi-Fi or data off with `mobile: setConnectivity` or `adb shell svc wifi disable`. I check that the app shows an offline message, queues or blocks actions sensibly, and recovers when the network returns without duplicate submissions. One catch: the UiAutomator2 driver docs warn that switching connectivity can stop the on-device server and drop the session, so these tests use a reconnect pattern with `noReset` to check the app afterwards.

**Follow-up they'll ask:** How do you test "flaky" networks, not just offline? Toggle connectivity during a request, and use a proxy that adds latency or drops a share of requests, against a test backend.
</details>

---

## Mobile-specific test types

### Q22 `[0-2]` What do you check when testing an app upgrade?
<details><summary>Answer</summary>

I install the version that is in the store today, use it so it has real data, such as being logged in, items in the cart and settings changed, and then install the new version over it, on Android with `adb install -r`, which keeps app data. I check that the user stays logged in, data is still there, database migrations ran, and the first screen works. I also test upgrading from an older version if many users skip releases, and a fresh install of the new version.

**Follow-up they'll ask:** Why is a fresh install not enough? It never runs the migration code that every existing user will hit.
</details>

### Q23 `[2-4]` How do you test push notifications?
<details><summary>Answer</summary>

I test three app states: foreground, background and killed. In each, the notification should appear or be handled in-app as designed, and tapping it should open the right screen with the right data. I also test with notification permission denied, with several notifications stacked, and with a logged-out user. On the iOS Simulator, `xcrun simctl push booted <bundle-id> payload.apns` delivers a test payload without a server. For end-to-end checks on real devices I trigger a real push from a test backend or the provider's console to a test device.

**Follow-up they'll ask:** What is hard to automate here? Delivery timing and the real provider path, so I keep one real end-to-end push check on a device and mock the rest.
</details>

### Q24 `[2-4]` How would you test the battery and power behaviour of an app?
<details><summary>Answer</summary>

Functionally, I check how the app behaves at low battery and in battery saver, and on Android in Doze, the deep sleep mode that delays background work. I can force Doze with `adb shell dumpsys deviceidle force-idle` and fake a battery level with `adb shell dumpsys battery set level 5`, then `adb shell dumpsys battery reset`. Background sync should still complete later, and the app should not crash or loop. For battery drain itself I measure on real devices with platform tools, such as Android's battery usage stats or Xcode's energy reports, compared release to release, because emulators do not drain real batteries.

**Follow-up they'll ask:** What usually drains battery? Location updates that never stop, wake locks held too long, and polling instead of push.
</details>

### Q25 `[4-5]` What goes into a mobile release checklist that a web checklist would not have?
<details><summary>Answer</summary>

- Upgrade from the last one or two store versions with real data, plus fresh install.
- Smoke on the release device matrix, including one low-end and one non-Google vendor device.
- Interrupts and process death on the screens that hold money or long forms.
- Deep links and push open the right screens.
- Permissions: allow, deny, revoke.
- Offline and slow network on core flows.
- App size and cold start time compared with the last release.
- Crash reporting and analytics events wired up in the release build.
- Staged rollout plan and a server-side flag to switch off risky features, since we cannot roll back a binary.

**Follow-up they'll ask:** What do you watch after release? Crash-free sessions in the crash reporter, store reviews and support tickets per version, during the staged rollout before going to 100%.
</details>

---

## Frameworks and tool choice

### Q26 `[4-5]` Espresso or XCUITest versus Appium: what are the trade-offs?
<details><summary>Answer</summary>

Espresso and XCUITest are the platforms' own frameworks. They run close to the app, are fast, and Espresso waits automatically until the app is idle, which removes a lot of flakiness. But they are one platform each, they live in the app repo and use Kotlin or Swift, so developers usually own them. Appium is black-box and cross-platform: one client language and much shared test logic for Android and iOS, and it works on any built app without source code. The cost is slower steps and manual synchronisation.

**Follow-up they'll ask:** Which would you pick? If developers will own UI tests, native frameworks. If a separate QA team owns cross-platform end-to-end tests, Appium. Many teams use both.
</details>

### Q27 `[4-5]` A team has 600 Appium tests that take three hours and fail randomly. What do you do?
<details><summary>Answer</summary>

First I measure: which tests fail most, which take longest, and why, from retries, logs and videos. Then I work on the biggest causes. Usually that means replacing XPath with accessibility ids, replacing sleeps with state waits, creating test data through APIs instead of the UI, and resetting state per test. Next I move checks down the pyramid: many of those 600 tests probably check one screen's logic and belong in Espresso, XCUITest or unit tests owned by developers. I keep a small Appium suite for real cross-screen journeys, run it in parallel on emulators per merge, and run the device matrix nightly.

**Follow-up they'll ask:** How do you convince developers to write Espresso tests? Show the flaky-test cost in time and blocked merges, pair on the first few, and give them a template so the first test takes an hour, not a day.
</details>

### Q28 `[4-5]` How would you design a mobile test automation framework for a team with Android and iOS apps?
<details><summary>Answer</summary>

I would use one client language, for example TypeScript with WebdriverIO, and a screen-object layer per screen, with one interface and two locator sets where the platforms differ. Accessibility ids would be agreed with developers so most locators are shared. Capabilities come from config per environment: local emulator, CI emulator, farm. Test data is created through APIs. Every failure attaches a screenshot, page source, video and device log. Tests carry tags like smoke and full, so CI can run smoke per merge and full nightly. Appium and driver versions are pinned in a setup script. And I would keep the native-framework tests that developers own in the app repos, with a clear rule for which layer each kind of check belongs to.

**Follow-up they'll ask:** How do you handle screens that differ a lot between platforms? Separate screen objects behind the same interface, so tests stay the same and only the implementation differs.
</details>

### Q29 `[4-5]` How do you measure the quality of a mobile app release, not only test results?
<details><summary>Answer</summary>

I look at what users experience. Crash-free users or sessions per version from the crash reporter, ANR rate on Android (app not responding), cold start time, app size, store rating and reviews per version, and support tickets tagged by version. Before release I compare these with the previous version during a staged rollout to a small share of users. On the test side I track escaped defects per release and where they should have been caught, and flaky test rate, so the suite stays trusted.

**Follow-up they'll ask:** What do you do if crashes rise during a staged rollout? Pause the rollout, use the server-side flag if the crash is in a flagged feature, and ship a fix build; the store lets you halt a staged rollout but not pull back installed binaries.
</details>

---

## Mobile web and Playwright emulation

### Q30 `[0-2]` How do you test a website on mobile using Playwright?
<details><summary>Answer</summary>

I add projects in the Playwright config that use device descriptors, for example `devices['Pixel 7']` and `devices['iPhone 13']`. Each one sets the user agent, viewport, pixel ratio, touch support and mobile mode, and picks Chromium or WebKit. The same tests then run in desktop and mobile projects. I can use `tap()` instead of `click()` to test touch handlers, and I can emulate geolocation, language, time zone, dark mode and offline mode.

**Follow-up they'll ask:** What does `isMobile` change? It makes the browser respect the page's viewport meta tag, so a page without one is laid out 980 pixels wide, like on a real phone.
</details>

### Q31 `[2-4]` What are the limits of Playwright mobile emulation?
<details><summary>Answer</summary>

It emulates a phone-sized browser, not a phone. The iPhone project runs Playwright's WebKit build on my desktop OS, not Safari on iOS, and the Android project runs desktop Chromium with an Android user agent. The host still leaks through: `navigator.platform` reports the real host. There is no on-screen keyboard, no native app or OS dialogs, no push, no app lifecycle, and no real CPU or memory limits. Rotation is just a viewport resize. So I use it for fast layout and touch checks on every pull request, and I run a smaller set on real mobile browsers before release.

**Follow-up they'll ask:** Give a bug it would miss. The iOS keyboard pushing a fixed "Pay" button off screen, or input fields zooming in on iOS because their font size is below 16 pixels.
</details>

### Q32 `[2-4]` How do you run a mobile web test on a real phone's browser?
<details><summary>Answer</summary>

With Appium I start a session with `browserName: 'Chrome'` on Android or `browserName: 'Safari'` on iOS instead of an app, then use normal web locators; Appium routes the commands to ChromeDriver or to Safari through the XCUITest driver. On a farm the same capabilities run on their real devices. Playwright also has an experimental Android API that can drive Chrome on an Android device over adb, but it is marked experimental, so I would not build a main suite on it.

**Follow-up they'll ask:** Why not just use the Playwright iPhone project? Because it is not iOS Safari; real Safari has its own version and iOS-only behaviour.
</details>

---

## Scenarios

### Q33 `[0-2]` How would you test the login screen of a mobile banking app?
<details><summary>Answer</summary>

- Functional: valid login, wrong password, locked account, empty fields, password visibility toggle.
- Mobile: keyboard type for each field, the keyboard not hiding the button, paste into the password field if allowed, biometric login allow and deny.
- Interrupts: call or app switch during login, process death on the login screen, network loss when tapping "Log in".
- Security: no password in logs or screenshots in the app switcher, session timeout, logout clears data.
- Accessibility: screen reader labels, large text, contrast.
- Devices: small and large screens, dark mode, older supported OS.

**Follow-up they'll ask:** Which would you automate first? Valid and invalid login, and login after network loss, on emulators; biometrics stays partly manual on real devices.
</details>

### Q34 `[2-4]` A user says the app "logged them out after the update". How do you investigate?
<details><summary>Answer</summary>

I try to reproduce the upgrade path, not a fresh install: install the exact store version the user had, log in, then install the new version over it with `adb install -r` or the store's test track. I check how the session is stored, for example a token in secure storage, and whether the new version changed the storage key, the encryption, or the database schema. I check crash and analytics data for that version to see how many users had a forced logout. Then I add an automated "upgrade from N-1 with a logged-in user" test so it does not come back.

**Follow-up they'll ask:** What if you cannot reproduce it? Narrow it down with the user's device model and OS from support data; some vendors handle secure storage differently, so try the same vendor.
</details>

### Q35 `[4-5]` You join a startup with one Android and one iOS app and no mobile test automation. What is your plan for the first three months?
<details><summary>Answer</summary>

Month one, I learn the apps and users: release process, crash data, top devices, where bugs escape. I write a manual regression checklist with interrupts and upgrade cases, and start exploratory sessions on real devices. Month two, I get developers to add accessibility ids and unit and component tests where logic is complex, and I build a thin Appium smoke suite for the top three journeys on emulators in CI. Month three, I add API-based test data, a nightly run on a small real-device matrix through a farm, an upgrade-from-previous-version check, and a dashboard with crash-free rate and escaped defects. Throughout, I keep the suite small and reliable rather than big and flaky.

**Follow-up they'll ask:** What would you not do? Try to automate every manual case in Appium in the first months; that builds a slow, flaky suite nobody trusts.
</details>

### Q36 `[4-5]` A checkout test fails 1 in 10 runs, only on the device farm. What now?
<details><summary>Answer</summary>

I first check whether it fails on the same device models each time; the farm's results usually show this. I watch the videos of failed runs and read the device logs around the failure. If it is always one model, it could be a real device-specific bug or a timing issue on a slower phone. If it is random across devices, it is likely a test synchronisation problem, shared test data between parallel runs, or a slow test backend. I quarantine the test from the blocking set so it stops blocking merges, but keep it running and tracked, fix the root cause, and only then return it.

**Follow-up they'll ask:** Why not just add retries? Retries hide a possible real bug, and a checkout bug that hits 10% of slow phones is exactly what users would hit.
</details>

### Q37 `[4-5]` ShopLite has a responsive website and native Android and iOS apps. How do you split mobile testing across Playwright, Appium and real devices?
<details><summary>Answer</summary>

- Website: Playwright desktop and mobile projects on every pull request, because they are fast and catch layout and touch-handler bugs. Before each web release, a small run on real iOS Safari and Android Chrome through a farm.
- Native apps: unit and component tests plus Espresso and XCUITest screen tests owned by the app developers in their repos. A thin Appium suite for cross-screen journeys like sign-up, checkout and deep links, on emulators and simulators per merge.
- Real devices: nightly Appium smoke on a small analytics-driven matrix, and manual exploratory sessions on the top devices before a store release, focused on interrupts, upgrade, push and camera.
- Shared: API tests for the backend that both clients use, so most business rules are checked once below the UI.

**Follow-up they'll ask:** How do you avoid testing the same rule three times? Map each rule to the lowest layer that can catch it; UI tests only check that the client wires it up.
</details>

### Q38 `[4-5]` The Appium suite takes 90 minutes in CI. How do you make it fast enough to run on every merge?
<details><summary>Answer</summary>

First I profile where time goes: session start-up, app install, login and data setup, or the steps themselves. Then I apply the fixes that usually matter most. Reuse the installed app and reset data with `mobile: clearApp` instead of reinstalling. Create users and state through APIs and deep links instead of tapping through screens. Replace XPath with accessibility ids and remove sleeps. Run several emulators in parallel, each with its own Appium port and test account, and shard tests across CI machines. Boot emulators from a saved snapshot instead of a cold boot. Finally split the suite: a tagged smoke set of about ten minutes blocks merges, and the full suite runs nightly.

**Follow-up they'll ask:** What limits parallel emulators on one machine? RAM and CPU, plus the system ports each UiAutomator2 session needs; set `appium:systemPort` per worker so sessions do not collide.
</details>
