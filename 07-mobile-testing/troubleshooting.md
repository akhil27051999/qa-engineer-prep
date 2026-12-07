# Mobile testing: troubleshooting

> Thirteen problems you will hit with Appium, emulators, device farms and Playwright mobile emulation, each with checks, causes, fix and prevention. Mostly `[2-4]`.

Commands assume an Android SDK with `platform-tools` on your `PATH`, Appium 4 with the UiAutomator2 driver, and Xcode for the iOS items. Error text is quoted as it commonly appears; exact wording changes between Appium and driver versions.

---

## 1. "Could not find a driver for automationName 'UiAutomator2'"

**Symptom**: the session never starts. The client shows a 500 error, and the Appium log says no installed driver matches the capabilities.

**First checks**
- `appium driver list --installed`: shows which drivers this Appium installation can see.
- `echo $APPIUM_HOME`: drivers live in `APPIUM_HOME` (default `~/.appium`); a different value means a different, possibly empty, driver set.
- Read the capabilities your client sent (first lines of the Appium log for the session): confirms `platformName` and `appium:automationName` are spelled as the driver expects.

**Likely causes**
1. The driver was never installed on this machine or CI agent.
2. The CI user has a different home directory or `APPIUM_HOME` from the user who installed the driver.
3. Typo or missing `appium:` prefix on `automationName`.
4. Driver major version does not match the Appium major (for example an Appium 3 install with a driver version that needs Appium 4).

**Fix**: quick unblock, `appium driver install uiautomator2` as the same user and `APPIUM_HOME` that runs the server. Real fix: install pinned driver versions in the CI setup script and check `appium driver doctor uiautomator2` before tests.

**Prevent**: one setup script used by laptops and CI; pin versions (`appium driver install uiautomator2@<version>`); print `appium -v` and `appium driver list --installed` at the start of every CI job.

---

## 2. Environment not set up: ANDROID_HOME, JAVA_HOME, adb

**Symptom**: session fails with messages such as "Neither ANDROID_HOME nor ANDROID_SDK_ROOT environment variable was exported" or "Could not find 'adb'".

**First checks**
- `appium driver doctor uiautomator2`: lists each prerequisite as passed or failed.
- `echo $ANDROID_HOME $JAVA_HOME`: both should print real paths.
- `ls "$ANDROID_HOME/platform-tools/adb"`: proves the SDK path is right.
- `java -version`: a JDK must be on the path, not only a JRE.

**Likely causes**
1. Variables are set in `.zshrc` but the Appium server was started from an IDE, service or CI step that does not read it.
2. Android Studio installed the SDK in a different folder than the one exported.
3. JDK missing after an OS upgrade.

**Fix**: export the variables in the same shell that starts Appium, then restart the server. On macOS the default SDK path is `~/Library/Android/sdk`.

**Prevent**: set the variables in the CI job definition, not only in a profile file; run `appium driver doctor` as the first CI step.

---

## 3. Device not found, "unauthorized" or "offline"

**Symptom**: Appium reports it cannot find a connected device, or the session starts on the wrong one.

**First checks**
- `adb devices -l`: lists each device with state `device`, `unauthorized` or `offline`.
- `adb kill-server && adb start-server`: restarts the adb daemon, which clears many stuck states.
- `adb -s <serial> shell getprop sys.boot_completed`: prints `1` once an emulator has fully booted.

**Likely causes**
1. Real device: USB debugging prompt not accepted ("unauthorized").
2. Emulator still booting when the test starts.
3. Several devices attached and no `appium:udid` set, so Appium picks one.
4. Bad cable or a USB hub that drops power.

**Fix**: accept the RSA prompt on the phone, wait for `sys.boot_completed` to be `1`, set `appium:udid` to the serial from `adb devices`.

**Prevent**: CI script waits for boot (`adb wait-for-device` plus a `sys.boot_completed` loop); always pass `appium:udid` when more than one device can be attached.

---

## 4. Element found in Appium Inspector, but not in the test

**Symptom**: `element ("~checkout") still not displayed after 10000ms` or `NoSuchElementError`, although the locator works in Inspector.

**First checks**
- `await driver.getPageSource()` saved to a file at the failure point: shows the real tree the test saw.
- Take a screenshot at failure (WebdriverIO `driver.saveScreenshot('fail.png')`): shows which screen you were actually on.
- `await driver.getContexts()`: in a hybrid app, shows whether you are in `NATIVE_APP` or a `WEBVIEW_*` context.

**Likely causes**
1. Timing: the test looked before the screen finished loading.
2. The element is below the fold in a native list and has not been created yet.
3. Wrong context in a hybrid app.
4. A different screen size or language than the one you inspected on.
5. A popup (permission, rating prompt, keyboard) covering or replacing the screen.

**Fix**: wait for a state (`waitForDisplayed`) instead of sleeping; scroll with a bounded helper; switch context; dismiss known popups.

**Prevent**: accessibility ids instead of text or XPath; a page-source and screenshot attachment on every failure; inspect on the same device profile CI uses.

---

## 5. Flaky taps and assertions because of animations

**Symptom**: a tap sometimes lands on nothing, or an assertion reads the old value. Re-running passes.

**First checks**
- `adb shell settings get global window_animation_scale`: `1.0` means animations are on.
- Run with video recording (farm option or `adb shell screenrecord /sdcard/run.mp4`): shows whether a transition was mid-flight at the tap.

**Likely causes**
1. System animations on, so the element moves while being tapped.
2. The app's own animations (skeleton loaders, transitions) not awaited.
3. Fixed `pause()` calls that are sometimes too short.

**Fix**:
```bash
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell settings put global animator_duration_scale 0
```
Then replace pauses with waits on the final state.

**Prevent**: disable animations in the emulator setup script; ask developers for a test build flag that turns off app animations; track retry counts per test so flaky tests are visible.

---

## 6. Hybrid app: cannot reach the WebView

**Symptom**: `getContexts()` returns only `NATIVE_APP`, or switching fails with a ChromeDriver error such as "No Chromedriver found that can automate Chrome '<version>'".

**First checks**
- `await driver.getContexts()`: are any `WEBVIEW_*` contexts listed?
- `adb shell dumpsys package com.google.android.webview | grep versionName`: WebView version on the device.
- Appium server log around the context switch: shows which ChromeDriver it tried.

**Likely causes**
1. WebView debugging not enabled in the build (`WebView.setWebContentsDebuggingEnabled(true)` on Android; `isInspectable = true` on iOS 16.4+).
2. ChromeDriver major version does not match the device WebView.
3. The WebView has not loaded yet when you switch.

**Fix**: use a debug or test build with debugging enabled; let the driver download a matching ChromeDriver by starting Appium with `--allow-insecure=uiautomator2:chromedriver_autodownload` (Appium 3+ requires the driver prefix); wait until the context appears before switching.

**Prevent**: make "WebView debugging on in test builds" a build requirement; pin the emulator system image so its WebView version is stable.

---

## 7. iOS real device: WebDriverAgent will not build or launch

**Symptom**: session creation fails with `xcodebuild failed with code 65` or a signing error.

**First checks**
- `appium driver doctor xcuitest`: checks Xcode and related tools.
- `xcodebuild -version`: confirms the active Xcode.
- `xcrun xctrace list devices`: shows whether the Mac sees the phone.
- Appium log lines from `xcodebuild`: the real signing or provisioning error is printed there.

**Likely causes**
1. WDA is not signed with a valid team (`appium:xcodeOrgId`, `appium:xcodeSigningId`, `appium:updatedWDABundleId` missing or wrong).
2. Developer Mode is off on the phone, or the developer certificate is not trusted on it.
3. Xcode version does not support the phone's iOS version.

**Fix**: open WDA's Xcode project from the driver folder, set the team, build once to the device, trust the certificate on the phone, then rerun.

**Prevent**: a dedicated signing setup for test devices documented in the repo; for most teams, run iOS real-device tests on a farm that handles signing.

---

## 8. Passes on the emulator, fails on a real device or the farm

**Symptom**: green locally, red on a specific device model in the farm.

**First checks**
- Farm video and device logs for the failed session: shows what was on screen.
- `adb -s <serial> shell getprop ro.build.version.release` and `ro.product.model`: exact OS and model.
- `adb logcat -d | grep -i -E "FATAL|ANR"`: crashes or "app not responding" events.

**Likely causes**
1. Permission or OEM dialog that the emulator never shows.
2. On-screen keyboard covers the button on a shorter screen.
3. Slower device exposes a race that the fast emulator hides.
4. OEM battery optimisation kills background work.
5. A real bug on that OS or vendor.

**Fix**: reproduce on that device model by hand first; if it is a test issue, add a state wait or hide the keyboard (`driver.execute('mobile: hideKeyboard')` on UiAutomator2); if it is an app bug, file it with the video and logcat.

**Prevent**: include at least one low-end device and one non-Google OEM in the nightly matrix; grant permissions explicitly in setup rather than relying on the emulator default.

---

## 9. Permission dialog blocks the test

**Symptom**: test stalls on the first screen that uses camera, location or notifications.

**First checks**
- Screenshot at failure: shows the system dialog.
- `adb shell dumpsys package com.example.shoplite | grep permission`: which permissions are granted.

**Likely causes**
1. No `appium:autoGrantPermissions` and no step that handles the dialog.
2. Android 13+ notification permission (`POST_NOTIFICATIONS`) is a new runtime prompt.
3. On iOS, permission alerts are system alerts outside the app.

**Fix**: Android, set `appium:autoGrantPermissions: true` or `adb shell pm grant com.example.shoplite android.permission.ACCESS_FINE_LOCATION`. iOS Simulator, `xcrun simctl privacy booted grant location <bundle-id>`, or the XCUITest driver's `appium:autoAcceptAlerts`.

**Prevent**: decide per test whether the permission flow is under test. Grant in setup for unrelated tests; write dedicated tests for allow, deny and "don't ask again".

---

## 10. Session disconnects after switching the network off

**Symptom**: the test turns Wi-Fi off to test offline mode, and the next command fails because the session is gone.

**First checks**
- Appium log at the disconnect: shows the UiAutomator2 server stopped responding.
- `adb shell dumpsys connectivity | head -40`: current network state.

**Likely causes**
1. The UiAutomator2 driver docs warn that `mobile: setConnectivity` can make Android stop the on-device server, ending the session.
2. On a real device connected over Wi-Fi adb, turning Wi-Fi off cuts adb itself.

**Fix**: on an emulator, prefer `adb emu network speed` or `mobile: networkSpeed` to simulate bad networks; for full offline, follow the driver's advice: quit the session, restore connectivity, reconnect with `appium:noReset: true` to check the app's state.

**Prevent**: keep network-loss tests in their own spec with this reconnect pattern; on real devices use USB adb, never Wi-Fi adb, for network tests.

---

## 11. State leaks between tests

**Symptom**: a test passes alone and fails in the suite because the user is already logged in, or a cart is not empty.

**First checks**
- The session capabilities: `appium:noReset` and `appium:fullReset` values.
- `adb shell run-as com.example.shoplite ls shared_prefs` (debug builds only): shows saved app data.

**Likely causes**
1. `noReset: true` reuses app data across sessions for speed.
2. Tests depend on order.
3. Backend test account shared by parallel runs.

**Fix**: `await driver.execute('mobile: clearApp', { appId: 'com.example.shoplite' })` (UiAutomator2) before the test, or start a fresh session with `noReset: false`.

**Prevent**: decide reset policy per suite; one test account per parallel worker; API-based setup of the state each test needs.

---

## 12. Deep link opens the browser or a chooser, not the app

**Symptom**: `adb shell am start -a android.intent.action.VIEW -d "https://shoplite.example.com/product/42"` opens Chrome or a "Open with" dialog.

**First checks**
- `adb shell pm get-app-links com.example.shoplite`: shows whether the app's web domains are verified (Android 12+).
- `adb shell am start -W -a android.intent.action.VIEW -d "shoplite://product/42" com.example.shoplite`: tests the custom scheme directly against your package.
- Check the app's `AndroidManifest.xml` intent filters for the scheme, host and path.

**Likely causes**
1. App Links verification failed (missing or wrong `assetlinks.json` on the domain), so Android does not trust the app for those URLs.
2. Intent filter does not match the path.
3. Test build has a different package id or signing key than the one in `assetlinks.json`.

**Fix**: for the test, pass the package name so the intent goes to your app; for the real problem, fix the intent filter or the `assetlinks.json` fingerprint for the test build's signing key.

**Prevent**: automated deep-link tests for each documented link, cold and warm start, logged in and out; a check in CI that `assetlinks.json` contains the release signing fingerprint.

---

## 13. Playwright "iPhone" tests pass, real iPhone users report a bug

**Symptom**: layout or input bug reported from Safari on iOS; the Playwright `iPhone` project is green.

**First checks**
- `npx playwright test --project=<iphone-project> --headed`: watch what Playwright actually renders.
- Print `navigator.userAgent` and `navigator.platform` in a test: the platform shows the host OS, proving this is not iOS.
- Reproduce on a real iPhone or a farm Safari session.

**Likely causes**
1. Playwright WebKit on macOS or Linux is not Safari on iOS (different version, no iOS-specific behaviour).
2. iOS-only behaviour: the on-screen keyboard resizing the viewport, `100vh` with the browser toolbar, input zoom on fields with font size below 16 px.
3. The page is missing `<meta name="viewport">`, so real phones render it 980 px wide.

**Fix**: reproduce on real Safari, write a failing test where possible (layout checks at the right viewport), fix the CSS.

**Prevent**: keep Playwright mobile projects for fast feedback, and add a pre-release run on real iOS Safari via a farm or Appium with `browserName: 'Safari'`.
