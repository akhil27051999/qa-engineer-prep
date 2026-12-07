# Security and accessibility testing: links

> Official docs and primary sources for security and accessibility testing. Every link was checked and returned HTTP 200 in December 2026. Useful at all levels.

## OWASP Top 10 and standards

- [OWASP Top 10:2025](https://owasp.org/Top10/2025/): the current edition, with every category's description, CWE list and how to prevent it.
- [A01:2025 Broken Access Control](https://owasp.org/Top10/2025/A01_2025-Broken_Access_Control/): the top risk; now includes SSRF. Read before writing access-control tests.
- [A05:2025 Injection](https://owasp.org/Top10/2025/A05_2025-Injection/): SQL injection, XSS and other injection in one category, with prevention notes.
- [OWASP Top 10:2021](https://owasp.org/Top10/2021/): the previous edition; interviewers still use its names.
- [OWASP ASVS project page](https://owasp.org/www-project-application-security-verification-standard/): what ASVS is, its levels and how to use it.
- [OWASP ASVS on GitHub](https://github.com/OWASP/ASVS): the source and releases of the standard (5.0.0 is the current release).
- [OWASP Web Security Testing Guide](https://owasp.org/www-project-web-security-testing-guide/): project page for the WSTG how-to-test manual.
- [WSTG stable release](https://owasp.org/www-project-web-security-testing-guide/stable/): the stable version, browsable by test ID.
- [WSTG: Testing for IDOR](https://owasp.org/www-project-web-security-testing-guide/latest/4-Web_Application_Security_Testing/05-Authorization_Testing/04-Testing_for_Insecure_Direct_Object_References): step-by-step IDOR testing, the basis of Lab 3.
- [CWE Top 25](https://cwe.mitre.org/top25/): MITRE's list of the most dangerous software weaknesses; the IDs used in Top 10 mappings.

## OWASP cheat sheets (prevention, useful to know what "fixed" looks like)

- [OWASP Cheat Sheet Series](https://cheatsheetseries.owasp.org/): index of short, practical guides per topic.
- [Authorization Testing Automation](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Testing_Automation_Cheat_Sheet.html): how to drive access-control tests from a matrix of roles and endpoints.
- [Insecure Direct Object Reference Prevention](https://cheatsheetseries.owasp.org/cheatsheets/Insecure_Direct_Object_Reference_Prevention_Cheat_Sheet.html): why IDOR happens and the server-side fix.
- [Authentication](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html): login, error messages, lockout and password rules to test against.
- [Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html): session lifetime, cookie flags and invalidation on logout.
- [Cross Site Scripting Prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html): output encoding by context; explains why one payload is not enough.
- [SQL Injection Prevention](https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html): parameterised queries and other defences.
- [HTTP Headers](https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html): recommended values for each security header.
- [Vulnerability Disclosure](https://cheatsheetseries.owasp.org/cheatsheets/Vulnerability_Disclosure_Cheat_Sheet.html): how to report a vulnerability responsibly.
- [OWASP Secure Headers Project](https://owasp.org/www-project-secure-headers/): header reference and tools for checking them.

## Practice target: OWASP Juice Shop

- [OWASP Juice Shop project](https://owasp.org/www-project-juice-shop/): the deliberately vulnerable app used in the labs.
- [Pwning OWASP Juice Shop](https://pwning.owasp-juice.shop/): the official companion guide, with challenge hints and setup options.
- [Juice Shop on Docker Hub](https://hub.docker.com/r/bkimminich/juice-shop): the image used in the labs and its tags.
- [Juice Shop on GitHub](https://github.com/juice-shop/juice-shop): source, releases and issues.

## Scanning tools

- [ZAP baseline scan](https://www.zaproxy.org/docs/docker/baseline-scan/): options, rules file format and exit codes for `zap-baseline.py`.
- [ZAP Docker images](https://www.zaproxy.org/docs/docker/about/): which image to use and how to mount a working folder.
- [ZAP alert details](https://www.zaproxy.org/docs/alerts/): what each alert ID (such as 10038) means.
- [ZAP joins Checkmarx (announcement)](https://www.zaproxy.org/blog/2024-09-24-zap-has-joined-forces-with-checkmarx/): primary source for ZAP's 2024 change of backer and name.
- [npm audit](https://docs.npmjs.com/cli/commands/npm-audit): flags such as `--audit-level`, `--omit` and `--json`.
- [GitHub Dependabot](https://docs.github.com/en/code-security/dependabot): automated dependency alerts and update PRs.

## Web platform security references

- [RFC 7519: JSON Web Token](https://datatracker.ietf.org/doc/html/rfc7519): the JWT standard; confirms the payload is encoded, not encrypted.
- [MDN: Content Security Policy guide](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP): how CSP works and how it limits XSS.
- [MDN: Content-Security-Policy header](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy): every directive with examples.
- [MDN: Using HTTP cookies](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies): `HttpOnly`, `Secure` and `SameSite` explained.

## WCAG and W3C accessibility

- [WCAG 2.2 (W3C Recommendation)](https://www.w3.org/TR/WCAG22/): the normative standard.
- [How to Meet WCAG 2.2 (Quick Reference)](https://www.w3.org/WAI/WCAG22/quickref/): filterable list of success criteria and techniques; the one to keep open while testing.
- [What's New in WCAG 2.2](https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/): the nine new success criteria and the removal of 4.1.1, with examples.
- [Understanding WCAG 2.2](https://www.w3.org/WAI/WCAG22/Understanding/): intent and examples for each success criterion.
- [Understanding Conformance](https://www.w3.org/WAI/WCAG22/Understanding/conformance): levels A, AA and AAA, including the note on not requiring AAA site-wide.
- [Understanding SC 1.4.3 Contrast (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html): contrast thresholds and the luminance formula used in Lab 6.
- [WCAG 3 introduction](https://www.w3.org/WAI/standards-guidelines/wcag/wcag3-intro/): the status of WCAG 3 (still a draft).
- [ARIA Authoring Practices Guide](https://www.w3.org/WAI/ARIA/apg/): expected keyboard behaviour and roles for tabs, menus, dialogs and other widgets.
- [Using ARIA](https://www.w3.org/TR/using-aria/): the rules of ARIA, including "use native HTML first".
- [W3C WAI: Evaluating Accessibility](https://www.w3.org/WAI/test-evaluate/): overview of evaluation approaches and tools.
- [W3C WAI: Easy Checks](https://www.w3.org/WAI/test-evaluate/easy-checks/): a first manual review anyone can do.

## Accessibility automation

- [Playwright: Accessibility testing](https://playwright.dev/docs/accessibility-testing): official guide to `@axe-core/playwright`, scoping and baselining.
- [Playwright: ARIA snapshots](https://playwright.dev/docs/aria-snapshots): `ariaSnapshot()` and `toMatchAriaSnapshot()` syntax.
- [Playwright: Locate by role](https://playwright.dev/docs/locators#locate-by-role): role-based locators that read the accessibility tree.
- [Playwright: Keyboard API](https://playwright.dev/docs/api/class-keyboard): `press`, `type` and key names for keyboard tests.
- [axe-core on GitHub](https://github.com/dequelabs/axe-core): the rules engine, its API and its stated limits.
- [axe-core rule descriptions](https://github.com/dequelabs/axe-core/blob/develop/doc/rule-descriptions.md): every rule ID with its impact and WCAG tags.
- [@axe-core/playwright source and README](https://github.com/dequelabs/axe-core-npm/tree/develop/packages/playwright): `AxeBuilder` methods such as `withTags`, `include`, `exclude`, `disableRules`.
- [eslint-plugin-jsx-a11y](https://github.com/jsx-eslint/eslint-plugin-jsx-a11y): accessibility lint rules for React JSX.

## Manual testing, screen readers and data

- [WebAIM Million](https://webaim.org/projects/million/): yearly automated scan of the top one million home pages; source for the "most common errors" figures.
- [WebAIM Contrast Checker](https://webaim.org/resources/contrastchecker/): quick contrast ratio check for two colours.
- [WebAIM: Testing with screen readers](https://webaim.org/techniques/screenreader/): how to start testing with a screen reader.
- [WebAIM: Keyboard accessibility](https://webaim.org/techniques/keyboard/): keyboard expectations and common failures.
- [MDN: Accessibility](https://developer.mozilla.org/en-US/docs/Web/Accessibility): developer-level guides to semantic HTML and accessible patterns.
- [MDN: ARIA](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA): reference for every ARIA role, state and property.
- [VoiceOver User Guide for Mac](https://support.apple.com/guide/voiceover/welcome/mac): Apple's official VoiceOver commands.
- [NV Access (NVDA)](https://www.nvaccess.org/): the free Windows screen reader's home page and downloads.
- [European Accessibility Act (European Commission)](https://commission.europa.eu/strategy-and-policy/policies/justice-and-fundamental-rights/disability/union-equality-strategy-rights-persons-disabilities-2021-2030/european-accessibility-act_en): official summary of the EU accessibility law (Directive (EU) 2019/882).
