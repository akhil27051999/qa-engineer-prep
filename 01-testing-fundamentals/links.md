# Testing fundamentals: links

> Primary sources for terminology, test design techniques, coverage and test strategy shapes. All levels; start with the ISTQB syllabus and glossary for `[0-2]`, the strategy articles for `[4-5]`.

All links checked and returning HTTP 200 on 2026-12-07.

## Standards and terminology

- [ISTQB Certified Tester Foundation Level v4.0](https://www.istqb.org/certifications/certified-tester-foundation-level-ctfl-v4-0/): the syllabus behind most fundamentals questions; principles, levels, techniques, coverage criteria.
- [ISTQB Foundation Level overview](https://www.istqb.org/certifications/certified-tester-foundation-level/): what the Foundation certification covers and how it is examined.
- [ISTQB Glossary](https://glossary.istqb.org/): searchable official definitions; use it to check a term before you say it in an interview.
- [ISTQB Agile Tester](https://www.istqb.org/certifications/agile-tester/): the Agile extension, covering testing inside Scrum teams and the quadrants.

## Test strategy shapes

- [Martin Fowler: Test Pyramid](https://martinfowler.com/bliki/TestPyramid.html): short history and intent of the pyramid, including the ice-cream cone.
- [Ham Vocke: The Practical Test Pyramid](https://martinfowler.com/articles/practical-test-pyramid.html): long, concrete walkthrough of each layer with code; good for `[2-4]`.
- [On the Diverse And Fantastical Shapes of Testing](https://martinfowler.com/articles/2021-test-shapes.html): why pyramid vs trophy vs honeycomb debates are mostly about definitions.
- [Kent C. Dodds: The Testing Trophy and Testing Classifications](https://kentcdodds.com/blog/the-testing-trophy-and-testing-classifications): the trophy model for front-end apps, in the author's words.
- [Spotify Engineering: Testing of Microservices](https://engineering.atspotify.com/2018/01/testing-of-microservices/): origin of the testing honeycomb.
- [Google Testing Blog: Just Say No to More End-to-End Tests](https://testing.googleblog.com/2015/04/just-say-no-to-more-end-to-end-tests.html): the cost and feedback argument against end-to-end-heavy suites.

## Agile testing quadrants

- [Brian Marick's blog, 21 August 2003](http://www.exampler.com/old-blog/2003/08/21/): the original post that splits tests into business-facing vs technology-facing and supporting programming vs critiquing the product.
- [Lisa Crispin: Using the Agile Testing Quadrants](https://lisacrispin.com/2011/11/08/using-the-agile-testing-quadrants/): how the co-author of *Agile Testing* uses them for planning.

## Coverage and test strength

- [Google Testing Blog: Code Coverage Best Practices](https://testing.googleblog.com/2020/08/code-coverage-best-practices.html): source for the 60/75/90% guideline and why mandates backfire.
- [Martin Fowler: Test Coverage](https://martinfowler.com/bliki/TestCoverage.html): coverage as a tool for finding untested code, not a target.
- [coverage.py: Branch coverage measurement](https://coverage.readthedocs.io/en/latest/branch.html): how branch arcs like `4->6` are measured and reported (used in Lab 5).
- [NASA: A Practical Tutorial on Modified Condition/Decision Coverage](https://shemesh.larc.nasa.gov/fm/papers/Hayhurst-2001-tm210876-MCDC.pdf): the standard MC/DC reference, with worked examples.
- [Stryker Mutator](https://stryker-mutator.io/): mutation testing for JavaScript/TypeScript, C# and Scala; the automated version of Lab 6.

## Test design tools

- [pairwise.org](https://www.pairwise.org/): list of pairwise and combinatorial tools and background articles.
- [Microsoft PICT](https://github.com/microsoft/pict): widely used command-line pairwise generator with constraint support.
- [allpairspy](https://github.com/thombashi/allpairspy): the Python pairwise library used in Lab 4, including `filter_func` for constraints.
- [fast-check](https://fast-check.dev/): property-based testing for TypeScript/JavaScript, used in Lab 7.

## Playwright and TypeScript (for the labs)

- [Playwright: Getting started](https://playwright.dev/docs/intro): install and first run of the test runner.
- [Playwright: Parameterize tests](https://playwright.dev/docs/test-parameterize): the loop-over-data pattern used for partition, decision table and state tests.
- [TypeScript: `strict` option](https://www.typescriptlang.org/tsconfig/#strict): what strict mode turns on; relevant to Lab 8.
- [Cucumber: Gherkin reference](https://cucumber.io/docs/gherkin/reference/): Given/When/Then syntax for writing acceptance criteria as examples.
- [Cucumber: Behaviour-Driven Development](https://cucumber.io/docs/bdd/): BDD as a collaboration practice (discovery, formulation, automation), not just a tool.
