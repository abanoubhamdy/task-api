'use strict';

const express = require('express');
const { STATUSES, validateCreate, validateUpdate, validateId } = require('./validation');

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

  function badRequest(res, message, fields) {
    return res.status(400).json({ error: message, fields });
  }

  app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/tasks', (req, res) => {
    const { status } = req.query;
    if (status !== undefined && !STATUSES.includes(status)) {
      return badRequest(res, 'invalid query', {
        status: `status must be one of: ${STATUSES.join(', ')}`,
      });
    }
    const rows = status ? stmts.byStatus.all(status) : stmts.all.all();
    res.json({ count: rows.length, tasks: rows });
  });

  app.get('/tasks/:id', (req, res) => {
    const id = validateId(req.params.id);
    if (id === null) return badRequest(res, 'invalid task id', { id: 'must be a positive whole number' });

    const task = stmts.byId.get(id);
    if (!task) return res.status(404).json({ error: 'task not found' });
    res.json(task);
  });

  app.post('/tasks', (req, res) => {
    const { errors, values } = validateCreate(req.body);
    if (Object.keys(errors).length > 0) return badRequest(res, 'invalid task', errors);

    const info = stmts.insert.run({
      title: values.title,
      notes: values.notes ?? '',
      status: values.status ?? 'todo',
      due_date: values.due_date ?? null,
    });
    res.status(201).json(stmts.byId.get(info.lastInsertRowid));
  });

  app.patch('/tasks/:id', (req, res) => {
    const id = validateId(req.params.id);
    if (id === null) return badRequest(res, 'invalid task id', { id: 'must be a positive whole number' });

    const existing = stmts.byId.get(id);
    if (!existing) return res.status(404).json({ error: 'task not found' });

    const { errors, values } = validateUpdate(req.body);
    if (Object.keys(errors).length > 0) return badRequest(res, 'invalid task', errors);

    stmts.update.run({
      id,
      title: values.title ?? existing.title,
      notes: values.notes ?? existing.notes,
      status: values.status ?? existing.status,
      due_date: values.due_date !== undefined ? values.due_date : existing.due_date,
    });
    res.json(stmts.byId.get(id));
  });

  app.delete('/tasks/:id', (req, res) => {
    const id = validateId(req.params.id);
    if (id === null) return badRequest(res, 'invalid task id', { id: 'must be a positive whole number' });

    const info = stmts.remove.run(id);
    if (info.changes === 0) return res.status(404).json({ error: 'task not found' });
    res.status(204).end();
  });

  app.use((req, res) => {
    res.status(404).json({ error: 'route not found' });
  });

  // Turns a malformed JSON body into a 400 instead of a 500.
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
      return badRequest(res, 'invalid JSON body', { body: 'could not be parsed as JSON' });
    }
    console.error(err);
    res.status(500).json({ error: 'internal server error' });
  });

  return app;
}

module.exports = { createApp };
