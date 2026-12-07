# Mobile testing: cheatsheet

> One page of commands, capabilities, locators and checklists for Appium, adb, simctl and Playwright mobile emulation. All levels; versions as of 2026-12-07 (Appium 4, UiAutomator2 driver 10.x, Playwright 1.65).

## Appium server, drivers, plugins

```bash
npm install -g appium                      # server only (Appium 4 needs Node ^22.22.2 || ^24.15.0 || >=26)
appium driver install uiautomator2         # Android
appium driver install xcuitest             # iOS, macOS + Xcode only
appium driver install uiautomator2@<ver>   # pin a version
appium driver list --installed
appium driver doctor uiautomator2          # prerequisites check
appium driver update uiautomator2
appium plugin install images               # also: execute-driver, inspector, relaxed-caps, storage, universal-xml
appium --use-plugins=images
appium --port 4724                         # second server for a parallel worker
appium --allow-insecure=uiautomator2:chromedriver_autodownload   # Appium 3+: scope prefix required
curl -s http://127.0.0.1:4723/status       # is the server up?
```

Drivers and plugins live in `APPIUM_HOME` (default `~/.appium`).

## Capabilities (UiAutomator2)

```ts
{
  platformName: 'Android',
  'appium:automationName': 'UiAutomator2',
  'appium:udid': 'emulator-5554',          // pick a device when several are attached
  'appium:app': '/abs/path/app-debug.apk', // or appPackage + appActivity for an installed app
  'appium:appPackage': 'com.example.shoplite',
  'appium:appActivity': '.MainActivity',
  'appium:noReset': true,                  // keep app data between sessions
  'appium:fullReset': false,               // true = uninstall and reinstall
  'appium:autoGrantPermissions': true,
  'appium:systemPort': 8201,               // unique per parallel session
  'appium:avd': 'shoplite_api35',          // driver boots this emulator if not running
}
```

iOS (XCUITest) uses `'appium:automationName': 'XCUITest'`, `'appium:bundleId'`, `'appium:udid'`, and for real devices `'appium:xcodeOrgId'` plus `'appium:updatedWDABundleId'`.

## Locators, best first (WebdriverIO syntax)

| Strategy | Example |
|---|---|
| accessibility id | `$('~login.submit')` |
| Android resource id | `$('id=com.example.shoplite:id/submit')` |
| UiAutomator | `$('android=new UiSelector().text("Apps")')` |
| UiScrollable | `$('android=new UiScrollable(new UiSelector().scrollable(true)).scrollIntoView(new UiSelector().text("About phone"))')` |
| iOS predicate | `$('-ios predicate string:label == "Log in" AND type == "XCUIElementTypeButton"')` |
| iOS class chain | `` $('-ios class chain:**/XCUIElementTypeButton[`label == "Log in"`]') `` |
| XPath (last resort) | `$('//android.widget.Button[@text="Log in"]')` |

## UiAutomator2 `mobile:` commands used most

```ts
await driver.execute('mobile: swipeGesture', { elementId, direction: 'up', percent: 0.75 });
await driver.execute('mobile: scrollGesture', { elementId, direction: 'down', percent: 1.0 });
await driver.execute('mobile: longClickGesture', { elementId });
await driver.execute('mobile: backgroundApp', { seconds: 3 });
await driver.execute('mobile: terminateApp', { appId: 'com.example.shoplite' });
await driver.execute('mobile: activateApp', { appId: 'com.example.shoplite' });
await driver.execute('mobile: clearApp', { appId: 'com.example.shoplite' });
await driver.execute('mobile: deepLink', { url: 'shoplite://product/42', package: 'com.example.shoplite' });
await driver.execute('mobile: setConnectivity', { wifi: false, data: false }); // may drop the session
await driver.execute('mobile: networkSpeed', { speed: 'edge' });                 // emulator only
await driver.execute('mobile: gsmCall', { phoneNumber: '5551234', action: 'call' }); // emulator only
await driver.execute('mobile: powerCapacity', { percent: 5 });                   // emulator only
await driver.execute('mobile: hideKeyboard');
await driver.execute('mobile: getCurrentPackage');
await driver.getContexts();  await driver.switchContext('WEBVIEW_com.example.shoplite');
```

## Android emulator and adb

```bash
emulator -list-avds
emulator -avd <name> -no-snapshot -no-boot-anim [-no-window]
adb devices -l
adb -s <serial> shell getprop sys.boot_completed        # 1 = ready
adb install app.apk          adb install -r app-v2.apk   # -r = upgrade, keep data
adb uninstall com.example.shoplite
adb shell pm clear com.example.shoplite                 # wipe app data
adb shell pm grant com.example.shoplite android.permission.ACCESS_FINE_LOCATION
adb shell am start -W -a android.intent.action.VIEW -d "shoplite://product/42" com.example.shoplite
adb shell pm get-app-links com.example.shoplite          # App Links verification (Android 12+)
adb shell am kill com.example.shoplite                  # process death (app must be in background)
adb shell settings put global always_finish_activities 1 # "Don't keep activities" on
adb shell settings put global window_animation_scale 0   # + transition_ and animator_duration_scale
adb shell dumpsys battery set level 5 ; adb shell dumpsys battery reset
adb shell dumpsys deviceidle force-idle                  # Doze
adb shell svc wifi disable ; adb shell svc data disable
adb emu gsm call 5551234 ; adb emu power capacity 5 ; adb emu network speed edge
adb emu geo fix 13.405 52.52                             # longitude first
adb logcat -d | grep -i -E "FATAL|ANR"
adb exec-out screencap -p > screen.png
```

## iOS Simulator (`xcrun simctl`)

```bash
xcrun simctl list devices booted
xcrun simctl boot "iPhone 16"
xcrun simctl install booted ShopLite.app
xcrun simctl launch booted com.example.shoplite
xcrun simctl terminate booted com.example.shoplite
xcrun simctl openurl booted "shoplite://product/42"
xcrun simctl push booted com.example.shoplite payload.apns
xcrun simctl privacy booted grant location com.example.shoplite
xcrun simctl location booted set 52.52,13.405            # recent Xcode
xcrun simctl io booted screenshot screen.png
xcrun simctl erase all                                   # reset (simulators must be shut down)
```

## Playwright mobile emulation

```ts
projects: [
  { name: 'pixel7', use: { ...devices['Pixel 7'] } },        // Chromium
  { name: 'iphone13', use: { ...devices['iPhone 13'] } },    // WebKit, not iOS Safari
  { name: 'pixel7-land', use: { ...devices['Pixel 7 landscape'] } },
]
test.use({ geolocation: { latitude: 52.52, longitude: 13.405 }, permissions: ['geolocation'],
           locale: 'de-DE', timezoneId: 'Europe/Berlin', colorScheme: 'dark' });
await locator.tap();                       // needs hasTouch
await context.setOffline(true);
await page.setViewportSize({ width: 839, height: 412 });   // "rotate" = resize only
```

Limits: no real iOS Safari or Android Chrome, host OS leaks (`navigator.platform`), no on-screen keyboard, no OS dialogs, no push, no app lifecycle, no real CPU or memory limits.

## Mobile test checklist (per feature)

- [ ] Small and large screen, notch, landscape, large font, dark mode, RTL language
- [ ] Permission allow, deny, "don't ask again", revoked in Settings
- [ ] Background/resume, process death, incoming call, lock screen
- [ ] Offline at start, network lost mid-request, slow network, recovery, no double submit
- [ ] Deep link: cold and warm start, logged in and out
- [ ] Push: foreground, background, killed; tap opens right screen
- [ ] Upgrade from N-1 with data; fresh install; uninstall/reinstall
- [ ] Low battery / battery saver / Doze: background work completes later
- [ ] Accessibility: screen reader labels, touch target size, contrast
- [ ] Release build: crash reporting on, no debug flags, analytics events fire
