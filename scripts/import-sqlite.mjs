// Imports a restored D1/SQLite export into the PostgreSQL schema created by `npm run db:migrate`.
//
//   npx wrangler d1 export <database-name> --remote --output=praca-d1.sql
//   node scripts/import-sqlite.mjs praca-d1.sql --inventory   read-only comparison (exit 2 for incompatible schemas)
//   node scripts/import-sqlite.mjs praca-d1.sql            validate in a transaction, then roll back
//   node scripts/import-sqlite.mjs praca-d1.sql --apply    import and commit
//   --clear-existing   first empty every destination table (in the same transaction, so a dry run
//                      rolls it back too). Use it to replace a throwaway test account or seeded defaults.
//
// The input may be a `praca-d1-jsonl` export (.jsonl), a D1 `.sql` export, or a restored SQLite file.
//
// IDs, UUIDs, hashes, salts, JSON payloads and timestamps are copied verbatim. Identity
// sequences are advanced past the imported maximum. The target must be empty. Exits non-zero
// when any table count differs. Never commit the export: it contains credential hashes.
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import pg from "pg";

const quote = (name) => `"${name.replace(/"/g, '""')}"`;
/**
 * Loads the app's own `praca-d1-jsonl` export into an in-memory SQLite database. Refuses a file
 * that is truncated or inconsistent: a header, the per-table `table_end` counts and the footer
 * counts must all agree with the rows actually read. Columns are created untyped so every value
 * is copied exactly as exported.
 */
export function openJsonlExport(file) {
  const sqlite = new DatabaseSync(":memory:");
  const quoteId = (name) => `"${String(name).replace(/"/g, '""')}"`;
  const inserts = new Map();
  const loaded = new Map();
  const declared = new Map();
  let header = false;
  let footer = null;
  readFileSync(file, "utf8")
    .split("\n")
    .forEach((line, index) => {
      if (!line.trim()) return;
      let entry;
      try {
        entry = JSON.parse(line);
      } catch {
        throw new Error(`${file}: line ${index + 1} is not valid JSON.`);
      }
      if (entry.type === "header") {
        if (entry.format !== "praca-d1-jsonl")
          throw new Error(`${file}: unsupported export format ${JSON.stringify(entry.format)}.`);
        header = true;
      } else if (entry.type === "table") {
        const names = entry.columns.map((column) => column.name);
        sqlite.exec(`CREATE TABLE ${quoteId(entry.name)} (${names.map(quoteId).join(", ")})`);
        inserts.set(entry.name, {
          names,
          statement: sqlite.prepare(
            `INSERT INTO ${quoteId(entry.name)} (${names.map(quoteId).join(", ")}) VALUES (${names.map(() => "?").join(", ")})`,
          ),
        });
        loaded.set(entry.name, 0);
      } else if (entry.type === "row") {
        const insert = inserts.get(entry.table);
        if (!insert) throw new Error(`${file}: row for unknown table ${entry.table}.`);
        insert.statement.run(...insert.names.map((name) => entry.data[name] ?? null));
        loaded.set(entry.table, loaded.get(entry.table) + 1);
      } else if (entry.type === "table_end") {
        declared.set(entry.name, entry.rows);
      } else if (entry.counts) {
        footer = entry.counts;
      }
    });
  if (!header) throw new Error(`${file}: missing export header.`);
  if (!footer) throw new Error(`${file}: missing footer; the export is incomplete.`);
  for (const [table, count] of loaded) {
    if (declared.get(table) !== count || footer[table] !== count)
      throw new Error(
        `${file}: ${table} has ${count} rows but the export declares ${declared.get(table)} (footer ${footer[table]}).`,
      );
  }
  return sqlite;
}

export function openExport(file) {
  if (/\.jsonl$/i.test(file)) return openJsonlExport(file);
  if (!/\.sql$/i.test(file)) return new DatabaseSync(file, { readOnly: true });
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(readFileSync(file, "utf8"));
  return sqlite;
}

const IGNORED = /^(sqlite_|_cf_|d1_migrations$|_migrations$)/;

async function dependencyOrder(target) {
  const tables = (
    await target.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'",
    )
  ).rows
    .map((row) => row.table_name)
    .filter((name) => !IGNORED.test(name));
  const edges = (
    await target.query(
      "SELECT conrelid::regclass::text AS child, confrelid::regclass::text AS parent FROM pg_constraint WHERE contype = 'f'",
    )
  ).rows;
  const parents = new Map(tables.map((table) => [table, new Set()]));
  for (const { child, parent } of edges) {
    if (child !== parent && parents.has(child)) parents.get(child).add(parent);
  }
  const ordered = [];
  const remaining = new Set(tables);
  while (remaining.size) {
    const ready = [...remaining].filter((table) =>
      [...parents.get(table)].every((parent) => !remaining.has(parent)),
    );
    if (!ready.length) throw new Error(`Foreign-key cycle among: ${[...remaining].join(", ")}`);
    for (const table of ready.sort()) {
      ordered.push(table);
      remaining.delete(table);
    }
  }
  return ordered;
}

// Counts and column names only. Never log exported rows or reset sequences here.
export async function inventory(sqlite, target) {
  const names = sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all()
    .map(row => row.name).filter(name => !IGNORED.test(name));
  const tables = await dependencyOrder(target);
  const report = [];
  for (const table of [...new Set([...tables, ...names])].sort()) {
    const source = names.includes(table);
    const dest = tables.includes(table);
    const src = source ? sqlite.prepare(`PRAGMA table_info(${quote(table)})`).all().map(c => c.name) : [];
    const dst = dest ? (await target.query(
      "SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1", [table]
    )).rows.map(c => c.column_name) : [];
    const missing = src.filter(c => !dst.includes(c));
    report.push({
      table,
      sqlite: source ? sqlite.prepare(`SELECT count(*) AS n FROM ${quote(table)}`).get().n : null,
      postgres: dest ? Number((await target.query(`SELECT count(*) AS n FROM ${quote(table)}`)).rows[0].n) : null,
      sourceOnly: missing.join(", "),
      targetOnly: dst.filter(c => !src.includes(c)).join(", "),
      blocked: !source || !dest || missing.length > 0,
    });
  }
  if (!names.length || !tables.length) throw Error("Empty source or destination schema");
  return report;
}

export async function importSqlite({ sqlite, target, log = () => {}, resetSequences = true }) {
  const order = await dependencyOrder(target);
  const sqliteTables = new Set(
    sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all()
      .map((row) => row.name)
      .filter((name) => !IGNORED.test(name)),
  );

  for (const table of order) {
    const { n } = (await target.query(`SELECT count(*)::int AS n FROM ${quote(table)}`)).rows[0];
    if (n) throw new Error(`Target table ${table} is not empty (${n} rows); refusing to import.`);
  }

  const report = [];
  for (const table of order) {
    if (!sqliteTables.has(table)) {
      report.push({ table, sqlite: 0, postgres: 0, ok: true, note: "absent from export" });
      continue;
    }
    const sqliteColumns = sqlite
      .prepare(`PRAGMA table_info(${quote(table)})`)
      .all()
      .map((c) => c.name);
    const targetColumns = (
      await target.query(
        "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1",
        [table],
      )
    ).rows.map((row) => row.column_name);
    const columns = sqliteColumns.filter((name) => targetColumns.includes(name));
    const dropped = sqliteColumns.filter((name) => !targetColumns.includes(name));
    const rows = sqlite
      .prepare(`SELECT ${columns.map(quote).join(", ")} FROM ${quote(table)}`)
      .all();

    const perInsert = Math.max(1, Math.floor(30000 / Math.max(columns.length, 1)));
    for (let start = 0; start < rows.length; start += perInsert) {
      const chunk = rows.slice(start, start + perInsert);
      const params = [];
      const tuples = chunk.map((row) => {
        const placeholders = columns.map((column) => {
          params.push(row[column] === undefined ? null : row[column]);
          return `$${params.length}`;
        });
        return `(${placeholders.join(", ")})`;
      });
      await target.query(
        `INSERT INTO ${quote(table)} (${columns.map(quote).join(", ")}) VALUES ${tuples.join(", ")}`,
        params,
      );
    }

    const postgres = (await target.query(`SELECT count(*)::int AS n FROM ${quote(table)}`)).rows[0]
      .n;
    report.push({
      table,
      sqlite: rows.length,
      postgres,
      ok: rows.length === postgres,
      note: dropped.length ? `columns not in destination: ${dropped.join(", ")}` : "",
    });
    log(`${table}: ${rows.length} -> ${postgres}`);
  }

  const sequences = !resetSequences ? [] : (
    await target.query(
      "SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = 'public' AND column_default LIKE 'nextval%'",
    )
  ).rows;
  for (const { table_name: table, column_name: column } of sequences) {
    await target.query(
      `SELECT setval(pg_get_serial_sequence($1, $2), COALESCE(MAX(${quote(column)}), 0) + 1, false) FROM ${quote(table)}`,
      [quote(table), column],
    );
  }

  const ignored = [...sqliteTables].filter((name) => !order.includes(name));
  return { report, ignoredSqliteTables: ignored, sequencesReset: sequences.length };
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const [file] = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
  const apply = process.argv.includes("--apply");
  const inspect = process.argv.includes("--inventory");
  if (inspect && (apply || process.argv.includes("--clear-existing")))
    throw Error("Inventory cannot be combined with write flags.");
  const connectionString = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!file)
    throw new Error(
      "Usage: node scripts/import-sqlite.mjs <export.jsonl|export.sql|restored.sqlite> [--apply]",
    );
  if (!connectionString) throw new Error("DATABASE_URL is not set.");

  const client = new pg.Client({ connectionString });
  await client.connect();
  const sqlite = openExport(file);
  try {
    await client.query(inspect ? "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY" : "BEGIN");
    const summary = await inventory(sqlite, client);
    console.table(summary);
    if (inspect) {
      await client.query("ROLLBACK");
      if (summary.some(row => row.blocked)) process.exitCode = 2;
    } else {
      if (apply && summary.some(row => row.blocked))
        throw Error("Schema mismatch. Resolve missing tables and unmapped source columns before applying.");
      if (process.argv.includes("--clear-existing")) {
        const tables = (
          await client.query(
            "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'",
          )
        ).rows
          .map((row) => row.table_name)
          .filter((name) => !IGNORED.test(name));
        for (const table of tables) {
          const { n } = (await client.query(`SELECT count(*)::int AS n FROM ${quote(table)}`))
            .rows[0];
          if (n) console.log(`[import] clearing ${table}: ${n} existing rows`);
        }
        await client.query(`TRUNCATE ${tables.map(quote).join(", ")} RESTART IDENTITY CASCADE`);
      }
      const result = await importSqlite({ sqlite, target: client, log: console.log, resetSequences: apply });
      console.table(result.report);
      console.log("Tables in the export that have no destination:", result.ignoredSqliteTables);
      const bad = result.report.filter((row) => !row.ok);
      if (bad.length)
        throw new Error(`Row-count mismatch in: ${bad.map((row) => row.table).join(", ")}`);
      await client.query(apply ? "COMMIT" : "ROLLBACK");
      console.log(
        apply ? "[import] committed." : "[import] validated and rolled back; pass --apply to commit.",
      );
    }
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    sqlite.close();
    await client.end();
  }
}
