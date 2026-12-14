**Live Demo:** https://team-pulse-j5g6.onrender.com

# Team Pulse — Team Availability Tracker

**Live app:** PASTE YOUR RENDER LINK HERE

Workora Full Stack Development — Task 5. A responsive team availability board using Node.js, Express, SQLite and vanilla JavaScript.

![Team Pulse dashboard](screenshot.png)

## Features
- Fourteen fictional team members, with Available, Busy and Away statuses.
- Status notes up to 80 characters, search, combined filters, team availability bars and live totals.
- Server-Sent Events push committed changes to open pages; EventSource reconnects automatically and reloads current records. A 10-second polling fallback runs while disconnected.
- SQLite persists status changes with schema constraints and an indexed status/team field.

## Run locally

Requires Node.js 22.13 or later (22.16.0 tested for the database logic).

```sh
npm install
npm start
```

Open http://localhost:3000. In another terminal, run `npm run check` and `npm test`. Stop the server before `npm run reset` to restore the seed data. `DB_PATH` can optionally override the default database location `data/members.sqlite`.

## API

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/api/members` | Alphabetical member list; optional `status` and `team` filters |
| PATCH | `/api/members/:id/status` | Save `{ "status": "busy", "note": "In a meeting" }` |
| GET | `/api/summary` | Overall and per-team availability counts |
| GET | `/api/events` | SSE stream, named `status` events and heartbeat comments |

Invalid input returns 400, unknown members/routes return 404. API errors use JSON with an `error` field.

## Architecture

Browser → Express REST routes → API logic → SQLite. After a committed PATCH, the API broadcasts the changed member to SSE subscribers. Clients update their cards and fetch updated summaries. The SQLite table has id, name, role, team, status, note, and updated_at columns, with status and note constraints.

## Deployment

Create a public GitHub repository and a Render Node Web Service. Build command `npm install`, start command `npm start`, health check `/api/summary`, Node 22.16.0. Replace the live-link placeholder above. Run `node check-api.mjs https://YOUR-APP.onrender.com` against your deployed URL.

Free Render instances can sleep and have an ephemeral filesystem; SQLite records may reset on restart or redeployment. For durable production data, use a persistent disk or managed database. SSE broadcasting is in-process and intended for one instance; multiple instances would need shared pub/sub. The app is a public fictional practice board, not an authenticated employee system. Do not enter real private data.

## Testing

- Original Workora checker: 14/14 passed through a temporary native HTTP adapter using the same API module and database. Express could not be installed in the development sandbox because the npm registry was unreachable.
- `npm test`: 4/4 passed, including persistence after reopening SQLite, validation and counts.
- Chromium with a request bridge and simulated EventSource: status changes, actual SSE payload rendering in a second page, counts, filters, search, note saving, simulated reconnect and 375px layout passed. Native browser networking was blocked; real two-window automatic reconnect and Express integration still require verification locally and on Render.

## Learning reflection

Add your own explanation of how PATCH, transactions and SSE work together, what you tested manually, and what you would change for a production system before submission.
