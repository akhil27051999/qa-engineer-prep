# Programming for QA: links

> Official documentation and primary sources for the programming topics in this domain. All levels. Every link was checked and returned HTTP 200 on 2026-12-07.

## TypeScript

- [TypeScript Handbook: intro](https://www.typescriptlang.org/docs/handbook/intro.html): the official starting point; read "The Basics" and "Everyday Types" first.
- [Everyday Types](https://www.typescriptlang.org/docs/handbook/2/everyday-types.html): unions, optional properties, type aliases vs interfaces.
- [Narrowing](https://www.typescriptlang.org/docs/handbook/2/narrowing.html): `typeof`, `instanceof`, `in` and how to handle `unknown` in `catch`.
- [Generics](https://www.typescriptlang.org/docs/handbook/2/generics.html): writing `retry<T>()` and `get<T>()` style helpers.
- [Classes](https://www.typescriptlang.org/docs/handbook/2/classes.html): access modifiers, parameter properties, abstract classes.
- [TSConfig reference](https://www.typescriptlang.org/tsconfig/): every compiler option, including `strict`, `module` and `moduleResolution`.
- [Playwright: TypeScript](https://playwright.dev/docs/test-typescript): how Playwright compiles TS and why you still run `tsc --noEmit`.
- [tsx](https://tsx.is/): the runner used in the labs; explains that it does not type-check.

## JavaScript language (MDN)

- [async function](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/async_function): what `async`/`await` really do.
- [Using promises](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Using_promises): chaining, error handling, `Promise.all` and friends.
- [Array](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array): reference for `map`, `filter`, `reduce`, `sort` and more.
- [Map](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map): key types, insertion order, why it beats objects for counting.
- [JSON](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/JSON): `parse` and `stringify` behaviour and errors.
- [Date](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Date): parsing rules for date-only vs date-time strings, UTC vs local getters.
- [Number.EPSILON](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/EPSILON): floating point comparison background.
- [Regular expressions guide](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Regular_expressions): syntax, flags, groups, `lastIndex` behaviour.

## Node.js and npm

- [Node.js: the event loop, timers and process.nextTick](https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick): how async work is scheduled.
- [Node.js process API](https://nodejs.org/api/process.html): `process.env`, `process.exitCode`, unhandled rejections.
- [Node.js fs API](https://nodejs.org/api/fs.html): reading config and fixture files.
- [Node.js assert API](https://nodejs.org/api/assert.html): the `node:assert/strict` module used in the labs.
- [Node.js ECMAScript modules](https://nodejs.org/api/esm.html): ESM vs CommonJS rules and the `"type"` field.
- [package.json reference](https://docs.npmjs.com/cli/v11/configuring-npm/package-json): `scripts`, `devDependencies`, `type`, `engines`.
- [npm ci](https://docs.npmjs.com/cli/v11/commands/npm-ci): why CI installs from the lockfile only.
- [About semantic versioning](https://docs.npmjs.com/about-semantic-versioning): what `^` and `~` ranges allow.
- [typescript-eslint: no-floating-promises](https://typescript-eslint.io/rules/no-floating-promises/): the lint rule that catches forgotten `await`.
- [ESLint docs](https://eslint.org/docs/latest/): setting up linting for test code.

## Python

- [The Python Tutorial](https://docs.python.org/3/tutorial/): the official tutorial; enough to read and write test code.
- [pytest documentation](https://docs.pytest.org/en/stable/): test discovery, assertions, markers, CLI.
- [pytest fixtures](https://docs.pytest.org/en/stable/how-to/fixtures.html): scopes, `yield` teardown, sharing via `conftest.py`.
- [pytest parametrize](https://docs.pytest.org/en/stable/how-to/parametrize.html): data-driven tests.
- [Requests documentation](https://requests.readthedocs.io/en/latest/): sessions, timeouts, JSON bodies, errors.

## Git

- [Pro Git book](https://git-scm.com/book/en/v2): free official book; chapters 2, 3 and 7 cover daily work, branching and tools.
- [git bisect](https://git-scm.com/docs/git-bisect): reference for `bisect run` and exit codes.

## Clean test code

- [Software Engineering at Google, chapter 12: Unit Testing](https://abseil.io/resources/swe-book/html/ch12.html): the "DAMP, not DRY" discussion and test clarity rules.
