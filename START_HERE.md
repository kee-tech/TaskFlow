# Track 02 — TaskFlow – Fix the task board

TaskFlow is a board for organizing tasks into To do, In progress and Done. Its last update broke several functions. There are **13 intentional bugs**. Make the board work reliably on desktop and mobile.

## Run the project

Open a terminal in this folder.

```sh
npm install
npm start
```

Open http://localhost:4102 in your browser. Run `npm run reset` whenever you want to restore the original board.

## What must still work

View and create tasks (both from the form and through the app API), move tasks forward or backward, delete, search by title or assignee, priorities and due dates, show due-date warnings and notifications, and keep tasks after a restart.

## How to work

1. Try the app and find a problem.
2. Find the reason in the code. Fix that reason, not just what you see on the screen.
3. Test the fix and make sure other features still work. Repeat.

## What to submit

- The fixed project in the private GitHub repository assigned by the organizers.
- `REPORT.md`: for each bug, write the problem, cause (file and line), what you changed, and how you tested it.
- `tests/`: one test for each fix that fails before and passes after the fix. `npm test` should run all tests.

## Rules

Keep `data/seed.json` unchanged. `data/tasks.json` is generated and should not be submitted. Do not edit this challenge brief. Do not disable features, hard-code answers or share solutions. AI tools are allowed; be ready to explain every fix yourself.

Accept the organizer’s collaborator invitation and push to your assigned private repository before the deadline. Do not create your own repository. Use the [participant instructions](https://github.com/dhanushveerla/rewind-2026#3-submit-through-github) for the GitHub steps. Finish by pushing the final tag after committing all changes:

```sh
git push
git tag -a final -m "submission"
git push origin final
```
