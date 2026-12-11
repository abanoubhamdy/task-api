'use strict';

const express = require('express');

function createApp(db) {
  const app = express();
  app.use(express.json());

  const stmts = {
    insert: db.prepare(
      'INSERT INTO tasks (title, notes, status, due_date) VALUES (@title, @notes, @status, @due_date)'
    ),
    byId: db.prepare('SELECT * FROM tasks WHERE id = ?'),
    all: db.prepare('SELECT * FROM tasks ORDER BY id'),
    byStatus: db.prepare('SELECT * FROM tasks WHERE status = ? ORDER BY id'),
    update: db.prepare(
      `UPDATE tasks
          SET title = @title, notes = @notes, status = @status,
              due_date = @due_date, updated_at = datetime('now')
        WHERE id = @id`
    ),
    remove: db.prepare('DELETE FROM tasks WHERE id = ?'),
  };

  app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/tasks', (req, res) => {
    const { status } = req.query;
    const rows = status ? stmts.byStatus.all(status) : stmts.all.all();
    res.json({ count: rows.length, tasks: rows });
  });

  app.get('/tasks/:id', (req, res) => {
    const task = stmts.byId.get(Number(req.params.id));
    if (!task) return res.status(404).json({ error: 'task not found' });
    res.json(task);
  });

  app.post('/tasks', (req, res) => {
    const body = req.body || {};
    const info = stmts.insert.run({
      title: body.title,
      notes: body.notes || '',
      status: body.status || 'todo',
      due_date: body.due_date || null,
    });
    res.status(201).json(stmts.byId.get(info.lastInsertRowid));
  });

  app.patch('/tasks/:id', (req, res) => {
    const id = Number(req.params.id);
    const existing = stmts.byId.get(id);
    if (!existing) return res.status(404).json({ error: 'task not found' });

    const body = req.body || {};
    stmts.update.run({
      id,
      title: body.title !== undefined ? body.title : existing.title,
      notes: body.notes !== undefined ? body.notes : existing.notes,
      status: body.status !== undefined ? body.status : existing.status,
      due_date: body.due_date !== undefined ? body.due_date : existing.due_date,
    });
    res.json(stmts.byId.get(id));
  });

  app.delete('/tasks/:id', (req, res) => {
    const info = stmts.remove.run(Number(req.params.id));
    if (info.changes === 0) return res.status(404).json({ error: 'task not found' });
    res.status(204).end();
  });

  app.use((req, res) => {
    res.status(404).json({ error: 'route not found' });
  });

  return app;
}

module.exports = { createApp };
