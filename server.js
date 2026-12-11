'use strict';

const path = require('node:path');
const { createApp } = require('./src/app');
const { createDb } = require('./src/db');

const port = Number(process.env.PORT) || 3000;
const dbFile = process.env.DB_FILE || path.join(__dirname, 'tasks.db');

const db = createDb(dbFile);
const app = createApp(db);

app.listen(port, () => {
  console.log(`task-api listening on http://localhost:${port}`);
  console.log(`database: ${dbFile}`);
});
