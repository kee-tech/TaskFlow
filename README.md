# TaskFlow (RE:WIND 2026 — Track 02)

A Kanban-style task management web application built with Node.js, Express, and a JSON-file datastore (`data/tasks.json`). This repository contains the fixed version of the Track 02 starter app with all 13 intentional frontend, backend, validation, and persistence bugs resolved.

## Features

- Create, view, search, and delete tasks
- Move tasks across **Todo**, **Doing**, and **Done** columns
- Overdue date highlighting using the user's local calendar date
- Responsive grid layout for desktop and mobile screens
- Safe HTML escaping to prevent XSS in task titles and assignees
- Serialized, atomic JSON-file writes to prevent race conditions and corruption

## Project Structure

```text
02-taskflow/
├── data/
│   ├── .gitignore       # Keeps runtime data/tasks.json untracked
│   └── seed.json        # Initial sample tasks
├── public/
│   ├── index.html       # Main UI markup
│   ├── style.css        # Responsive styles and toast overlay fix
│   └── app.js           # Client logic, escaping, search sequencing, local dates
├── src/
│   ├── db.js            # Queued, atomic JSON persistence layer
│   └── routes/
│       └── tasks.js     # Express REST API routes and validation
├── tests/
│   └── taskflow.test.js # Automated static and API test suite (11 tests)
├── package.json
├── server.js            # Express server entry point
├── REPORT.md            # Full RE:WIND 2026 bug-fix report
└── README.md