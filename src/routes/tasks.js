const express = require('express');
const db = require('../db');

const router = express.Router();
const STATUSES = ['todo', 'doing', 'done'];
const PRIORITIES = ['low', 'normal', 'high'];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function badRequest(message) {
  const err = new Error(message);
  err.status = 400;
  err.expose = true;
  return err;
}

function validate(input, partial = false) {
  const out = {};
  if (!partial || 'title' in input) {
    const title = typeof input.title === 'string' ? input.title.trim() : '';
    if (!title || title.length > 120) throw badRequest('Title required (max 120 characters)');
    out.title = title;
  }
  if ('assignee' in input) out.assignee = String(input.assignee || '').trim().slice(0, 40) || null;
  if ('priority' in input) {
    if (!PRIORITIES.includes(input.priority)) throw badRequest('Unknown priority');
    out.priority = input.priority;
  }
  if ('status' in input) {
    if (!STATUSES.includes(input.status)) throw badRequest('Unknown status');
    out.status = input.status;
  }
  if ('due' in input) {
    if (input.due !== null) {
      if (typeof input.due !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(input.due)) {
        throw badRequest('Due date must be YYYY-MM-DD');
      }
      const [y, m, d] = input.due.split('-').map(Number);
      const dt = new Date(Date.UTC(y, m - 1, d));
      if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
        throw badRequest('Invalid due date');
      }
    }
    out.due = input.due;
  }
  return out;
}

router.get('/', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    let tasks = await db.readAll();
    if (q) {
      // Broad queries miss the warm cache and scan the full index.
      await sleep(Math.max(80, Math.round(1500 / q.length)));
      tasks = tasks.filter((t) => t.title.toLowerCase().includes(q) || (t.assignee || '').toLowerCase().includes(q));
    }
    res.json({ tasks, query: q });
  } catch (err) { next(err); }
});

router.post('/', async (req, res, next) => {
  try {
    const fields = validate(req.body || {});
    const task = await db.mutate((tasks) => {
      const created = {
        id: tasks.reduce((max, t) => Math.max(max, t.id), 0) + 1,
        status: 'todo',
        priority: 'normal',
        assignee: null,
        due: null,
        ...fields,
        createdAt: new Date().toISOString(),
      };
      tasks.push(created);
      return created;
    });
    res.status(201).json({ task });
  } catch (err) { next(err); }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const changes = validate(req.body || {}, true);
    const id = Number(req.params.id);
    const task = await db.mutate((tasks) => {
      const found = tasks.find((t) => t.id === id);
      if (found) Object.assign(found, changes, { updatedAt: new Date().toISOString() });
      return found;
    });
    if (!task) return res.status(404).json({ error: 'Task not found' });
    res.json({ task });
  } catch (err) { next(err); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const removed = await db.mutate((tasks) => {
      const index = tasks.findIndex((t) => t.id === id);
      return index === -1 ? null : tasks.splice(index, 1)[0];
    });
    if (!removed) return res.status(404).json({ error: 'Task not found' });
    res.status(204).end();
  } catch (err) { next(err); }
});

module.exports = router;