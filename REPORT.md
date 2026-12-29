# TaskFlow Bug Fix Report

## Bug 1: Form ID mismatch
- **Problem:** Submitting the "New task" form crashed on load and could not create tasks.
- **Cause:** `public/index.html` line 21 used `id="taskForm"`, while `public/app.js` queried `#task-form`.
- **Change:** Changed `id="taskForm"` to `id="task-form"`.
- **How tested:** Reloaded the app, submitted the form, and confirmed a task was added.

## Bug 2: Toast overlay blocking clicks
- **Problem:** Users could not click buttons on the board.
- **Cause:** `public/style.css` line 44 gave `.toast-stack` a fixed full-screen overlay without disabling pointer events.
- **Change:** Added `pointer-events: none;` to `.toast-stack`.
- **How tested:** Triggered a toast notification and clicked buttons underneath it.

## Bug 3: Board horizontal overflow on desktop and mobile
- **Problem:** The 3 columns overflowed horizontally on smaller screens.
- **Cause:** `public/style.css` line 32 used fixed `repeat(3, 340px)`, and the mobile media query (lines 47–50) did not stack columns.
- **Change:** Changed `.board` to `repeat(3, minmax(0, 1fr))` with `width: 100%;` and added `grid-template-columns: 1fr;` inside `@media (max-width: 860px)`.
- **How tested:** Resized the browser to mobile width and confirmed the columns stack cleanly.

## Bug 4: Assignment instead of comparison in `render()`
- **Problem:** Tasks appeared in every column and their status was overwritten.
- **Cause:** `public/app.js` line 88 used `t.status = status` instead of `t.status === status`.
- **Change:** Changed `=` to `===`.
- **How tested:** Reloaded the board and confirmed each task stays in its own column.

## Bug 5: Duplicate click event listeners
- **Problem:** Move and Delete fired multiple times after re-renders.
- **Cause:** `public/app.js` lines 93–101 attached the `#board` click listener inside `render()`.
- **Change:** Moved the event listener outside `render()`.
- **How tested:** Moved and deleted tasks and confirmed each click ran once.

## Bug 6: Cross-site scripting (XSS) in task cards
- **Problem:** HTML/JS in task titles or assignees rendered as markup.
- **Cause:** `public/app.js` lines 50–54 interpolated raw `task.title` and `task.assignee` into `innerHTML`.
- **Change:** Added `escapeHtml()` and wrapped `task.title` and `task.assignee`.
- **How tested:** Added `<b>Test</b>` and `<img src=x onerror=alert(1)>` and confirmed they rendered as plain text.

## Bug 7: Search race condition
- **Problem:** Slower search responses could overwrite newer ones.
- **Cause:** `public/app.js` lines 104–114 applied every `load()` response without checking order.
- **Change:** Added a `loadSeq` counter to ignore stale responses.
- **How tested:** Typed quickly into the search bar and confirmed the final results matched the latest query.

## Bug 8: UTC vs. local timezone in `isOverdue()`
- **Problem:** Due dates could be falsely marked overdue depending on timezone.
- **Cause:** `public/app.js` lines 42–46 used `toISOString().slice(0, 10)` (UTC date).
- **Change:** Built today's date string using local `getFullYear()`, `getMonth()`, and `getDate()`.
- **How tested:** Checked past, present, and future due dates and confirmed `done` tasks are never overdue.

## Bug 9: Wrong `PATCH` route path
- **Problem:** Moving a task returned `404 Not Found`.
- **Cause:** `src/routes/tasks.js` line 70 used `'/task/:id'` instead of `'/:id'`.
- **Change:** Changed `router.patch('/task/:id', ...)` to `router.patch('/:id', ...)`.
- **How tested:** Moved tasks forward and backward and verified updates persisted.

## Bug 10: Duplicate task ID generation
- **Problem:** New tasks got duplicate IDs colliding with existing tasks.
- **Cause:** `src/routes/tasks.js` line 55 used `tasks.length + 1`.
- **Change:** Changed to `tasks.reduce((max, t) => Math.max(max, t.id), 0) + 1`.
- **How tested:** Created a new task and confirmed its ID is unique.

## Bug 11: Invalid calendar dates accepted
- **Problem:** Impossible dates like `2026-02-31` passed validation.
- **Cause:** `src/routes/tasks.js` line 32 only checked the `YYYY-MM-DD` regex.
- **Change:** Added a `Date.UTC` round-trip check to reject invalid calendar dates.
- **How tested:** Submitted `due: "2026-02-31"` and confirmed a `400` error.

## Bug 12: Race condition and non-atomic database writes
- **Problem:** Concurrent requests could overwrite each other or corrupt `data/tasks.json`.
- **Cause:** `src/db.js` lines 19–27 wrote directly with `fs.writeFile` without queuing `mutate()` calls.
- **Change:** Added a promise `queue` to serialize `mutate()` and wrote via temp file + `fs.rename()`.
- **How tested:** Sent concurrent `POST` requests and verified all tasks saved cleanly.

## Bug 13: `express.json()` registered after API routes
- **Problem:** `req.body` was `undefined` on `POST` and `PATCH` requests.
- **Cause:** `server.js` lines 10–11 mounted `/api/tasks` before `express.json()`.
- **Change:** Moved `app.use(express.json({ limit: '20kb' }))` above `app.use('/api/tasks', ...)`.
- **How tested:** Created and updated tasks via the UI and API.