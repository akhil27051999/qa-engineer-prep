# Security and accessibility testing: cheatsheet

> One page of commands, snippets and checklists for security and accessibility testing. Useful at all levels, most at `[0-2]` and `[2-4]`.

Attack payloads and scanners: only against systems you own or are allowed to test (for example Juice Shop on `127.0.0.1`). Commands tested in [labs.md](labs.md).

## OWASP Top 10:2025 in one line each

| # | Category | Tester's first move |
|---|---|---|
| A01 | Broken Access Control (incl. SSRF) | User A's token on user B's object; customer token on admin API |
| A02 | Security Misconfiguration | `curl -I`, error pages, directory listings, debug endpoints |
| A03 | Software Supply Chain Failures | `npm audit`, lockfile committed, who can change CI |
| A04 | Cryptographic Failures | HTTPS + HSTS; no secrets in URLs, logs, responses, local storage |
| A05 | Injection (incl. XSS) | `'` `"` `<` `>` in every field and API body; watch for 500s or echoed input |
| A06 | Insecure Design | "What stops abuse?" in refinement: limits, rate limits, approvals |
| A07 | Authentication Failures | Lockout, same error for bad user/password, token dead after logout |
| A08 | Software or Data Integrity Failures | Tampered JWT or price in body is rejected |
| A09 | Security Logging and Alerting Failures | Failed logins and 403s appear in logs, without passwords |
| A10 | Mishandling of Exceptional Conditions | Malformed JSON, huge payloads, dependency down: fails closed, no leaks |

## Recon with curl

```bash
# Security headers
curl -sI https://<host>/ | grep -iE '^(content-security-policy|strict-transport-security|x-frame-options|x-content-type-options|referrer-policy|permissions-policy|access-control-allow-origin|set-cookie)'
# Protected endpoint without a token (expect 401)
curl -s -o /dev/null -w '%{http_code}\n' https://<host>/api/<protected-path>
# Old token after logout (expect 401)
curl -s -o /dev/null -w '%{http_code}\n' -H 'Authorization: Bearer <old-token>' https://<host>/api/me
# Decode a JWT payload (middle part; base64url, may need padding)
echo '<jwt>' | cut -d. -f2 | tr '_-' '/+' | base64 -d 2>/dev/null; echo
```

## Access-control matrix (fill per endpoint)

| Endpoint | No token | Owner | Other user, same role | Lower role | Admin |
|---|---|---|---|---|---|
| `GET /orders/{id}` | 401 | 200 | 403/404 | n/a | 200 |
| `PUT /orders/{id}` | 401 | 200 | 403/404 | n/a | 200 |
| `GET /admin/users` | 401 | n/a | n/a | 403 | 200 |

Try IDs in path, query, body and headers. Try `PUT`/`DELETE` where only `GET` was checked. Add `"role":"admin"` to update bodies (mass assignment).

## Auth and session checklist

- [ ] Same message for unknown user and wrong password
- [ ] Lockout or rate limit after repeated failures
- [ ] Reset link single-use, expires, does not reveal if the email exists
- [ ] Token rejected after logout, password change, "log out everywhere"
- [ ] Tampered, expired and `alg: none` tokens rejected
- [ ] Session cookie: `HttpOnly`, `Secure`, `SameSite`
- [ ] MFA step cannot be skipped by calling the next API directly

## Juice Shop (local only)

```bash
docker run -d --rm --name juice-shop -p 127.0.0.1:3000:3000 bkimminich/juice-shop
docker stop juice-shop
```

## ZAP baseline (passive, safe for CI against your own env)

```bash
docker network create zapnet && docker network connect zapnet juice-shop
docker run --rm --network zapnet -v "$(pwd):/zap/wrk:rw" -t ghcr.io/zaproxy/zaproxy:stable \
  zap-baseline.py -t http://juice-shop:3000 -r baseline.html -J baseline.json
```

| Flag | Meaning |
|---|---|
| `-g gen.conf` | Write a rules file with every rule set to WARN |
| `-c rules.tsv` | Use rules file: `<id><TAB>FAIL\|WARN\|IGNORE\|INFO<TAB>(name)` |
| `-I` | Do not fail on warnings |
| `-m <mins>` | Spider time (default 1) |
| `-j` | Also run the Ajax spider |

Exit codes: `0` clean, `1` FAIL, `2` WARN only, `3` error.

## Dependency scanning

```bash
npm audit                                  # full report
npm audit --omit=dev --audit-level=high    # CI gate: prod deps, high and critical
npm audit --json | jq '.metadata.vulnerabilities'
npm ls <package>                           # who pulls it in
npm audit fix                              # in-range fixes only; review before --force
```

## axe-core with Playwright

```ts
import AxeBuilder from '@axe-core/playwright';

const results = await new AxeBuilder({ page })
  .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
  .exclude('#third-party-chat')         // scope out what you do not own
  .analyze();

const blocking = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
expect(blocking.map((v) => v.id)).toEqual([]);
// results.incomplete = needs human review
```

Other builder methods: `.include('<selector>')`, `.disableRules(['<rule-id>'])`, `.withRules(['<rule-id>'])`.

## Keyboard and ARIA in Playwright

```ts
await page.keyboard.press('Tab');               // WebKit on macOS: use 'Alt+Tab' for links/buttons
await expect(page.getByRole('button', { name: 'Sign up' })).toBeFocused();
await page.keyboard.press('Enter');
console.log(await page.locator('body').ariaSnapshot());
await expect(page.getByRole('list').first()).toMatchAriaSnapshot(`   // TodoMVC has 2 lists: strict mode needs .first()
  - listitem:
    - checkbox "Toggle Todo"
`);
```

## WCAG 2.2 quick numbers

| Check | Level | Requirement |
|---|---|---|
| 1.4.3 Contrast | AA | 4.5:1 normal text, 3:1 large (18pt or 14pt bold) |
| 1.4.6 Contrast (Enhanced) | AAA | 7:1 normal, 4.5:1 large |
| 1.4.11 Non-text Contrast | AA | 3:1 for UI parts, focus rings, icons |
| 1.4.10 Reflow | AA | Usable at 320 CSS px wide (about 400% zoom) without 2-D scrolling |
| 2.5.8 Target Size (Minimum) | AA | 24 x 24 CSS px, with exceptions |
| 2.1.1 Keyboard / 2.1.2 No Keyboard Trap | A | All works by keyboard; you can always Tab out |
| 2.4.7 Focus Visible / 2.4.11 Focus Not Obscured (Min) | AA | Focus visible and not hidden by sticky UI |
| 3.3.8 Accessible Authentication (Min) | AA | No memory/transcription tests; paste and password managers work |

POUR: Perceivable, Operable, Understandable, Robust. Target: WCAG 2.2 AA.

## Manual accessibility pass (15 minutes per journey)

- [ ] Tab through: logical order, visible focus, no traps, skip link
- [ ] Enter/Space activate; Esc closes dialogs and focus returns
- [ ] Zoom to 200% and 400%: nothing cut off or overlapping
- [ ] Screen reader: headings list makes sense, every field has a label, errors are announced
- [ ] Images: alt text meaningful, decorative images `alt=""`
- [ ] Colour is not the only signal (errors, required fields, charts)
- [ ] Animations respect reduced motion

| Screen reader | Platform | Toggle |
|---|---|---|
| VoiceOver | macOS / iOS | `Cmd+F5` (Mac) |
| NVDA | Windows (free) | `Ctrl+Alt+N` |
| JAWS | Windows (paid) | n/a |
| TalkBack | Android | Settings > Accessibility |
