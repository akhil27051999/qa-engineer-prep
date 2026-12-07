# API testing: links

> Official docs and primary sources for HTTP, auth, schemas, contracts and API test tools. Every link was checked and returned HTTP 200. For every level.

## HTTP standards

- [RFC 9110: HTTP Semantics](https://www.rfc-editor.org/rfc/rfc9110): the source for methods, safety, idempotency, status codes and headers.
- [RFC 9111: HTTP Caching](https://www.rfc-editor.org/rfc/rfc9111): how `Cache-Control`, freshness and validation (ETag, 304) work.
- [RFC 9457: Problem Details for HTTP APIs](https://www.rfc-editor.org/rfc/rfc9457): the standard error-body format to test error contracts against.
- [RFC 6585: Additional HTTP Status Codes](https://www.rfc-editor.org/rfc/rfc6585): defines `429 Too Many Requests`.
- [RFC 8288: Web Linking](https://www.rfc-editor.org/rfc/rfc8288): the `Link` header used for `rel="next"` pagination.
- [IETF draft: Idempotency-Key header](https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/): the proposed standard for safe POST retries.
- [IETF draft: RateLimit header fields](https://datatracker.ietf.org/doc/draft-ietf-httpapi-ratelimit-headers/): proposed standard headers for rate-limit budgets.

## HTTP guides (MDN)

- [MDN: HTTP response status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status): readable reference for every status code.
- [MDN: CORS guide](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS): preflights, allowed origins and credentials, with diagrams.
- [MDN: HTTP caching guide](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching): practical explanation of caching headers.
- [MDN: Content negotiation](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Content_negotiation): how `Accept` and related headers pick a format.

## Auth

- [RFC 7519: JSON Web Token](https://www.rfc-editor.org/rfc/rfc7519): JWT structure and registered claims (`exp`, `aud`, ...).
- [RFC 6749: OAuth 2.0](https://www.rfc-editor.org/rfc/rfc6749): the core OAuth framework and grant types.
- [RFC 7636: PKCE](https://www.rfc-editor.org/rfc/rfc7636): the proof key that protects the authorization code flow.
- [RFC 9700: OAuth 2.0 Security Best Current Practice](https://www.rfc-editor.org/rfc/rfc9700): which flows to use and which to avoid.
- [OWASP API Security Top 10 (2023)](https://owasp.org/API-Security/editions/2023/en/0x11-t10/): the most common serious API flaws, starting with broken object-level authorization.
- [OWASP REST Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html): a checklist of security controls to test on REST APIs.

## Schemas and specs

- [JSON Schema: getting started](https://json-schema.org/learn/getting-started-step-by-step): step-by-step guide to writing schemas.
- [OpenAPI Specification (latest)](https://spec.openapis.org/oas/latest.html): the full OpenAPI spec.
- [Ajv](https://ajv.js.org/): the JSON Schema validator used in the labs.
- [Zod](https://zod.dev/): TypeScript-first schema validation.
- [Schemathesis](https://schemathesis.readthedocs.io/): property-based testing and fuzzing from an OpenAPI spec.

## Contract testing

- [Pact docs](https://docs.pact.io/): home of the Pact documentation.
- [How Pact works](https://docs.pact.io/getting_started/how_pact_works): the consumer/provider flow in pictures.
- [Provider states](https://docs.pact.io/getting_started/provider_states): how `given(...)` sets up provider data.
- [can-i-deploy](https://docs.pact.io/pact_broker/can_i_deploy): the broker check that gates deployments.

## Tools

- [Playwright: API testing](https://playwright.dev/docs/api-testing): guide to the `request` fixture.
- [Playwright: APIRequestContext](https://playwright.dev/docs/api/class-apirequestcontext): every option for `get`, `post`, `fetch` and contexts.
- [Playwright: APIResponse assertions](https://playwright.dev/docs/api/class-apiresponseassertions): `toBeOK()` and friends.
- [Playwright: expect.poll](https://playwright.dev/docs/test-assertions#expectpoll): polling assertions for async APIs.
- [Playwright: mock APIs](https://playwright.dev/docs/mock): `page.route` and HAR-based mocking in UI tests.
- [Newman CLI guide](https://learning.postman.com/docs/collections/using-newman-cli/command-line-integration-with-newman/): running Postman collections from the command line.
- [Newman on GitHub](https://github.com/postmanlabs/newman): options and reporters reference.
- [REST Assured](https://rest-assured.io/): the Java API testing library.
- [Requests](https://requests.readthedocs.io/en/latest/): the Python HTTP library used in Lab 6.
- [pytest docs](https://docs.pytest.org/en/stable/): fixtures, markers and running tests.
- [pytest parametrize](https://docs.pytest.org/en/stable/how-to/parametrize.html): table-driven tests.
- [curl man page](https://curl.se/docs/manpage.html): every curl option.

## GraphQL

- [GraphQL: Learn](https://graphql.org/learn/): official introduction to queries, mutations and schemas.
- [GraphQL spec: Errors](https://spec.graphql.org/October2021/#sec-Errors): how `errors` and partial `data` are defined.
- [GraphQL over HTTP (draft)](https://graphql.github.io/graphql-over-http/draft/): status codes and media types for GraphQL over HTTP.

## Mocking

- [WireMock docs](https://wiremock.org/docs/): stubbing, fault injection and record/replay.
- [Prism on GitHub](https://github.com/stoplightio/prism): mock server and validation proxy from an OpenAPI file.
- [MSW docs](https://mswjs.io/docs/): Mock Service Worker for browser and Node.

## Practice targets

- [restful-booker API docs](https://restful-booker.herokuapp.com/apidoc/index.html): endpoints and auth for the CRUD practice API.
- [JSONPlaceholder guide](https://jsonplaceholder.typicode.com/guide/): routes, filtering and paging on the fake REST API.
- [Swagger Petstore](https://petstore.swagger.io): an OpenAPI example to explore.
