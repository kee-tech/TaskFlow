# RE:WIND 2026 — Project Report

**Team / Solo name:** Keerthana (kee-tech)
**Project / Track:** Track 02 — TaskFlow
**Repository URL:** https://github.com/kee-tech/TaskFlow

## 1. Problem Understanding

TaskFlow is a Kanban-style task management web application with a Node.js/Express backend and a JSON-file datastore (`data/tasks.json`) that lets users create, view, search, move across columns (`todo`, `doing`, `done`), and delete tasks. The starter application contained 13 intentional bugs spanning frontend DOM/CSS layout, event handling, XSS sanitization, async race conditions, timezone handling, REST routing, validation, and concurrent file persistence.

## 2. Bug Fixes

### Bug 01 — Form ID mismatch
- **Problem:** Submitting the "New task" form crashed on load and could not create tasks; submitting the form should create a new task.
- **Root cause:** `public/index.html` line 21 used `id="taskForm"`, while `public/app.js` queried `#task-form`.
- **Fix:** Changed `id="taskForm"` to `id="task-form"` in `public/index.html` to match the JavaScript selector.
- **Verification:** Before the fix, the form could not be submitted. After the fix, reloaded the app, submitted the form, confirmed the task was added, and verified via `npm test` (`Bug 1: form id matches #task-form`).

### Bug 02 — Toast overlay blocking clicks
- **Problem:** Users could not click buttons on the board behind the toast area; clicks should pass through the overlay to the board.
- **Root cause:** `public/style.css` line 44 gave `.toast-stack` a fixed full-screen overlay without disabling pointer events.
- **Fix:** Added `pointer-events: none;` to `.toast-stack` so the container never intercepts mouse clicks.
- **Verification:** Triggered a toast notification and clicked buttons underneath it; verified via `npm test` (`Bug 2: .toast-stack does not block clicks`).

### Bug 03 — Board horizontal overflow on desktop and mobile
- **Problem:** The 3 columns overflowed horizontally on smaller screens; columns should fit desktop viewports and stack vertically on mobile.
- **Root cause:** `public/style.css` line 32 used fixed `repeat(3, 340px)`, and the mobile media query (lines 47–50) did not stack columns.
- **Fix:** Changed `.board` to `grid-template-columns: repeat(3, minmax(0, 1fr))` with `width: 100%;` and added `grid-template-columns: 1fr;` inside `@media (max-width: 860px)`.
- **Verification:** Resized the browser to mobile width and confirmed the columns stack cleanly without horizontal overflow; verified via `npm test` (`Bug 3: .board is responsive on desktop and mobile`).

### Bug 04 — Assignment instead of comparison in `render()`
- **Problem:** Tasks appeared in every column and their status was overwritten; each task should appear only in its matching status column.
- **Root cause:** `public/app.js` line 88 used the assignment operator `t.status = status` instead of strict equality `t.status === status`.
- **Fix:** Changed `=` to `===` inside the filter condition in `render()`.
- **Verification:** Reloaded the board and confirmed each task stays in its own column; verified via `npm test` (`Bug 4: render() filters with === instead of =`).

### Bug 05 — Duplicate click event listeners
- **Problem:** Move and Delete actions fired multiple times after re-renders; each click should trigger its action once.
- **Root cause:** `public/app.js` lines 93–101 attached the `#board` click listener inside `render()`, adding a new listener on every re-render.
- **Fix:** Moved the `#board` click event listener outside `render()` so it is registered only once on page load.
- **Verification:** Moved and deleted tasks across multiple renders and confirmed each click fired once; verified via `npm test` (`Bug 5: board click listener is outside render()`).

### Bug 06 — Cross-site scripting (XSS) in task cards
- **Problem:** HTML/JS in task titles or assignees rendered as active markup; user input should render safely as plain text.
- **Root cause:** `public/app.js` lines 50–54 interpolated raw `task.title` and `task.assignee` directly into `innerHTML`.
- **Fix:** Added an `escapeHtml()` helper and wrapped `task.title` and `task.assignee` before interpolating them into the card HTML template.
- **Verification:** Added `<b>Test</b>` and `<img src=x onerror=alert(1)>` and confirmed they rendered as plain text; verified via `npm test` (`Bug 6: cardHtml escapes title and assignee to prevent XSS`).

### Bug 07 — Search race condition
- **Problem:** Slower search responses could overwrite newer search results; only the response for the latest query should update the UI.
- **Root cause:** `public/app.js` lines 104–114 applied every `load()` response without checking whether a newer request had already started.
- **Fix:** Added a `loadSeq` sequence counter and checked `if (seq !== loadSeq) return;` to ignore stale responses.
- **Verification:** Typed quickly into the search bar and confirmed the final results matched the latest query; verified via `npm test` (`Bug 7: load() guards against out-of-order search responses`).

### Bug 08 — UTC vs. local timezone in `isOverdue()`
- **Problem:** Due dates could be falsely marked overdue depending on the user's timezone; overdue checks should compare against the user's local calendar date.
- **Root cause:** `public/app.js` lines 42–46 used `toISOString().slice(0, 10)`, which returns the UTC date instead of local time.
- **Fix:** Built today's `YYYY-MM-DD` string using local `getFullYear()`, `getMonth()`, and `getDate()` methods.
- **Verification:** Checked past, present, and future due dates and confirmed `done` tasks are never marked overdue; verified via `npm test` (`Bug 8: isOverdue() uses local date instead of UTC toISOString()`).

### Bug 09 — Wrong `PATCH` route path
- **Problem:** Moving a task returned `404 Not Found`; `PATCH /api/tasks/:id` should update the task.
- **Root cause:** `src/routes/tasks.js` line 70 defined `router.patch('/task/:id', ...)` instead of `router.patch('/:id', ...)`.
- **Fix:** Changed the route path from `'/task/:id'` to `'/:id'`.
- **Verification:** Moved tasks forward and backward via the UI and API and verified updates persisted; verified via `npm test` (API test returned `200` and updated status to `doing`).

### Bug 10 — Duplicate task ID generation
- **Problem:** New tasks received duplicate IDs colliding with existing tasks; every new task should receive a unique ID.
- **Root cause:** `src/routes/tasks.js` line 55 computed the next ID using `tasks.length + 1`, which collides after deletions or non-sequential IDs.
- **Fix:** Changed ID generation to `tasks.reduce((max, t) => Math.max(max, t.id), 0) + 1`.
- **Verification:** Created new tasks and confirmed all IDs in `/api/tasks` are unique; verified via `npm test` (unique ID `Set` assertion passed).

### Bug 11 — Invalid calendar dates accepted
- **Problem:** Impossible calendar dates like `2026-02-31` passed validation; invalid dates should return `400 Bad Request`.
- **Root cause:** `src/routes/tasks.js` line 32 only checked the `YYYY-MM-DD` regex format without validating the actual calendar date.
- **Fix:** Added a `Date.UTC` round-trip check to ensure the parsed year, month, and day match the input string.
- **Verification:** Submitted `due: "2026-02-31"` to `POST /api/tasks` and confirmed a `400` response; verified via `npm test`.

### Bug 12 — Race condition and non-atomic database writes
- **Problem:** Concurrent requests could overwrite each other or corrupt `data/tasks.json`; writes should be serialized and atomic.
- **Root cause:** `src/db.js` lines 19–27 wrote directly with `fs.writeFile` without queuing `mutate()` calls.
- **Fix:** Added a promise `queue` to serialize `mutate()` operations and wrote updates to a temporary file before atomically replacing the target with `fs.rename()`.
- **Verification:** Sent 5 concurrent `POST /api/tasks` requests via `Promise.all` and verified all 5 tasks saved with no lost updates; verified via `npm test`.

### Bug 13 — `express.json()` registered after API routes
- **Problem:** `req.body` was `undefined` on `POST` and `PATCH` requests; Express must parse JSON bodies before routing.
- **Root cause:** `server.js` lines 10–11 mounted `/api/tasks` before `express.json()`.
- **Fix:** Moved `app.use(express.json({ limit: '20kb' }))` above `app.use('/api/tasks', ...)`.
- **Verification:** Created and updated tasks via the UI and API with parsed JSON payloads; verified via `npm test` (`Bug 13: express.json() is mounted before /api/tasks` and API test).

## 3. Testing Summary

- **Test command:** `npm test` (runs `node --test tests/*.test.js`)
- **Test results:** **Passed** — 11 tests, 11 passed, 0 failed, 0 skipped (`tests/taskflow.test.js`, duration ~906ms)
- **Existing features checked:** Creating tasks, listing tasks, moving tasks across `todo` / `doing` / `done` columns, deleting tasks, search filtering, overdue date highlighting, toast notifications, and responsive mobile layout.

## 4. Remaining Issues

None known.

## 5. Approach and Learning

- **Decisions & challenges:** Focused on minimal, targeted fixes for each root cause rather than rewriting working code. Built the test suite (`tests/taskflow.test.js`) using Node's built-in `node:test` and `node:assert/strict` modules so no extra dependencies were needed. A small challenge was running `npm test` and Git from the inner `02-taskflow` directory instead of the outer `02-taskflow-starter` wrapper folder, and ensuring `data/tasks.json` and `node_modules/` stayed ignored.
- **Lessons learned:** Express middleware ordering (`express.json()` before routes), avoiding `innerHTML` with unescaped user input, using local dates rather than UTC for calendar comparisons, and serializing JSON file writes with temp-file renames to prevent race conditions.
- **AI tool usage & verification:** Used AI assistance to help structure the debugging checklist, review fixes, draft the Node test suite, and format this report. Verified every suggestion locally by inspecting the exact lines in each file, testing behavior in the browser, running `npm test` (11/11 passing), and checking `git status` and the pushed repository files on GitHub.