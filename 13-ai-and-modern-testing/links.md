# AI and modern testing: links

> Official docs and primary sources for testing AI features and the modern techniques in this domain. Every link was checked and returned HTTP 200 in December 2026. Useful at all levels.

## Testing LLM and AI features

- [OWASP Top 10 for LLM Applications (GenAI project)](https://genai.owasp.org/llm-top-10/): the current (2025) list of LLM risks; the checklist for safety test cases.
- [OWASP Top 10 for LLM Applications project page](https://owasp.org/www-project-top-10-for-large-language-model-applications/): project background and links to earlier editions.
- [OWASP LLM Prompt Injection Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html): attack patterns and layered defences to turn into test cases.
- [MITRE ATLAS](https://atlas.mitre.org/): knowledge base of real attack techniques against AI systems, good for red-team test ideas.
- [NIST AI Risk Management Framework](https://www.nist.gov/itl/ai-risk-management-framework): the US standards body's framework for AI risk; useful vocabulary for test strategy at `[4-5]`.
- [NIST AI RMF: Generative AI Profile](https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-generative-artificial-intelligence): generative-AI-specific risks and suggested actions.
- [Judging LLM-as-a-Judge (Zheng et al., arXiv)](https://arxiv.org/abs/2306.05685): the paper describing position, verbosity and self-enhancement bias in LLM judges.
- [promptfoo docs](https://www.promptfoo.dev/docs/intro/): an open-source tool for LLM evals and red-teaming; shows what a mature eval config looks like.

## AI-assisted testing, Playwright MCP and agents

- [Playwright Test Agents](https://playwright.dev/docs/test-agents): official docs for the planner, generator and healer agents; check here before quoting features.
- [Playwright MCP (GitHub)](https://github.com/microsoft/playwright-mcp): the Playwright MCP server, its tools and setup.
- [Model Context Protocol](https://modelcontextprotocol.io/): the protocol specification and concepts behind MCP servers.
- [Playwright release notes](https://playwright.dev/docs/release-notes): what changed in each version; AI features move fast.
- [GitHub Copilot docs](https://docs.github.com/en/copilot): official docs for a widely used AI coding assistant, including its data and policy settings.

## Visual and contract testing

- [Playwright visual comparisons](https://playwright.dev/docs/test-snapshots): `toHaveScreenshot`, baselines, thresholds and per-platform names.
- [Pact docs](https://docs.pact.io/): consumer-driven contract testing concepts and guides.
- [The Practical Test Pyramid (Martin Fowler site)](https://martinfowler.com/articles/practical-test-pyramid.html): where contract, UI and unit tests fit, with contract testing examples.

## Property-based and mutation testing

- [fast-check](https://fast-check.dev/): property-based testing for JavaScript and TypeScript.
- [fast-check introduction](https://fast-check.dev/docs/introduction/): first properties, arbitraries, shrinking and replaying.
- [Hypothesis docs](https://hypothesis.readthedocs.io/en/latest/): the Python equivalent, for pytest users.
- [Stryker Mutator](https://stryker-mutator.io/): mutation testing for JavaScript/TypeScript, C# and Scala.
- [StrykerJS introduction](https://stryker-mutator.io/docs/stryker-js/introduction/): getting started with StrykerJS.
- [StrykerJS configuration](https://stryker-mutator.io/docs/stryker-js/configuration/): `mutate`, test runners, thresholds, incremental mode.
- [Stryker supported mutators](https://stryker-mutator.io/docs/mutation-testing-elements/supported-mutators/): what each mutant type changes.
- [Node.js test runner](https://nodejs.org/api/test.html): the built-in `node:test` runner used in the mutation lab.

## Resilience, observability and testing in production

- [Playwright mock APIs](https://playwright.dev/docs/mock): `page.route()` to fulfil, modify or abort requests.
- [Playwright network](https://playwright.dev/docs/network): routing, request and response events, service-worker notes.
- [Playwright web server](https://playwright.dev/docs/test-webserver): starting a local app from the config, as in the labs.
- [Playwright Trace Viewer](https://playwright.dev/docs/trace-viewer): reading network, console and actions for a failed test.
- [Principles of Chaos Engineering](https://principlesofchaos.org/): the original short definition of chaos engineering.
- [OpenTelemetry observability primer](https://opentelemetry.io/docs/concepts/observability-primer/): logs, metrics, traces and spans explained.
- [W3C Trace Context](https://www.w3.org/TR/trace-context/): the `traceparent` header standard.
- [Monitoring Distributed Systems (Google SRE book)](https://sre.google/sre-book/monitoring-distributed-systems/): black-box vs white-box monitoring and the four golden signals.
- [Canarying Releases (Google SRE workbook)](https://sre.google/workbook/canarying-releases/): how to run and evaluate a canary.
- [Canary Release (Martin Fowler site)](https://martinfowler.com/bliki/CanaryRelease.html): short definition of canary releases.
- [Feature Toggles (Martin Fowler site)](https://martinfowler.com/articles/feature-toggles.html): types of flags, their costs, and how to test with them.
- [OpenFeature docs](https://openfeature.dev/docs/reference/intro): the vendor-neutral feature-flag API standard.
