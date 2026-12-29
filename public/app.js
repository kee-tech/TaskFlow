const STATUSES = ['todo', 'doing', 'done'];
const LABELS = { todo: 'To do', doing: 'In progress', done: 'Done' };
const state = { tasks: [], query: '' };
const $ = (sel) => document.querySelector(sel);

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));
}

async function api(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    headers: { 'Content-Type': 'application/json' },
    body: options.body && JSON.stringify(options.body),
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

function toast(text) {
  const node = document.createElement('div');
  node.className = 'toast';
  node.textContent = text;
  $('#toasts').append(node);
  setTimeout(() => node.remove(), 2500);
}

const form = $('#task-form');
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form).entries());
  if (!data.due) data.due = null;
  try {
    const { task } = await api('/api/tasks', { method: 'POST', body: data });
    state.tasks.push(task);
    form.reset();
    $('#form-msg').textContent = '';
    render();
    toast(`Added "${task.title}"`);
  } catch (err) {
    $('#form-msg').textContent = err.message;
  }
});

function isOverdue(task) {
  if (!task.due || task.status === 'done') return false;
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return task.due < today;
}

function cardHtml(task) {
  const index = STATUSES.indexOf(task.status);
  return `
    <li class="card priority-${task.priority}" data-id="${task.id}">
      <p class="title">${escapeHtml(task.title)}</p>
      <p class="meta">
        <span>${escapeHtml(task.assignee || 'Unassigned')}</span>
        ${task.due ? `<span class="${isOverdue(task) ? 'overdue' : ''}">Due ${task.due}</span>` : ''}
      </p>
      <div class="actions">
        <button type="button" data-action="back" aria-label="Move back" ${index === 0 ? 'disabled' : ''}>&larr;</button>
        <button type="button" data-action="forward" aria-label="Move forward" ${index === STATUSES.length - 1 ? 'disabled' : ''}>&rarr;</button>
        <button type="button" data-action="delete" class="danger" aria-label="Delete task">Delete</button>
      </div>
    </li>`;
}

async function move(task, step) {
  const next = STATUSES[STATUSES.indexOf(task.status) + step];
  if (!next) return;
  try {
    const { task: updated } = await api(`/api/tasks/${task.id}`, { method: 'PATCH', body: { status: next } });
    Object.assign(task, updated);
    render();
    toast(`Moved to ${LABELS[next]}`);
  } catch (err) {
    toast(err.message);
  }
}

async function remove(task) {
  try {
    await api(`/api/tasks/${task.id}`, { method: 'DELETE' });
    state.tasks = state.tasks.filter((t) => t !== task);
    render();
  } catch (err) {
    toast(err.message);
  }
}

function render() {
  for (const status of STATUSES) {
    const list = document.querySelector(`[data-list="${status}"]`);
    const items = state.tasks.filter((t) => t.status === status);
    list.innerHTML = items.map(cardHtml).join('') || '<li class="empty">Nothing here</li>';
    document.querySelector(`[data-count="${status}"]`).textContent = items.length;
  }
}

$('#board').addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const id = Number(button.closest('.card').dataset.id);
  const task = state.tasks.find((t) => t.id === id);
  if (!task) return;
  if (button.dataset.action === 'forward') move(task, 1);
  if (button.dataset.action === 'back') move(task, -1);
  if (button.dataset.action === 'delete') remove(task);
});

let loadSeq = 0;
async function load(query = '') {
  const seq = ++loadSeq;
  const params = query ? `?q=${encodeURIComponent(query)}` : '';
  const { tasks } = await api(`/api/tasks${params}`);
  if (seq !== loadSeq) return;
  state.tasks = tasks;
  render();
}

$('#search').addEventListener('input', (event) => {
  state.query = event.target.value.trim();
  load(state.query).catch((err) => toast(err.message));
});

load().catch((err) => toast(err.message));