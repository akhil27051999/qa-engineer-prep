# Writing guide

Every file in this repo follows these rules, so the whole repo reads as one book. Keep to them when you add or change content.

## Who it is for

Someone preparing for **QA Engineer / SDET interviews at 0–5 years of experience**, with the weight on **automation**. Manual testing and test design are covered as the foundation every automation engineer is still judged on.

**Stack:** Playwright + TypeScript for UI and API automation. Python (pytest + requests) appears only where it is the clearer tool, for example data checks. Other tools (Selenium, Cypress, REST Assured, Appium, JMeter) are compared, not taught in depth, except where a domain needs them (mobile uses Appium).

Level tags, used everywhere:

| Tag | What the interviewer expects |
|---|---|
| `[0-2]` | Knows the terms, designs test cases, writes and runs basic automated tests, files clear bugs |
| `[2-4]` | Builds and maintains a framework, debugs flaky tests, tests APIs end to end, owns CI test stages |
| `[4-5]` | Sets test strategy, designs frameworks for many teams, picks tools with trade-offs, measures quality, mentors and influences |

Mix per domain: roughly even, about one third each.

## The six files in every domain folder

1. **`concepts.md`**: how it works and why, not a glossary. Each major section has: the idea, *Why it matters on a real team*, *Common misconceptions*, and *What a senior answer adds*. Use ASCII diagrams where a flow helps.
2. **`troubleshooting.md`**: 8–15 real problems a QA engineer hits (flaky test, test passes locally but fails in CI, bug can't be reproduced, environment broken, bad test data). Each one has exactly these headings:
   - **Symptom**: what you see (error text, failing report, user complaint)
   - **First checks**: real, runnable commands or exact steps, each with a one-line note saying what it shows
   - **Likely causes**: ranked, most common first
   - **Fix**: quick unblock first, then the real fix
   - **Prevent**: test, guardrail, process or design change
3. **`interview-qa.md`**: 30–45 questions, grouped by sub-topic, each tagged. Each answer goes in a collapsible block:
   ```markdown
   ### Q7 `[2-4]` How do you deal with a flaky test?
   <details><summary>Answer</summary>

   Spoken-style answer, 4–10 sentences or a short list.

   **Follow-up they'll ask:** ... and a short answer.
   </details>
   ```
   Include scenario questions ("how would you test X?", "this test fails 1 in 10 runs, what now?"), not only "what is X?".
4. **`labs.md`**: 6–10 hands-on drills that run free and locally (Node + Playwright, Docker, public practice sites listed below). Each lab has **Goal**, **Setup**, **Steps**, **Verify** (a command plus the expected output) and **Break it** (introduce a fault, then find it).
5. **`cheatsheet.md`**: one page of syntax, commands and checklists, grouped by task.
6. **`links.md`**: official docs and primary sources only (tool docs, ISTQB syllabus, OWASP, W3C/WCAG, well-known books). Every link is checked and returns HTTP 200. One line per link saying what it is good for.

## Practice targets

Use only these public practice targets, or something run locally:

- `https://demo.playwright.dev/todomvc` (UI)
- `https://www.saucedemo.com` (UI, login and cart)
- `https://the-internet.herokuapp.com` (UI edge cases: frames, alerts, uploads, dynamic loading)
- `https://restful-booker.herokuapp.com` (API with auth, CRUD)
- `https://jsonplaceholder.typicode.com` (read-only fake REST API)
- `https://petstore.swagger.io` (OpenAPI example)

Never point load tests at a public site. Performance labs run against a local server only.

## Hard rules

- **Correct beats long.** If a detail depends on a tool version, say so. Never invent numbers, benchmarks or statistics.
- **Code must run.** TypeScript and Python in labs and solutions should be copy-paste runnable. No `...` or placeholders inside code someone will copy, except clearly marked values like `<your-token>`.
- **Neutral examples.** Use made-up products and names (`ShopLite`, `checkout-api`, `example.com`). No real employer, customer or ticket names.
- **GitHub-flavored Markdown.** Each file starts with an `# H1` and then a one-line blockquote saying what the file covers and which level it targets most. Use relative links between files.
- **Plain English.** Short sentences. Explain jargon the first time it appears.
