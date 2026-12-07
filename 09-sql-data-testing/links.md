# SQL and data testing: links

> Official docs and primary sources for SQL, SQLite, PostgreSQL, MongoDB, test data and data quality tools. Every link was checked and returned HTTP 200. For every level.

## SQLite (Labs 1–9)

- [SQLite SQL language reference](https://www.sqlite.org/lang.html): every statement and expression SQLite supports.
- [SQLite window functions](https://www.sqlite.org/windowfunctions.html): `ROW_NUMBER`, `RANK`, `LAG` and frames, with examples.
- [SQLite foreign keys](https://www.sqlite.org/foreignkeys.html): why `PRAGMA foreign_keys = ON` is needed and how enforcement works.
- [SQLite date and time functions](https://www.sqlite.org/lang_datefunc.html): `date()`, `datetime()`, `strftime()` and modifiers.
- [SQLite NULL handling](https://www.sqlite.org/nulls.html): how NULL behaves across operations, compared with other databases.
- [SQLite transactions](https://www.sqlite.org/lang_transaction.html): `BEGIN`, `COMMIT`, `ROLLBACK` and transaction types.
- [Python sqlite3 module](https://docs.python.org/3/library/sqlite3.html): the built-in driver used in the labs, including transaction behaviour.

## PostgreSQL (Lab 10)

- [PostgreSQL tutorial: joins](https://www.postgresql.org/docs/current/tutorial-join.html): inner and outer joins explained step by step.
- [PostgreSQL transaction isolation](https://www.postgresql.org/docs/current/transaction-iso.html): what each isolation level allows and the serialization errors you must retry.
- [PostgreSQL tutorial: window functions](https://www.postgresql.org/docs/current/tutorial-window.html): a gentle introduction to `OVER (...)`.
- [PostgreSQL date/time types](https://www.postgresql.org/docs/current/datatype-datetime.html): `timestamp` vs `timestamptz` and time zone handling.
- [PostgreSQL constraints](https://www.postgresql.org/docs/current/ddl-constraints.html): `CHECK`, `UNIQUE`, foreign keys and their options.
- [PostgreSQL comparison operators](https://www.postgresql.org/docs/current/functions-comparison.html): `IS DISTINCT FROM` and NULL-safe comparisons.
- [psql reference](https://www.postgresql.org/docs/current/app-psql.html): meta-commands like `\d`, `\copy` and output options.
- [Official postgres Docker image](https://hub.docker.com/_/postgres): environment variables and tags for local test databases.

## MongoDB

- [Query documents](https://www.mongodb.com/docs/manual/tutorial/query-documents/): `find` filters and operators.
- [Aggregation](https://www.mongodb.com/docs/manual/aggregation/): pipelines with `$match`, `$group`, `$lookup`, `$unwind`.
- [MongoDB Shell (mongosh)](https://www.mongodb.com/docs/mongodb-shell/): connecting and running queries from the command line.

## Test data and test infrastructure

- [pytest fixtures](https://docs.pytest.org/en/stable/how-to/fixtures.html): setup and teardown with `yield`, scopes and factories as fixtures.
- [Faker](https://faker.readthedocs.io/en/master/): generating realistic synthetic test data in Python.
- [Testcontainers](https://testcontainers.com/): throwaway real databases in Docker per test run.

## Migrations

- [Flyway documentation](https://documentation.red-gate.com/flyway): versioned SQL migrations.
- [Liquibase documentation](https://docs.liquibase.com/): changelog-based migrations with rollback.

## Data quality and pipelines

- [dbt data tests](https://docs.getdbt.com/docs/build/data-tests): uniqueness, not-null, relationships and custom tests on warehouse models.
- [Great Expectations documentation](https://docs.greatexpectations.io/docs/): declarative data quality checks for pipelines.
