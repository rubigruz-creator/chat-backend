const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, '../../db/database.db');
const db = new sqlite3.Database(dbPath);

// Включаем WAL режим
db.run('PRAGMA journal_mode=WAL');
db.run('PRAGMA foreign_keys=ON');

module.exports = db;
