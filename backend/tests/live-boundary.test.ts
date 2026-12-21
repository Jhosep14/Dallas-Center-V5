import { test } from "node:test";
import assert from "node:assert/strict";
import { v5Sql, liveDataEnabled } from "../src/db/live";
import { parseByteRange } from "../src/models/books/byte-range";
test("protected PDFs retain bounded, suffix, open-ended and invalid range behavior", () => {
  assert.deepEqual(parseByteRange("bytes=10-19", 100), { start: 10, end: 19 });
  assert.deepEqual(parseByteRange("bytes=-20", 100), { start: 80, end: 99 });
  assert.deepEqual(parseByteRange("bytes=80-", 100), { start: 80, end: 99 });
  assert.deepEqual(parseByteRange("bytes=80-200", 100), { start: 80, end: 99 });
  for (const value of ["bytes=100-", "bytes=9-1", "bytes=-0", "bytes=0-1,5-6"])
    assert.equal(parseByteRange(value, 100), "invalid");
});
test("live queries use the V5 namespace and preserve literal values", () => {
  assert.equal(
    v5Sql("SELECT * FROM users WHERE first_name='users'"),
    "SELECT * FROM v5_users WHERE first_name='users'",
  );
  assert.equal(
    v5Sql('UPDATE "users" SET first_name=? WHERE id=?'),
    'UPDATE "v5_users" SET first_name=? WHERE id=?',
  );
  assert.match(
    v5Sql(
      "INSERT INTO class_schedule VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET weekday=excluded.weekday",
    ),
    /^INSERT INTO v5_class_schedule/,
  );
  assert.match(
    v5Sql("INSERT INTO word_association_rounds(id) VALUES (?)"),
    /v5_word_association_rounds/,
  );
});
test("live app writes cannot reach retired, unknown, or original table names", () => {
  for (const sql of [
    "DELETE FROM subscriptions",
    "UPDATE class_codes SET code='x'",
    "INSERT INTO unknown_table VALUES(1)",
    "DROP TABLE v5_users",
    "ALTER TABLE v5_users ADD x TEXT",
    "CREATE INDEX x ON v5_users(email)",
    "CREATE TABLE v5_extras(id TEXT)",
    "PRAGMA writable_schema=ON",
    "UPDATE 'subscriptions' SET tier='gold'",
    "SELECT 1; DELETE FROM subscriptions",
  ])
    assert.throws(() => v5Sql(sql));
});
test("a fixture database path always overrides live mode", () => {
  const mode = process.env.DALLAS_DATA_MODE,
    database = process.env.DALLAS_DATABASE_PATH;
  try {
    process.env.DALLAS_DATA_MODE = "live";
    process.env.DALLAS_DATABASE_PATH = "/tmp/isolated-dallas-test.sqlite";
    assert.equal(liveDataEnabled(), false);
    delete process.env.DALLAS_DATABASE_PATH;
    assert.equal(liveDataEnabled(), true);
  } finally {
    if (mode === undefined) delete process.env.DALLAS_DATA_MODE;
    else process.env.DALLAS_DATA_MODE = mode;
    if (database === undefined) delete process.env.DALLAS_DATABASE_PATH;
    else process.env.DALLAS_DATABASE_PATH = database;
  }
});
