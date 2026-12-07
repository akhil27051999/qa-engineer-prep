# Mobile testing: concepts

> How mobile apps differ from web apps, how Appium and the native frameworks drive a phone, and what Playwright mobile emulation can and cannot tell you. Weighted toward `[2-4]`, with the `[4-5]` strategy calls in each "senior answer".

Version note: facts tied to a version were checked on 2026-12-07 against npm and the official docs. At that date `appium` was 4.0.2, `appium-uiautomator2-driver` 10.6.0 (needs Appium 4), `appium-xcuitest-driver` 13.8.6 (needs Appium 4), `webdriverio` 10.x and `@playwright/test` 1.65.2. Re-check before you quote them in an interview.

---

## 1. Three kinds of mobile app

```text
            NATIVE                     HYBRID                       MOBILE WEB
   +--------------------+     +----------------------+     +----------------------+
   |  Kotlin / Swift UI |     | native shell         |     |  Chrome / Safari     |
   |  (or React Native, |     |  +----------------+  |     |  on the phone        |
   |   Flutter: render  |     |  | WebView: HTML, |  |     |  +----------------+  |
   |   native-ish)      |     |  | CSS, JS        |  |     |  | your website   |  |
   +--------------------+     |  +----------------+  |     |  +----------------+  |
   installed from store       installed from store         no install, a URL
   full device APIs           device APIs via a bridge     browser sandbox only
```

- **Native**: built with the platform SDK (Kotlin/Java on Android, Swift/Objective-C on iOS). Cross-platform frameworks such as React Native and Flutter also ship as installable apps, but they render differently, which matters for locators (see section 5).
- **Hybrid**: a native shell that shows web content in a WebView (an embedded browser component). Part of the screen is native, part is HTML.
- **Mobile web**: a normal website opened in the phone's browser. Responsive web apps and PWAs (progressive web apps, websites that can be "installed" to the home screen and cache data offline) live here.

**Why it matters on a real team.** The app type decides the tool. Mobile web can be tested mostly with browser tools such as Playwright. Native needs Appium, Espresso or XCUITest. Hybrid needs a tool that can switch between the native layer and the WebView, which Appium does with "contexts" (`NATIVE_APP` and `WEBVIEW_<package>`).

**Common misconceptions.**
- "React Native is a web app inside a WebView." It is not. React Native renders real native views, so you automate it like a native app.
- "Responsive website tested in a narrow desktop browser = mobile tested." Narrow width is one variable. Touch, the on-screen keyboard, the real mobile browser engine and flaky networks are others.

**What a senior answer adds.** Ask what share of users is on each surface, then put most automation on the cheapest layer that can catch the bug. For hybrid apps, test web content through its own web tests and keep Appium for the seams: login hand-off, deep links, native pickers and permission prompts.

---

## 2. What makes mobile testing different from web testing

| Area | Web | Mobile |
|---|---|---|
| Release | Deploy any time, roll back in minutes | Store review, users update when they want; old versions live for months |
| Fragmentation | A few browser engines | Many OS versions, screen sizes, OEM skins (manufacturer changes to Android), chipsets |
| Lifecycle | Tab open or closed | Foreground, background, suspended, killed by the OS, restored |
| Network | Usually stable desktop link | Wi-Fi to cellular hand-off, tunnels, airplane mode, captive portals |
| Permissions | A few browser prompts | Camera, location, notifications, contacts, each with "allow once" or "deny" |
| Input | Mouse and keyboard | Touch, gestures, on-screen keyboard that covers content |
| Resources | Plenty of power and memory | Battery saver, low memory, thermal throttling, low storage |

**Why it matters on a real team.** You cannot hotfix a shipped app binary. A crash on upgrade can sit on users' phones until the next store release is approved and installed. That raises the value of testing before release, especially install, upgrade and lifecycle cases.

**Common misconceptions.** "If it works on my phone it works." One phone is one OS version, one screen and one OEM skin.

**What a senior answer adds.** Pick the device matrix from your own analytics (top devices and OS versions covering most active users), plus the oldest OS version you still support. Review the matrix each quarter. Say you would combine backend feature flags with the app release, so a broken feature can be switched off server-side without a new binary.

---

## 3. Appium architecture

Appium is an open-source automation server. It speaks the W3C WebDriver protocol (the same HTTP+JSON protocol Selenium uses), so any WebDriver client can drive a phone.

```text
 your test (TypeScript, Java, Python...)
        |  WebdriverIO / Appium Java client / Appium Python client
        v
 HTTP + JSON, W3C WebDriver  ->  POST /session, /element, /actions ...
        |
        v
 +-------------------------- Appium server (Node.js, port 4723) ----------------+
 |  core: sessions, routing, capabilities      plugins: optional hooks         |
 |        |                                                                    |
 |        v  picks a driver by platformName + appium:automationName            |
 |  +-------------------------+          +-------------------------+          |
 |  | UiAutomator2 driver     |          | XCUITest driver         |          |
 |  +-------------------------+          +-------------------------+          |
 +-----------|---------------------------------------|------------------------+
             | adb                                    | xcodebuild / usbmux
             v                                        v
   Android device or emulator              iPhone or iOS Simulator
   UiAutomator2 server app (on device)      WebDriverAgent app (on device)
   -> Android UI Automator framework        -> Apple XCTest / XCUIAutomation
```

- **Client**: a library in your language that turns `driver.$('~login').click()` into HTTP calls. The Appium team recommends WebdriverIO for JavaScript and TypeScript.
- **Server**: receives the HTTP calls, creates a session, and routes each command to the right driver.
- **Driver**: the platform-specific part. UiAutomator2 installs a helper app on the Android device that uses Google's UI Automator framework. XCUITest builds and installs WebDriverAgent (WDA), a helper app that uses Apple's XCTest UI testing framework. On real iPhones WDA must be code-signed with your Apple developer team.
- **Capabilities**: a JSON object sent when the session starts. Standard W3C keys (`platformName`, `browserName`) have no prefix. Appium-specific keys use the `appium:` prefix, for example `appium:automationName`, `appium:app`, `appium:udid`, `appium:noReset`.

**Why it matters on a real team.** When a test fails, the layer tells you who to blame. Connection refused means the server is not running. "Could not find a driver" means a driver is not installed. A timeout inside WDA or the UiAutomator2 server is a device-side problem. The Appium server log shows each hop.

**Common misconceptions.**
- "Appium runs on the phone." The server runs on your machine or a farm host; only the small helper app runs on the device.
- "Appium is slow because of HTTP." The HTTP hop is a small part. Slow suites are usually slow locators (XPath), app start-up per test, and fixed sleeps.

**What a senior answer adds.** Appium is black-box: it sees the accessibility tree, not the app's internals, so it cannot know when the app is idle and you must wait on UI state. Name the trade-off: one client and one test language for Android and iOS, at the cost of speed and synchronisation compared with Espresso or XCUITest (section 11).

---

## 4. Appium 2 and later: drivers and plugins

Appium 1 bundled every driver in one package. Appium 2 split them out, and Appium 3 and 4 kept that model:

```bash
npm install -g appium                  # the server only, no drivers
appium driver install uiautomator2     # Android
appium driver install xcuitest         # iOS (macOS + Xcode only)
appium driver list --installed
appium driver doctor uiautomator2      # checks ANDROID_HOME, JAVA_HOME, adb ...
appium plugin install images           # optional: image matching and comparison
appium --use-plugins=images            # plugins are enabled per server start
```

- **Official drivers** (Appium docs, 2026): UiAutomator2, XCUITest, Espresso, Chromium, Gecko, Safari, Mac2, WinCore. Community drivers include Flutter, Roku and others.
- **Official plugins**: execute-driver, images, inspector, relaxed-caps, storage, universal-xml. Community plugins include device-farm, gestures, wait and interceptor.
- Drivers and plugins install into `APPIUM_HOME` (default `~/.appium`), not next to the global `appium` binary. A CI agent with a different home directory will not see drivers you installed by hand.
- **Version coupling**: each driver major version supports a specific Appium major. At 2026-12-07, UiAutomator2 driver 9.0.0 and later only works with Appium 4.
- **Appium 3** made a scope prefix mandatory for insecure features (`--allow-insecure=uiautomator2:adb_shell`) and removed many old JSONWP endpoints. **Appium 4** requires Node `^22.22.2 || ^24.15.0 || >=26.0.0`, is ESM-only, and replaced the Windows driver with WinCore.

**Why it matters on a real team.** Pin the Appium and driver versions in CI the same way you pin npm packages (`appium driver install uiautomator2@<version>`). An unpinned `appium driver update` on a farm host is a classic cause of "nothing changed but everything broke".

**Common misconceptions.** "`npm install -g appium` is enough." It installs a server that cannot automate anything until you add a driver.

**What a senior answer adds.** Treat the Appium stack as infrastructure: one setup script that installs pinned versions, runs `appium driver doctor`, and is used both by laptops and by CI. Consider a project-local `APPIUM_HOME` so each repo controls its own driver versions.

---

## 5. Locator strategies: accessibility id first

| Strategy | WebdriverIO syntax | Android maps to | iOS maps to | Use when |
|---|---|---|---|---|
| accessibility id | `$('~login-button')` | `content-desc` | `name` (accessibilityIdentifier, else label) | First choice. Fast, cross-platform if both apps use the same value |
| id | `$('id=com.example.shoplite:id/login')` | `resource-id` | `name` | Android ids the developers set |
| UiAutomator | `$('android=new UiSelector().text("Apps")')` | UI Automator query | n/a | Android-only text or scroll queries |
| predicate string | `$('-ios predicate string:label == "Login"')` | n/a | NSPredicate | iOS-only attribute queries |
| class chain | `` $('-ios class chain:**/XCUIElementTypeButton[`label == "Login"`]') `` | n/a | XCUITest query | iOS-only hierarchy queries |
| XPath | `$('//android.widget.Button[@text="Login"]')` | XML page source | XML page source | Last resort |

- Accessibility id is fast because the driver asks the platform directly. XPath forces the driver to dump the whole UI tree to XML and search it, which is slow on large screens and slowest on iOS.
- On React Native, `testID` becomes the iOS `accessibilityIdentifier` and the Android `resource-id` (the exact mapping has changed between RN versions, so check yours). Flutter needs the Flutter driver or semantics labels.
- Use Appium Inspector (a desktop app, or the `inspector` plugin) to view the tree and try locators against a live session.

**Why it matters on a real team.** Locators are the biggest source of flaky and slow mobile tests. Asking developers to add stable accessibility ids is a small change that makes tests faster and helps screen-reader users at the same time.

**Common misconceptions.**
- "Text locators are fine." Text changes with copy edits and every language you localise into.
- "Accessibility id is only for accessibility." It is a test hook too, but do not overwrite a meaningful screen-reader label with a machine id like `btn_1`. On iOS use `accessibilityIdentifier`, which screen readers do not read out.

**What a senior answer adds.** Agree a naming contract with developers (`screen.element`, for example `login.submit`), add a lint rule or code review check, and track how many locators in the suite are XPath. That count is a useful quality metric for the framework.

---

## 6. Emulators, simulators and real devices

| | Android Emulator | iOS Simulator | Real device |
|---|---|---|---|
| What it is | Full Android system image running in a virtual machine | macOS app that runs iOS app builds compiled for the Mac's CPU; not a full phone OS | The actual hardware |
| Host | macOS, Windows, Linux | macOS only (Xcode) | Any, via USB or a farm |
| Hardware | Camera, GPS, battery, calls are simulated through the emulator console | Location, push and permissions via `xcrun simctl`; no real camera, cellular or Bluetooth | Everything real, including OEM changes, thermal limits and memory pressure |
| Speed and cost | Free, scriptable, parallel on one machine (RAM limited) | Free, fast, parallel | Costly to buy and maintain; farms charge per minute or per device |
| Best for | Most functional automation, every PR | Most functional automation, every PR | Release sign-off, performance, camera, biometrics, push, OEM bugs |

**Why it matters on a real team.** Most UI automation runs on emulators and simulators because they are cheap, reset cleanly and fit in CI. Real devices find a different class of bug: OEM keyboards, aggressive battery savers that kill background work, slow CPUs that expose race conditions, camera and Bluetooth behaviour.

**Common misconceptions.**
- "Simulator and emulator are the same thing." The Android Emulator runs a full system image; the iOS Simulator runs Mac-compiled builds on top of macOS. That is why some iOS bugs (memory limits, certain hardware APIs) never show on the Simulator.
- "Real devices are always better." They are slower to provision, harder to reset and flakier on USB. Use them where they add signal.

**What a senior answer adds.** A pyramid: unit and component tests on the JVM or Mac, UI automation on emulators and simulators per pull request, a nightly or pre-release run on a small real-device matrix, and manual exploratory sessions on the top devices before a store release.

---

## 7. Device farms

A device farm is a rack of real phones (and often emulators) you rent through an API. Examples include BrowserStack App Automate, Sauce Labs Real Device Cloud, AWS Device Farm and Firebase Test Lab.

```text
 CI job --upload app.apk / app.ipa--> farm storage  -> returns app id
 CI job --WebDriver session (caps: device, OS, app id)--> farm hub
                                                        -> allocates a phone
                                                        -> runs Appium (or Espresso/XCUITest)
                                                        -> records video, device logs, network log
 CI job <--results, links to video and logs-------------
```

- Appium-based farms take a remote hub URL and vendor capabilities (for example a `bstack:options` or `sauce:options` object). Your tests stay the same; only the capabilities change.
- Some farms run native framework tests instead of Appium. Firebase Test Lab, for example, runs Android instrumentation tests (Espresso, UI Automator), its Robo crawler, and iOS XCTest.

**Why it matters on a real team.** A farm gives breadth (many models and OS versions) and artefacts (video, logs) without owning hardware. The costs are queue time, per-minute pricing, slower sessions than a local emulator, and sending your app build to a third party.

**Common misconceptions.** "Run everything on every device." Cost and time grow with every device. Run a smoke set across the matrix and the full suite on one or two reference devices.

**What a senior answer adds.** Make the device list data-driven from analytics, cap parallel sessions to your plan, quarantine devices that are flaky in the farm rather than retrying blindly, and check data rules (test accounts only, no production data in uploaded builds).

---

## 8. Gestures

Touch input is not a mouse click. Appium supports three levels:

1. **Element commands**: `click()` on an element is a tap.
2. **Driver gesture helpers**: UiAutomator2 has `mobile: swipeGesture`, `mobile: scrollGesture`, `mobile: longClickGesture`, `mobile: dragGesture`, `mobile: pinchOpenGesture` and more. XCUITest has its own `mobile:` gesture methods. They are simpler and more reliable than hand-built actions.
3. **W3C Actions**: a low-level list of pointer moves, downs, pauses and ups. Portable across drivers, verbose, and sensitive to coordinates and timing.

```ts
// UiAutomator2: swipe up inside a list element, 75% of its height
await driver.execute('mobile: swipeGesture', {
  elementId: await list.elementId,
  direction: 'up',
  percent: 0.75,
});
```

**Why it matters on a real team.** Gesture code built on screen coordinates breaks on the next screen size. Element-relative gestures (pass `elementId`) survive device changes.

**Common misconceptions.** "Scrolling to an element works like on the web." Native lists (RecyclerView on Android, UITableView or SwiftUI List on iOS) only create views for visible rows. An element below the fold does not exist in the tree until you scroll to it.

**What a senior answer adds.** Wrap gestures in a small helper (`scrollUntilVisible(locator, maxSwipes)`) with a swipe limit, so a missing element fails fast with a clear message instead of swiping forever.

---

## 9. App lifecycle and interrupts

```text
 not running --launch--> foreground (active) --home / call / other app--> background
      ^                         ^                                              |
      |                         +---------------- return ----------------------+
      |                                                                        |
      +---------- OS kills process to free memory ("process death") <----------+
                  user returns: app must restore the screen and its state
```

Interrupts to test: incoming call, notification or alarm, switching apps, locking the screen, rotation, permission revoked in Settings while the app is in the background, low battery or battery saver, network loss or switch, low storage, system language change, and process death.

How to trigger them:

| Interrupt | Android | iOS Simulator |
|---|---|---|
| Background then resume | `mobile: backgroundApp` with `seconds` | `mobile: backgroundApp` (XCUITest driver) |
| Incoming call | `adb emu gsm call 5551234` or `mobile: gsmCall` (emulator only) | Not available |
| Battery level | `adb emu power capacity 5` (emulator), `adb shell dumpsys battery set level 5` | Not available |
| Network | `mobile: setConnectivity`, `adb shell svc wifi disable`, `adb emu network speed edge` | Host network tools; no per-simulator switch |
| Process death | Background the app, then `adb shell am kill <package>`, or turn on "Don't keep activities" | Terminate from Xcode or `xcrun simctl terminate`, then relaunch |
| Location | `adb emu geo fix <lon> <lat>` (longitude first) | `xcrun simctl location booted set <lat>,<lon>` (recent Xcode) |

**Why it matters on a real team.** Lifecycle bugs are the most common mobile-only crash class: a form that loses typed data after a call, a payment screen that restarts after the OS reclaims memory, a token refresh that fires twice on resume.

**Common misconceptions.** "Background and resume is the same as process death." Backgrounding keeps the process in memory. Process death destroys it, and the app must rebuild from saved state. Test both.

**What a senior answer adds.** Make a short "interrupt checklist" part of the definition of done for any screen that holds user input or money, automate the top three (background/resume, process death, network loss), and keep the rest as exploratory charters on real devices.

---

## 10. Mobile-specific test types

- **Install, upgrade, uninstall**: fresh install; upgrade from the last one or two store versions with real user data (`adb install -r new.apk` keeps data); database migrations; logged-in state survives upgrade; uninstall then reinstall starts clean.
- **Battery and power**: battery saver and Doze (Android's deep sleep mode that defers background work; force it with `adb shell dumpsys deviceidle force-idle`), background jobs still finish later, no runaway location or wake locks.
- **Offline and poor network**: launch offline, lose network mid-request, slow 2G-like speeds, recovery when the network returns, no duplicate submissions on retry.
- **Deep links**: a URI that opens a specific screen. Custom schemes (`shoplite://product/42`) and verified web links (Android App Links, iOS Universal Links). Test logged in and logged out, app installed and not installed, app cold and warm.
- **Push notifications**: received in foreground, background and killed states; tapping opens the right screen; permission denied; badge counts. On the iOS Simulator, `xcrun simctl push booted <bundle-id> payload.apns` delivers a test payload.
- **Permissions**: allow, deny, "allow once", "don't ask again", and revoked later in Settings.
- **Device variety**: screen sizes, notches and cut-outs, font scaling (large text), dark mode, right-to-left languages, orientation.
- **Performance**: cold start time, memory, frame drops on scroll, app size. Measure on real devices, compare release to release.

**Why it matters on a real team.** These are the test types a web-only tester forgets, and they are where store reviews come from ("app logged me out after update").

**Common misconceptions.** "Upgrade testing = install the new build." A fresh install never runs the migration code that existing users hit.

**What a senior answer adds.** Keep a copy of the last released builds as test artefacts so upgrade tests are reproducible, and add an automated "upgrade from N-1 with seeded data" job before each release.

---

## 11. Espresso and XCUITest vs Appium

| | Espresso (Android) | XCUITest (iOS) | Appium |
|---|---|---|---|
| Box | Gray-box: runs inside the app process | Black-box UI test process, with app access in-repo | Black-box: separate process over WebDriver |
| Language | Kotlin / Java | Swift / Objective-C | Any WebDriver client language |
| Synchronisation | Waits for the main thread and registered idling resources automatically | Waits for app idle in many cases | Your waits; no idea when the app is busy |
| Speed | Fast | Fast | Slower per step |
| Platforms | Android only | Apple only | Android and iOS with one client API |
| Who writes it | Usually app developers, in the app repo | Usually app developers, in the app repo | Often QA, in a separate test repo |
| Needs app source | Yes, built into a test APK | Yes, a UI test target in Xcode | No, any built app |

**Why it matters on a real team.** The choice is often about people, not tools. If developers will own UI tests, native frameworks give faster, less flaky tests in their language. If a separate QA team owns end-to-end tests across both platforms, Appium lets them share one language and much of the test logic.

**Common misconceptions.** "Appium is outdated." It is the standard cross-platform option and is actively maintained. "Espresso tests are unit tests." They are UI tests that run on a device or emulator.

**What a senior answer adds.** Many teams mix them: Espresso and XCUITest for screen-level tests owned by developers in the pull request, plus a thin Appium (or farm) layer for cross-platform end-to-end journeys. Note that Appium also has an Espresso driver, which gives gray-box sync with WebDriver clients, at the cost of needing a build compatible with the app.

---

## 12. Playwright mobile emulation and its limits

Playwright can emulate a phone for **websites**. A device descriptor such as `devices['Pixel 7']` sets the user agent, viewport, screen size, device scale factor, `isMobile` and `hasTouch`, and chooses a default engine (Chromium for Pixel, WebKit for iPhone).

What it gives you (verified in this domain's labs with Playwright 1.65.2):
- The page sees the emulated viewport, pixel ratio, touch support and coarse pointer.
- `isMobile` makes the browser honour `<meta name="viewport">`. A page without that tag is laid out 980 px wide, just as on a real phone.
- `locator.tap()` works; without `hasTouch` it fails with "The page does not support tap".
- Geolocation, permissions, locale, time zone, colour scheme and offline mode can be set per context.

What it does not give you:
- **Not a real mobile browser.** `iPhone 13` runs Playwright's WebKit build on your desktop OS, not Safari on iOS. `Pixel 7` runs desktop Chromium with a different user agent, not Chrome on Android.
- **The host leaks through.** In the labs, `navigator.platform` was `MacIntel` for both Pixel 7 and iPhone 13 on a Mac. WebKit also reported `navigator.maxTouchPoints` as 0 even with touch enabled.
- **No native apps, no WebViews inside apps** (Android WebView automation in Playwright is experimental and limited), no OS dialogs, no on-screen keyboard, no push, no app lifecycle, no real CPU or memory limits.
- **Rotation** is a viewport resize, not a device rotation event sequence.
- **Engine differences show up as different errors.** The offline reload lab fails with `ERR_INTERNET_DISCONNECTED` in Chromium but "WebKit encountered an internal error" in WebKit.

**Why it matters on a real team.** Emulation is a cheap, fast first filter for responsive layout and touch handlers on every pull request. It does not replace a small run on real mobile browsers before a release.

**Common misconceptions.** "We test iPhone because we run the iPhone project." You test a WebKit build with an iPhone-sized viewport.

**What a senior answer adds.** Name the layers: Playwright mobile projects on every PR, a real-device mobile browser run (farm or Appium with `browserName: 'Safari'` / `'Chrome'`) nightly, and native app automation only if there is a native app.
