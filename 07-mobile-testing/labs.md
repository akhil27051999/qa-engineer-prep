# Mobile testing: labs

> Nine hands-on drills: six Playwright mobile-web emulation labs that run on any laptop, and three Appium labs that need Android Studio. Labs 1–4 suit `[0-2]`, labs 5–7 `[2-4]`, labs 8–9 `[4-5]` habits (environment as code, lifecycle coverage).

**What was verified.** Labs 1–6 were run on 2026-12-07 with Playwright 1.65.2, Node 26.7.0, Chromium and WebKit on macOS; the Verify output below is copied from those runs. Labs 7–9 were **not** run (no Android SDK on the test machine); their commands follow the Appium 4 and UiAutomator2 driver docs as of that date. The WebdriverIO script in lab 8 was run without a device only to check that it loads and reaches the Appium URL (it fails with `ECONNREFUSED`, as expected with no server).

---

## Shared setup for labs 1–6

```bash
mkdir mobile-lab && cd mobile-lab
npm init -y
npm install -D @playwright/test
npx playwright install chromium webkit
mkdir tests
```

Create `playwright.config.ts`:

```ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  reporter: 'list',
  use: { trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'pixel7', use: { ...devices['Pixel 7'] } },
    { name: 'iphone13', use: { ...devices['iPhone 13'] } }, // WebKit engine
  ],
});
```

Practice targets: `https://www.saucedemo.com` (has a mobile viewport meta tag) and `https://demo.playwright.dev/todomvc` (has none, which lab 1 uses on purpose).

---

## Lab 1 `[0-2]` What does the page see on an emulated phone?

**Goal**: prove that a device descriptor changes what the website sees: width, pixel ratio, touch and pointer type.

**Setup**: shared setup above.

**Steps**

1. Create `tests/device.spec.ts`:

```ts
import { test, expect } from '@playwright/test';

test('page sees the emulated device', async ({ page }, testInfo) => {
  await page.goto('https://www.saucedemo.com');

  const seen = await page.evaluate(() => ({
    width: window.innerWidth,
    dpr: window.devicePixelRatio,
    touch: 'ontouchstart' in window,
    coarsePointer: matchMedia('(pointer: coarse)').matches,
  }));
  console.log(testInfo.project.name, JSON.stringify(seen));

  const use = testInfo.project.use;
  expect(seen.width).toBe(use.viewport!.width);
  expect(seen.dpr).toBe(use.deviceScaleFactor ?? 1);
  expect(seen.touch).toBe(!!use.hasTouch);
  expect(seen.coarsePointer).toBe(!!use.isMobile);
});
```

2. Run it in all three projects.

**Verify**

```bash
npx playwright test tests/device.spec.ts
```

Expected (order may vary):

```text
pixel7 {"width":412,"dpr":2.625,"touch":true,"coarsePointer":true}
desktop {"width":1280,"dpr":1,"touch":false,"coarsePointer":false}
iphone13 {"width":390,"dpr":3,"touch":true,"coarsePointer":true}
  3 passed
```

**Break it**: change the URL to `https://demo.playwright.dev/todomvc` and run `--project=pixel7`. It fails with `Expected: 412` / `Received: 981`. That page has no `<meta name="viewport">`, so a mobile browser lays it out about 980 px wide and shrinks it, exactly as a real phone would. This is a real mobile bug class, and emulation with `isMobile: true` is what exposes it. Put the URL back.

---

## Lab 2 `[0-2]` Tap instead of click

**Goal**: drive a page with touch events and see what happens when the context has no touch support.

**Setup**: shared setup.

**Steps**

1. Create `tests/tap.spec.ts`:

```ts
import { test, expect } from '@playwright/test';

test('log in with taps', async ({ page }) => {
  await page.goto('https://www.saucedemo.com');

  await page.getByPlaceholder('Username').tap();
  await page.getByPlaceholder('Username').fill('standard_user');
  await page.getByPlaceholder('Password').fill('secret_sauce');
  await page.getByRole('button', { name: 'Login' }).tap();

  await expect(page.locator('[data-test="title"]')).toHaveText('Products');
});
```

**Verify**

```bash
npx playwright test tests/tap.spec.ts --project=pixel7 --project=iphone13
```

Expected: `2 passed`.

**Break it**: run `npx playwright test tests/tap.spec.ts --project=desktop`. It fails with:

```text
Error: locator.tap: The page does not support tap. Use hasTouch context option to enable touch support.
```

A desktop context has `hasTouch: false`. Tests that must run everywhere should use `click()`; use `tap()` only in mobile projects when you want to exercise touch handlers.

---

## Lab 3 `[0-2]` Rotate from portrait to landscape

**Goal**: check that the layout responds to an orientation change, and learn what "rotation" means in emulation.

**Setup**: shared setup.

**Steps**

1. Create `tests/rotate.spec.ts`:

```ts
import { test, expect } from '@playwright/test';

const isLandscape = () => matchMedia('(orientation: landscape)').matches;

test('layout survives a portrait to landscape switch', async ({ page }) => {
  await page.goto('https://www.saucedemo.com');
  expect(await page.evaluate(isLandscape)).toBe(false);

  const { width, height } = page.viewportSize()!;
  await page.setViewportSize({ width: height, height: width });

  await expect.poll(() => page.evaluate(isLandscape)).toBe(true);
  await expect(page.getByRole('button', { name: 'Login' })).toBeInViewport();
});
```

**Verify**

```bash
npx playwright test tests/rotate.spec.ts --project=pixel7 --project=iphone13
```

Expected: `2 passed`.

**Break it**: run it with `--project=desktop`. It fails at the first check with `Expected: false` / `Received: true`, because a 1280×720 desktop viewport is already landscape. Note what this lab does **not** do: swapping the viewport is a resize, not a real device rotation, so it does not reproduce OS rotation events, keyboard re-layout or a native app recreating its screen. For devices you can also use the ready-made descriptors such as `devices['Pixel 7 landscape']`.

---

## Lab 4 `[0-2]` Go offline after the page has loaded

**Goal**: see how an already-loaded single-page app behaves offline, and how a reload fails.

**Setup**: shared setup.

**Steps**

1. Create `tests/offline.spec.ts`:

```ts
import { test, expect } from '@playwright/test';

test('loaded app keeps working offline, but a reload fails', async ({ page, context }) => {
  await page.goto('https://demo.playwright.dev/todomvc');

  await context.setOffline(true);
  expect(await page.evaluate(() => navigator.onLine)).toBe(false);

  const input = page.getByPlaceholder('What needs to be done?');
  await input.fill('write offline test');
  await input.press('Enter');
  await expect(page.getByTestId('todo-title')).toHaveText(['write offline test']);

  await expect(page.reload()).rejects.toThrow(/ERR_INTERNET_DISCONNECTED/);

  await context.setOffline(false);
});
```

**Verify**

```bash
npx playwright test tests/offline.spec.ts --project=pixel7
```

Expected: `1 passed`. The todo app keeps working because it stores data in the browser, but a reload has nothing to load from.

**Break it**: run it with `--project=iphone13`. It fails with:

```text
Error: expect(received).rejects.toThrow(expected)
Received message: "page.reload: WebKit encountered an internal error
```

The same offline condition produces a different error in each engine. Assert on behaviour the user sees (an offline banner, the reload failing) rather than on engine-specific error text, or keep engine-specific assertions in engine-specific projects.

---

## Lab 5 `[2-4]` Emulate location, language, time zone and dark mode

**Goal**: set device-level settings per context, and see what happens when a permission is missing.

**Setup**: shared setup.

**Steps**

1. Create `tests/settings.spec.ts`:

```ts
import { test, expect } from '@playwright/test';

test.use({
  geolocation: { latitude: 52.52, longitude: 13.405 },
  permissions: ['geolocation'],
  locale: 'de-DE',
  timezoneId: 'Europe/Berlin',
  colorScheme: 'dark',
});

test('page sees the emulated location, language, time zone and theme', async ({ page }) => {
  await page.goto('https://demo.playwright.dev/todomvc');

  const position = await page.evaluate(
    () =>
      new Promise<{ lat: number; lon: number }>((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(
          (p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude }),
          (err) => reject(new Error(`geolocation error ${err.code}: ${err.message}`)),
          { timeout: 5000 },
        ),
      ),
  );
  expect(position).toEqual({ lat: 52.52, lon: 13.405 });

  expect(await page.evaluate(() => navigator.language)).toBe('de-DE');
  expect(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone)).toBe('Europe/Berlin');
  expect(await page.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches)).toBe(true);
});
```

**Verify**

```bash
npx playwright test tests/settings.spec.ts
```

Expected: `3 passed` (desktop, pixel7, iphone13).

**Break it**: delete the `permissions: ['geolocation'],` line and run again. All three fail with:

```text
Error: page.evaluate: Error: geolocation error 1: User denied Geolocation
```

Setting a location is not enough; the permission must be granted too. This is the browser version of a mobile permission dialog. Write one test for "granted" and one for "denied" and check the app's message in the denied case.

---

## Lab 6 `[2-4]` Find the limits of emulation

**Goal**: show, with evidence, that an emulated phone is still your desktop browser engine on your desktop OS.

**Setup**: shared setup.

**Steps**

1. Create `tests/limits.spec.ts`:

```ts
import { test, expect } from '@playwright/test';

test('the user agent changes, the engine and host OS do not', async ({ page, browserName }, testInfo) => {
  await page.goto('https://www.saucedemo.com');

  const facts = await page.evaluate(() => ({
    userAgent: navigator.userAgent,
    platform: navigator.platform,
  }));
  console.log(`${testInfo.project.name} engine=${browserName}`, JSON.stringify(facts));

  // The UA string is just a header and a JS property. Playwright rewrites it.
  if (testInfo.project.name === 'iphone13') expect(facts.userAgent).toContain('iPhone');
  if (testInfo.project.name === 'pixel7') expect(facts.userAgent).toContain('Android');

  // navigator.platform still reports the machine running the test (MacIntel, Win32, Linux x86_64 ...).
  expect(facts.platform).not.toMatch(/iPhone|Android|arm/i);
});
```

**Verify**

```bash
npx playwright test tests/limits.spec.ts
```

Expected on a Mac (on Linux CI the platform is a Linux value):

```text
pixel7 engine=chromium {"userAgent":"Mozilla/5.0 (Linux; Android 14; Pixel 7) ... Mobile Safari/537.36","platform":"MacIntel"}
iphone13 engine=webkit {"userAgent":"Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X) ... Safari/604.1","platform":"MacIntel"}
desktop engine=chromium {"userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) ... Safari/537.36","platform":"MacIntel"}
  3 passed
```

Three findings to say out loud in an interview: the iPhone project is WebKit on macOS, not iOS Safari; the platform leaks the host; and even the `Desktop Chrome` descriptor sends a Windows user agent while running on a Mac. User-agent sniffing in the app under test will see what you configure, not what is real.

**Break it**: add a test that expects `navigator.platform` to contain `iPhone` and run it with `--project=iphone13`. It fails with `Expected substring: "iPhone"` / `Received string: "MacIntel"`. Write down three things this means you still need a real device for (for example: iOS keyboard behaviour, Safari-only CSS bugs, real performance).

---

## Lab 7 `[2-4]` Set up Appium and an Android emulator — Needs Android Studio (heavy install)

**Goal**: a working Appium 4 server with the UiAutomator2 driver and a booted emulator, checked by `appium driver doctor`.

**Setup** (several GB of downloads; allow time and disk space):

1. Install Node.js in a version Appium 4 accepts: `^22.22.2 || ^24.15.0 || >=26.0.0` (from the Appium 4 migration guide). Check with `node -v`.
2. Install a JDK (for example Temurin) and Android Studio. In Android Studio's SDK Manager install: an Android SDK Platform, Android SDK Platform-Tools, Android Emulator, Android SDK Command-line Tools, and one system image (for example "Google APIs ARM 64 v8a" on Apple Silicon, "x86_64" on Intel/AMD).
3. Add to `~/.zshrc` (macOS default paths; adjust for your OS), then open a new terminal:

```bash
export ANDROID_HOME="$HOME/Library/Android/sdk"
export JAVA_HOME="$(/usr/libexec/java_home)"
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
```

**Steps**

1. Create and boot an emulator from the command line. Pick a system image you installed; list them with `sdkmanager --list_installed`. The example uses API 35 on Apple Silicon:

```bash
sdkmanager "system-images;android-35;google_apis;arm64-v8a"
avdmanager list device | grep -i pixel          # pick a device id
avdmanager create avd -n shoplite_api35 -k "system-images;android-35;google_apis;arm64-v8a" -d pixel_7
emulator -avd shoplite_api35 -no-snapshot -no-boot-anim &
adb wait-for-device
until [ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = "1" ]; do sleep 2; done; echo booted
```

2. Make the emulator test-friendly:

```bash
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell settings put global animator_duration_scale 0
```

3. Install Appium and the driver, then run the driver's doctor:

```bash
npm install -g appium
appium -v
appium driver install uiautomator2
appium driver list --installed
appium driver doctor uiautomator2
```

4. Start the server in its own terminal: `appium`.

**Verify**

```bash
adb devices
curl -s http://127.0.0.1:4723/status
```

Expected: `adb devices` lists `emulator-5554   device`, and `/status` returns JSON with `"ready":true` and the Appium build version. `appium driver doctor uiautomator2` reports no failed required checks.

**Break it**: in a new terminal, run `env -u ANDROID_HOME appium driver doctor uiautomator2`. The doctor flags `ANDROID_HOME` as missing. Now you know what the CI error looks like when the variable is set in a profile file that the CI step never reads.

---

## Lab 8 `[4-5]` First Appium test in TypeScript with WebdriverIO — Needs Android Studio (heavy install)

**Goal**: open the Android Settings app, navigate, assert, and close the session cleanly, from TypeScript.

**Setup**: lab 7 complete, emulator booted, `appium` running.

```bash
mkdir appium-lab && cd appium-lab
npm init -y
npm pkg set type=module
npm install -D webdriverio
```

Node 22.18+ strips TypeScript types itself, so no build step is needed for this script.

**Steps**

1. Create `settings.test.ts`:

```ts
import { remote } from 'webdriverio';
import assert from 'node:assert/strict';

const driver = await remote({
  hostname: process.env.APPIUM_HOST ?? '127.0.0.1',
  port: Number(process.env.APPIUM_PORT ?? 4723),
  logLevel: 'warn',
  connectionRetryCount: 0,
  capabilities: {
    platformName: 'Android',
    'appium:automationName': 'UiAutomator2',
    'appium:deviceName': 'Android Emulator',
    'appium:appPackage': 'com.android.settings',
    'appium:appActivity': '.Settings',
    'appium:noReset': true,
  },
});

try {
  // Settings has no accessibility ids on its rows, so this uses a UiAutomator text selector.
  const apps = await driver.$('android=new UiSelector().text("Apps")');
  await apps.waitForDisplayed({ timeout: 10_000 });
  await apps.click();

  const pkg = await driver.execute('mobile: getCurrentPackage');
  assert.equal(pkg, 'com.android.settings');
  console.log('PASS: opened Apps inside', pkg);
} finally {
  await driver.deleteSession();
}
```

2. Run `node settings.test.ts`.
3. Open Appium Inspector (or `appium plugin install inspector`), start a session with the same capabilities, and look at the "Apps" row: note that it has text but no `content-desc`. That is why this lab cannot use an accessibility id; your own app should have them, for example `$('~login.submit')`.

**Verify**

```bash
node settings.test.ts
```

Expected: the emulator opens Settings, then the Apps screen, and the terminal prints `PASS: opened Apps inside com.android.settings`. The row label can differ by Android version or language; if it does, use the label your emulator shows.

**Break it**: stop the Appium server and run the script again. It fails with `Request failed with error code ECONNREFUSED when running "http://127.0.0.1:4723/session" with method "POST"`: that is the "server not running" layer. Then restart Appium, change `UiAutomator2` to `UiAutomator3` and run it: the server now answers but cannot find a driver for that `automationName`, which is the "driver" layer. Two failures, two different layers.

---

## Lab 9 `[4-5]` Interrupts and lifecycle on the emulator — Needs Android Studio (heavy install)

**Goal**: trigger the interrupts from [concepts.md](concepts.md#9-app-lifecycle-and-interrupts) by command, so they can go into automated tests.

**Setup**: lab 7 complete, emulator booted. Use the Settings app or any app you are testing; the commands below use the browser for the deep link because it exists on every emulator.

**Steps**

1. Background and resume, then a call, low battery and a slow network (emulator console through adb):

```bash
adb shell am start -n com.android.settings/.Settings
adb shell input keyevent KEYCODE_HOME        # app goes to background
adb shell am start -n com.android.settings/.Settings   # back to foreground

adb emu gsm call 5551234                      # incoming call
adb emu gsm cancel 5551234                    # caller hangs up
adb emu power capacity 5                      # battery at 5%
adb emu network speed edge                    # slow network
adb emu network speed full                    # restore
```

2. Process death: background the app, then kill it while it is in the background.

```bash
adb shell input keyevent KEYCODE_HOME
adb shell am kill com.android.settings
adb shell pidof com.android.settings || echo "process is gone"
```

3. A deep link (VIEW intent) from the command line:

```bash
adb shell am start -W -a android.intent.action.VIEW -d "https://www.saucedemo.com"
```

4. The same interrupts from inside a WebdriverIO test (UiAutomator2 driver execute methods):

```ts
await driver.execute('mobile: backgroundApp', { seconds: 3 });                       // blocks, then restores
await driver.execute('mobile: gsmCall', { phoneNumber: '5551234', action: 'call' });  // emulator only
await driver.execute('mobile: powerCapacity', { percent: 5 });                       // emulator only
await driver.execute('mobile: networkSpeed', { speed: 'edge' });                      // emulator only
await driver.execute('mobile: deepLink', { url: 'shoplite://product/42', package: 'com.example.shoplite' });
```

**Verify**

```bash
adb shell dumpsys battery | grep level
```

Expected after step 1: `level: 5`. After step 2: `process is gone`. After step 3: `am start -W` prints `Status: ok` and a `LaunchState` line, and the browser shows the saucedemo login page. Reset the battery with `adb emu power capacity 100`.

**Break it**: run `adb emu gsm call 5551234` against a real phone (or any non-emulator serial with `adb -s <serial>`). It fails, because the `emu` console commands and the matching `mobile:` methods exist only on emulators. Write down how you would cover "incoming call" on real devices instead (manual charter on the farm, or a second phone calling the test phone).
