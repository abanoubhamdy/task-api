# task-api

A small REST API for a to-do list, built with Node.js, Express and SQLite.

I built it to practise the parts of backend work I had only read about before: designing a
database schema, writing routes that check their input, and testing an HTTP API properly
instead of clicking through it by hand.

## What it does

- Create, read, update and delete tasks
- Each task has a title, optional notes, a status (`todo`, `doing` or `done`) and an optional due date
- List all tasks, or only the ones with a given status
- Bad input comes back as a `400` with a message that says which field is wrong, instead of a crash

## Requirements

Node.js 18 or newer.

## Run it

```bash
npm install
npm start
```

The API starts on http://localhost:3000. Data is kept in `tasks.db` in the project folder.
Set `PORT` or `DB_FILE` to change either one:

```bash
PORT=4000 DB_FILE=./dev.db npm start
```

## Run the tests

```bash
npm test
```

The tests start the app on a random free port with a fresh in-memory database, so they never
touch your real data. There are 16 tests covering the happy path and the error cases.

## Endpoints

| Method | Path            | What it does                                  |
| ------ | --------------- | --------------------------------------------- |
| GET    | `/health`       | Says whether the API is up                    |
| GET    | `/tasks`        | Lists tasks. Add `?status=done` to filter      |
| GET    | `/tasks/:id`    | Returns one task                              |
| POST   | `/tasks`        | Creates a task                                |
| PATCH  | `/tasks/:id`    | Updates only the fields you send              |
| DELETE | `/tasks/:id`    | Deletes a task                                |

### Example

```bash
curl -X POST http://localhost:3000/tasks \
  -H 'Content-Type: application/json' \
  -d '{"title": "Write the README", "due_date": "2026-12-20"}'
```

```json
{
  "id": 1,
  "title": "Write the README",
  "notes": "",
  "status": "todo",
  "due_date": "2026-12-20",
  "created_at": "2026-12-11 17:02:11",
  "updated_at": "2026-12-11 17:02:11"
}
```

A rejected request looks like this:

```json
{
  "error": "invalid task",
  "fields": { "status": "status must be one of: todo, doing, done" }
}
```

## How it is put together

```
server.js          starts the HTTP server and opens the database file
src/app.js         builds the Express app: routes, error handling
src/db.js          opens SQLite and creates the table
src/validation.js  checks request bodies before they reach the database
test/tasks.test.js the tests
```

`createApp(db)` takes the database as an argument, which is why the tests can hand it a
throw-away in-memory database instead of the real file.

## What I learned

- How to keep HTTP concerns in the routes and SQL in prepared statements, so the same query is
  not rewritten in three places.
- Why validation belongs on the server even when the form already checks the input.
- How to test an API by starting it on port `0` and sending real requests to it, which catches
  things a unit test of a function would miss (status codes, JSON shape, malformed bodies).
- Why `PATCH` should only touch the fields the client actually sent, and how to tell "not sent"
  apart from "sent as null".

## Licence

MIT. See [LICENSE](LICENSE).
