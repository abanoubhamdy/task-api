'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../src/app');
const { createDb } = require('../src/db');

let server;
let baseUrl;

before(async () => {
  // A fresh in-memory database keeps the tests away from any real data.
  const app = createApp(createDb());
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

async function request(method, path, body) {
  const options = { method, headers: {} };
  if (body !== undefined) {
    options.headers['content-type'] = 'application/json';
    options.body = typeof body === 'string' ? body : JSON.stringify(body);
  }
  const response = await fetch(baseUrl + path, options);
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}

async function createTask(fields = {}) {
  const { status, body } = await request('POST', '/tasks', { title: 'Test task', ...fields });
  assert.equal(status, 201);
  return body;
}

test('GET /health reports that the API is running', async () => {
  const { status, body } = await request('GET', '/health');
  assert.equal(status, 200);
  assert.deepEqual(body, { status: 'ok' });
});

test('POST /tasks creates a task with the defaults applied', async () => {
  const task = await createTask({ title: '  Write the README  ' });
  assert.equal(task.title, 'Write the README');
  assert.equal(task.status, 'todo');
  assert.equal(task.notes, '');
  assert.equal(task.due_date, null);
  assert.ok(task.id > 0);
});

test('POST /tasks rejects a task without a title', async () => {
  const { status, body } = await request('POST', '/tasks', { notes: 'no title here' });
  assert.equal(status, 400);
  assert.match(body.fields.title, /required/);
});

test('POST /tasks rejects an unknown status', async () => {
  const { status, body } = await request('POST', '/tasks', { title: 'Task', status: 'finished' });
  assert.equal(status, 400);
  assert.match(body.fields.status, /must be one of/);
});

test('POST /tasks rejects a due date that is not a real date', async () => {
  const { status, body } = await request('POST', '/tasks', { title: 'Task', due_date: '2026-02-30' });
  assert.equal(status, 400);
  assert.match(body.fields.due_date, /YYYY-MM-DD/);
});

test('POST /tasks returns 400 when the body is not valid JSON', async () => {
  const { status, body } = await request('POST', '/tasks', '{"title": ');
  assert.equal(status, 400);
  assert.equal(body.error, 'invalid JSON body');
});

test('GET /tasks/:id returns the task', async () => {
  const created = await createTask({ title: 'Read me back' });
  const { status, body } = await request('GET', `/tasks/${created.id}`);
  assert.equal(status, 200);
  assert.equal(body.id, created.id);
  assert.equal(body.title, 'Read me back');
});

test('GET /tasks/:id returns 404 for a task that does not exist', async () => {
  const { status, body } = await request('GET', '/tasks/999999');
  assert.equal(status, 404);
  assert.equal(body.error, 'task not found');
});

test('GET /tasks/:id rejects an id that is not a number', async () => {
  const { status } = await request('GET', '/tasks/abc');
  assert.equal(status, 400);
});

test('PATCH /tasks/:id changes only the fields it is given', async () => {
  const created = await createTask({ title: 'Keep the title', notes: 'Keep the notes' });
  const { status, body } = await request('PATCH', `/tasks/${created.id}`, { status: 'done' });
  assert.equal(status, 200);
  assert.equal(body.status, 'done');
  assert.equal(body.title, 'Keep the title');
  assert.equal(body.notes, 'Keep the notes');
});

test('PATCH /tasks/:id rejects a body with no known fields', async () => {
  const created = await createTask();
  const { status, body } = await request('PATCH', `/tasks/${created.id}`, { colour: 'blue' });
  assert.equal(status, 400);
  assert.match(body.fields.body, /at least one of/);
});

test('GET /tasks?status= returns only tasks with that status', async () => {
  await createTask({ title: 'Done task', status: 'done' });
  await createTask({ title: 'Open task', status: 'todo' });

  const { status, body } = await request('GET', '/tasks?status=done');
  assert.equal(status, 200);
  assert.ok(body.count >= 1);
  assert.ok(body.tasks.every((task) => task.status === 'done'));
});

test('GET /tasks?status= rejects a status it does not know', async () => {
  const { status } = await request('GET', '/tasks?status=archived');
  assert.equal(status, 400);
});

test('DELETE /tasks/:id removes the task', async () => {
  const created = await createTask({ title: 'Delete me' });
  const deleted = await request('DELETE', `/tasks/${created.id}`);
  assert.equal(deleted.status, 204);

  const { status } = await request('GET', `/tasks/${created.id}`);
  assert.equal(status, 404);
});

test('DELETE /tasks/:id returns 404 the second time', async () => {
  const created = await createTask({ title: 'Delete me twice' });
  await request('DELETE', `/tasks/${created.id}`);
  const { status } = await request('DELETE', `/tasks/${created.id}`);
  assert.equal(status, 404);
});

test('an unknown route returns a JSON 404', async () => {
  const { status, body } = await request('GET', '/nope');
  assert.equal(status, 404);
  assert.equal(body.error, 'route not found');
});
