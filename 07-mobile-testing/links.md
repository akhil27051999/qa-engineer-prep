# Mobile testing: links

> Official docs and primary sources for Appium, Android and iOS testing tools, device farms and Playwright mobile emulation. All levels. Every link returned HTTP 200 on 2026-12-07.

## Appium core

- [Appium documentation home](https://appium.io/docs/en/latest/): start here; always the latest major version.
- [Appium in a nutshell](https://appium.io/docs/en/latest/intro/): the core, drivers, clients and plugins model in one page.
- [Quickstart](https://appium.io/docs/en/latest/quickstart/): install, first driver, first test; the path lab 7 follows.
- [Quickstart: UiAutomator2 driver setup](https://appium.io/docs/en/latest/quickstart/uiauto2-driver/): Android SDK, `ANDROID_HOME`, JDK and device preparation.
- [Quickstart: write a test in JS](https://appium.io/docs/en/latest/quickstart/test-js/): the official WebdriverIO example that lab 8 is based on.
- [Capabilities guide](https://appium.io/docs/en/latest/guides/caps/): the `appium:` prefix and how sessions are configured.
- [Drivers list](https://appium.io/docs/en/latest/ecosystem/drivers/): official and community drivers with install commands.
- [Plugins list](https://appium.io/docs/en/latest/ecosystem/plugins/): official plugins (images, inspector, execute-driver ...) and community ones.
- [`appium driver` / `appium plugin` CLI reference](https://appium.io/docs/en/latest/reference/cli/extensions/): install, list, update, doctor.
- [Migrating from Appium 2 to 3](https://appium.io/docs/en/latest/guides/migrating-2-to-3/): removed endpoints and mandatory scope prefix for insecure features.
- [Migrating from Appium 3 to 4](https://appium.io/docs/en/latest/guides/migrating-3-to-4/): Node version range, ESM-only, WinCore replaces the Windows driver.

## Appium drivers and tools

- [UiAutomator2 driver docs](https://appium.github.io/appium-uiautomator2-driver/): the Android driver's full documentation.
- [UiAutomator2 execute methods](https://github.com/appium/appium-uiautomator2-driver/blob/master/docs/reference/execute-methods.md): every `mobile:` command (gestures, backgroundApp, deepLink, gsmCall, setConnectivity) with parameters.
- [UiAutomator2 capabilities](https://github.com/appium/appium-uiautomator2-driver/blob/master/docs/reference/capabilities.md): `noReset`, `autoGrantPermissions`, `systemPort`, `avd` and the rest.
- [XCUITest driver docs](https://appium.github.io/appium-xcuitest-driver/latest/): iOS driver setup, WebDriverAgent and real-device signing.
- [Appium Inspector](https://github.com/appium/appium-inspector): the GUI for viewing the element tree and trying locators.
- [WebdriverIO getting started](https://webdriver.io/docs/gettingstarted): the client the Appium team recommends for JavaScript and TypeScript.
- [WebdriverIO selectors](https://webdriver.io/docs/selectors): `~accessibility id`, `android=` and `-ios` selector syntax.
- [W3C WebDriver spec](https://www.w3.org/TR/webdriver2/): the protocol Appium speaks; useful for "what happens on click" answers.

## Android

- [Start the emulator from the command line](https://developer.android.com/studio/run/emulator-commandline): `emulator` flags for headless CI runs.
- [Android Debug Bridge (adb)](https://developer.android.com/tools/adb): install, shell, am, pm and logcat commands.
- [avdmanager](https://developer.android.com/tools/avdmanager): create and list virtual devices from the command line.
- [sdkmanager](https://developer.android.com/tools/sdkmanager): install system images and platform tools without Android Studio.
- [Espresso](https://developer.android.com/training/testing/espresso): Google's in-app UI test framework and its automatic synchronisation.
- [UI Automator](https://developer.android.com/training/testing/other-components/ui-automator): the framework under Appium's UiAutomator2 driver.
- [About deep links and App Links](https://developer.android.com/training/app-links): custom schemes vs verified web links.
- [Doze and App Standby](https://developer.android.com/training/monitoring-device-state/doze-standby): power modes and the adb commands to test them.
- [Activity lifecycle](https://developer.android.com/guide/components/activities/activity-lifecycle): the states your interrupt tests move through.
- [Save UI states](https://developer.android.com/topic/libraries/architecture/saving-states): what should survive process death, and why.
- [Make apps more accessible](https://developer.android.com/guide/topics/ui/accessibility/apps): content descriptions, which double as accessibility-id locators.

## iOS

- [XCTest user interface tests](https://developer.apple.com/documentation/xctest/user_interface_tests): Apple's UI testing framework, used under WebDriverAgent.
- [XCUIAutomation](https://developer.apple.com/documentation/xcuiautomation): the UI automation API reference.
- [Supporting universal links](https://developer.apple.com/documentation/xcode/supporting-universal-links-in-your-app): iOS verified web links, the counterpart of Android App Links.
- [Testing notifications with the Push Notification Console](https://developer.apple.com/documentation/usernotifications/testing-notifications-using-the-push-notification-console): sending test pushes to real devices.

## Device farms

- [Firebase Test Lab](https://firebase.google.com/docs/test-lab): Google's farm for Android instrumentation, Robo and iOS XCTest runs.
- [AWS Device Farm developer guide](https://docs.aws.amazon.com/devicefarm/latest/developerguide/welcome.html): AWS's real-device farm, including Appium support.
- [BrowserStack App Automate with Appium](https://www.browserstack.com/docs/app-automate/appium): vendor docs for running Appium on their devices.
- [Sauce Labs Appium docs](https://docs.saucelabs.com/mobile-apps/automated-testing/appium/): vendor docs for Appium on real and virtual devices.

## Cross-platform frameworks

- [React Native `testID`](https://reactnative.dev/docs/view#testid): the prop that becomes your native test id.
- [Flutter integration tests](https://docs.flutter.dev/testing/integration-tests): Flutter's own end-to-end testing approach.

## Playwright mobile emulation

- [Playwright emulation](https://playwright.dev/docs/emulation): device descriptors, viewport, `isMobile`, locale, geolocation, colour scheme.
- [`browserContext.setOffline`](https://playwright.dev/docs/api/class-browsercontext#browser-context-set-offline): the offline switch used in lab 4.
- [Playwright Android (experimental)](https://playwright.dev/docs/api/class-android): driving Chrome and WebViews on a real Android device over adb; read the experimental warning first.
