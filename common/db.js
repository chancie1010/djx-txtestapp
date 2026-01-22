const DB_NAME = "emoji_gallery";
const TABLE = "emojis";
const META = "meta";

let _opened = false;
let _opening = null;

function isAppPlus() {
  return typeof plus !== "undefined" && plus.sqlite;
}

function openDB() {
  if (!isAppPlus()) return Promise.reject(new Error("Not in App-Plus runtime"));
  if (_opened) return Promise.resolve();
  if (_opening) return _opening;

  _opening = new Promise((resolve, reject) => {
    plus.sqlite.openDatabase({
      name: DB_NAME,
      path: `_doc/${DB_NAME}.db`,
      success: () => {
        _opened = true;
        resolve();
      },
      fail: (e) => {
        const msg = (e && (e.message || e.toString())) || "";
        if (/already\s*open/i.test(msg) || /Same Name Already Open/i.test(msg)) {
          _opened = true;
          resolve();
          return;
        }
        reject(e);
      }
    });
  }).finally(() => {
    _opening = null;
  });

  return _opening;
}

function closeDB() {
  if (!isAppPlus()) return Promise.resolve();
  if (!_opened) return Promise.resolve();
  return new Promise((resolve) => {
    plus.sqlite.closeDatabase({
      name: DB_NAME,
      success: () => {
        _opened = false;
        resolve();
      },
      fail: () => {
        _opened = false;
        resolve();
      }
    });
  });
}

function execute(sql) {
  return new Promise((resolve, reject) => {
    plus.sqlite.executeSql({
      name: DB_NAME,
      sql,
      success: resolve,
      fail: reject
    });
  });
}

function select(sql) {
  return new Promise((resolve, reject) => {
    plus.sqlite.selectSql({
      name: DB_NAME,
      sql,
      success: resolve,
      fail: reject
    });
  });
}

async function tableInfo(table) {
  const rows = await select(`PRAGMA table_info(${table})`);
  return rows || [];
}

async function ensureColumn(table, colName, colDef) {
  const info = await tableInfo(table);
  const exists = info.some((r) => r && r.name === colName);
  if (!exists) {
    await execute(`ALTER TABLE ${table} ADD COLUMN ${colName} ${colDef}`);
  }
}

async function initSchema() {
  await openDB();

  await execute(`
    CREATE TABLE IF NOT EXISTS ${TABLE} (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE,
      thumbPath TEXT,
      originalPath TEXT,
      displayName TEXT,
      localPath TEXT,
      sourceType TEXT,
      pinned INTEGER DEFAULT 0,
      createdAt INTEGER DEFAULT (strftime('%s','now'))
    )
  `);

  await execute(`
    CREATE TABLE IF NOT EXISTS ${META} (
      k TEXT PRIMARY KEY,
      v TEXT
    )
  `);

  await ensureColumn(TABLE, "displayName", "TEXT");
  await ensureColumn(TABLE, "localPath", "TEXT");
  await ensureColumn(TABLE, "sourceType", "TEXT");
  await ensureColumn(TABLE, "pinned", "INTEGER DEFAULT 0");
  await ensureColumn(TABLE, "createdAt", "INTEGER");
}

async function getMeta(k) {
  await openDB();
  const kk = String(k).replace(/'/g, "''");
  const rows = await select(`SELECT v FROM ${META} WHERE k='${kk}' LIMIT 1`);
  return rows && rows[0] ? rows[0].v : null;
}

async function setMeta(k, v) {
  await openDB();
  const kk = String(k).replace(/'/g, "''");
  const vv = String(v).replace(/'/g, "''");
  await execute(`INSERT OR REPLACE INTO ${META}(k, v) VALUES('${kk}', '${vv}')`);
}

async function countEmojis() {
  await openDB();
  const rows = await select(`SELECT COUNT(*) as c FROM ${TABLE}`);
  return rows && rows[0] ? rows[0].c : 0;
}

async function insertOpenmojiBatch(records) {
  await openDB();
  await execute("BEGIN TRANSACTION");
  try {
    for (const r of records) {
      const code = String(r.code || "").replace(/'/g, "''");
      const t = String(r.thumbPath || "").replace(/'/g, "''");
      const o = String(r.originalPath || "").replace(/'/g, "''");
      const dn = String(r.displayName || r.code || "").replace(/'/g, "''");

      await execute(
        `INSERT OR IGNORE INTO ${TABLE}(code, thumbPath, originalPath, displayName, pinned)
         VALUES('${code}','${t}','${o}','${dn}', 0)`
      );
    }
    await execute("COMMIT");
  } catch (e) {
    await execute("ROLLBACK");
    throw e;
  }
}

async function insertBatch(records) {
  return insertOpenmojiBatch(records);
}

async function insertUploaded({ displayName, localPath, sourceType }) {
  await openDB();
  const dn = String(displayName || "").replace(/'/g, "''");
  const lp = String(localPath || "").replace(/'/g, "''");
  const st = String(sourceType || "album").replace(/'/g, "''");
  await execute(
    `INSERT INTO ${TABLE}(code, thumbPath, originalPath, displayName, localPath, sourceType, pinned)
     VALUES(NULL, NULL, NULL, '${dn}', '${lp}', '${st}', 1)`
  );
}

async function renameEmoji(id, newName) {
  await openDB();
  const nn = String(newName || "").replace(/'/g, "''");
  const hasZh = /[\u4e00-\u9fa5]/.test(newName || "");
  const pinned = hasZh ? 1 : 0;
  await execute(`UPDATE ${TABLE} SET displayName='${nn}', pinned=${pinned} WHERE id=${Number(id)}`);
}

async function deleteEmoji(id) {
  await openDB();
  await execute(`DELETE FROM ${TABLE} WHERE id=${Number(id)}`);
}

async function getById(id) {
  await openDB();
  const rows = await select(`SELECT * FROM ${TABLE} WHERE id=${Number(id)} LIMIT 1`);
  return rows && rows[0] ? rows[0] : null;
}

async function queryPage(offset, limit) {
  await openDB();
  const off = Number(offset) || 0;
  const lim = Number(limit) || 50;

  const rows = await select(`
    SELECT id, code, thumbPath, originalPath, displayName, localPath, sourceType, pinned
    FROM ${TABLE}
    ORDER BY pinned DESC,
             (localPath IS NOT NULL) DESC,
             id ASC
    LIMIT ${lim} OFFSET ${off}
  `);
  return rows || [];
}

async function resetAll() {
  await openDB();
  await execute("BEGIN TRANSACTION");
  try {
    await execute(`DELETE FROM ${TABLE}`);
    await execute(`DELETE FROM ${META}`);
    await execute("COMMIT");
  } catch (e) {
    await execute("ROLLBACK");
    throw e;
  }
}

function readDir(url) {
  return new Promise((resolve, reject) => {
    plus.io.resolveLocalFileSystemURL(
      url,
      (entry) => {
        const reader = entry.createReader();
        reader.readEntries((entries) => resolve(entries), reject);
      },
      reject
    );
  });
}

async function scanOpenmojiThumbs() {
  const thumbEntries = await readDir("_www/static/openmoji/thumb");
  const pngs = (thumbEntries || [])
    .filter((e) => e.isFile && /\.png$/i.test(e.name))
    .map((e) => e.name);

  const records = pngs.map((fn) => {
    const code = fn.replace(/\.png$/i, "");
    return {
      code,
      displayName: code,
      thumbPath: `/static/openmoji/thumb/${fn}`,
      originalPath: `/static/openmoji/original/${fn}`
    };
  });

  return records;
}

async function resetAndReimportOpenmoji() {
  if (!isAppPlus()) throw new Error("Not in App-Plus runtime");

  await initSchema();

  await execute("BEGIN TRANSACTION");
  try {
    await execute(`DELETE FROM ${TABLE}`);
    await execute(`DELETE FROM ${META}`);
    await execute("COMMIT");
  } catch (e) {
    await execute("ROLLBACK");
    throw e;
  }

  const records = await scanOpenmojiThumbs();
  const batchSize = 300;
  for (let i = 0; i < records.length; i += batchSize) {
    await insertOpenmojiBatch(records.slice(i, i + batchSize));
  }
  await setMeta("inited_openmoji", "1");
  return records.length;
}

module.exports = {
  DB_NAME,
  TABLE,

  openDB,
  closeDB,
  initSchema,

  getMeta,
  setMeta,

  countEmojis,
  queryPage,

  insertBatch,
  insertOpenmojiBatch,

  insertUploaded,
  renameEmoji,
  deleteEmoji,
  getById,

  resetAll,
  resetAndReimportOpenmoji
};
