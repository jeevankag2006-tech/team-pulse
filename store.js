const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
function createStore(file, seed = []) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS members (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL, team TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('available','busy','away')),
      note TEXT NOT NULL CHECK(length(note)<=80), updated_at TEXT NOT NULL
    ); CREATE INDEX IF NOT EXISTS members_status_team ON members(status,team);`);
  const insert = db.prepare('INSERT OR IGNORE INTO members VALUES (?,?,?,?,?,?,?)');
  db.exec('BEGIN IMMEDIATE');
  try { for (const m of seed) insert.run(m.id,m.name,m.role,m.team,m.status,m.note,m.updatedAt); db.exec('COMMIT'); }
  catch (e) { db.exec('ROLLBACK'); throw e; }
  const select = 'SELECT id,name,role,team,status,note,updated_at AS updatedAt FROM members';
  const find = db.prepare(select+' WHERE id=?');
  const update = db.prepare('UPDATE members SET status=?,note=?,updated_at=? WHERE id=?');
  return {
    all: () => db.prepare(select).all(),
    update(id,status,note) {
      db.exec('BEGIN IMMEDIATE');
      try {
        const old = find.get(id);
        if (!old) { db.exec('COMMIT'); return null; }
        const updatedAt = new Date(Math.max(Date.now(),Date.parse(old.updatedAt)+1)).toISOString();
        update.run(status,note,updatedAt,id);
        const member = find.get(id); db.exec('COMMIT'); return member;
      } catch(e) { db.exec('ROLLBACK'); throw e; }
    },
    close: () => db.close()
  };
}
module.exports = { createStore };
