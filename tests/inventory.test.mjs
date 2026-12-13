import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { inventory } from "../scripts/import-sqlite.mjs";

test("inventory lists missing mappings and counts without copying values", async () => {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec("CREATE TABLE posts(id INTEGER, legacy TEXT); INSERT INTO posts VALUES (1,'DO_NOT_LOG'); CREATE TABLE old_only(id INTEGER); CREATE TABLE _cf_internal(id INTEGER); CREATE TABLE same(id INTEGER);");
  const target = { async query(sql) {
    assert.match(sql, /^SELECT /);
    if (sql.includes("information_schema.tables")) return { rows: ["posts", "same", "new_only"].map(table_name => ({table_name})) };
    if (sql.includes("pg_constraint")) return { rows: [] };
    if (sql.includes("information_schema.columns")) return { rows: [{column_name:"id"}] };
    assert.match(sql,/^SELECT count/);
    return { rows: [{ n: "0" }] };
  }};
  try {
    const rows = await inventory(sqlite, target);
    assert.deepEqual(rows.filter(r=>r.blocked).map(r=>r.table), ["new_only","old_only","posts"]);
    assert.equal(rows.length,4);
    assert.equal(rows.find(r=>r.table==="posts").sourceOnly,"legacy");
    assert.equal(rows.find(r=>r.table==="posts").sqlite,1);
    assert.ok(!JSON.stringify(rows).includes("DO_NOT_LOG"));
  } finally { sqlite.close(); }
});
