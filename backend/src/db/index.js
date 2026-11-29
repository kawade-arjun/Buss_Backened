import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { DatabaseSync } from 'node:sqlite';
import { env } from '../config/env.js';

const { Pool } = pg;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, '../..');

let pool = null;
let sqliteDb = null;
let dialect = env.databaseUrl ? 'postgres' : 'sqlite';

function toSqliteParams(sql, params = []) {
  const orderedParams = [];
  const convertedSql = sql.replace(/\$(\d+)/g, (_, idxStr) => {
    const idx = Number(idxStr) - 1;
    let val = params[idx];
    if (typeof val === 'boolean') {
      val = val ? 1 : 0;
    } else if (val === undefined) {
      val = null;
    }
    orderedParams.push(val);
    return '?';
  });
  return { sql: convertedSql, params: orderedParams };
}

export function getDialect() {
  return dialect;
}

export async function initDb(customSqlitePath = null) {
  if (env.databaseUrl && !customSqlitePath) {
    dialect = 'postgres';
    if (!pool) {
      const useSsl = !env.databaseUrl.includes('localhost') && !env.databaseUrl.includes('127.0.0.1');
      pool = new Pool({
        connectionString: env.databaseUrl,
        ssl: useSsl ? { rejectUnauthorized: false } : false
      });
    }
    return { dialect };
  }

  dialect = 'sqlite';
  if (!sqliteDb) {
    const dbPath = customSqlitePath || env.sqlitePath;
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    sqliteDb = new DatabaseSync(dbPath);
    sqliteDb.exec('PRAGMA foreign_keys = ON;');
  }
  return { dialect };
}

export async function query(sql, params = []) {
  await initDb();
  if (dialect === 'postgres') {
    const result = await pool.query(sql, params);
    return {
      rows: result.rows,
      rowCount: result.rowCount ?? result.rows.length
    };
  }

  const { sql: sqliteSql, params: sqliteParams } = toSqliteParams(sql, params);
  const stmt = sqliteDb.prepare(sqliteSql);
  const trimmed = sqliteSql.trim().toUpperCase();
  if (trimmed.startsWith('SELECT') || trimmed.startsWith('WITH') || /\bRETURNING\b/i.test(sqliteSql)) {
    const rows = stmt.all(...sqliteParams);
    return { rows, rowCount: rows.length };
  }
  const info = stmt.run(...sqliteParams);
  return {
    rows: [],
    rowCount: Number(info.changes || 0),
    lastInsertRowid: Number(info.lastInsertRowid || 0)
  };
}

export async function runSchema() {
  await initDb();
  const schemaFile = dialect === 'postgres' ? 'schema.postgres.sql' : 'schema.sqlite.sql';
  const schemaSql = fs.readFileSync(path.join(backendRoot, schemaFile), 'utf8');
  if (dialect === 'postgres') {
    await pool.query(schemaSql);
  } else {
    sqliteDb.exec(schemaSql);
  }
}

export async function closeDb() {
  if (pool) {
    await pool.end();
    pool = null;
  }
  if (sqliteDb) {
    sqliteDb.close();
    sqliteDb = null;
  }
}
