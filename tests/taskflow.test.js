const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const SEED = path.join(ROOT, 'data', 'seed.json');

const html = fs.readFileSync(path.join(ROOT, 'public', 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(ROOT, 'public', 'style.css'), 'utf8');
const appJs = fs.readFileSync(path.join(ROOT, 'public', 'app.js'), 'utf8');
const dbJs = fs.readFileSync(path.join(ROOT, 'src', 'db.js'), 'utf8');
const serverJs = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8');

async function startTempServer(port) {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'taskflow-test-'));
    const dataFile = path.join(tmpDir, 'tasks.json');
    fs.copyFileSync(SEED, dataFile);

    const proc = spawn(process.execPath, ['server.js'], {
        cwd: ROOT,
        env: { ...process.env, PORT: String(port), DATA_FILE: dataFile },
        stdio: 'ignore',
    });

    const base = `http://127.0.0.1:${port}`;
    for (let i = 0; i < 40; i++) {
        try {
            const res = await fetch(`${base}/api/health`);
            if (res.ok) break;
        } catch {}
        await new Promise((r) => setTimeout(r, 100));
    }

    return {
        base,
        dataFile,
        stop: () => {
            proc.kill();
            fs.rmSync(tmpDir, { recursive: true, force: true });
        },
    };
}

test('Bug 1: form id matches #task-form', () => {
    assert.match(html, /id="task-form"/);
    assert.doesNotMatch(html, /id="taskForm"/);
});

test('Bug 2: .toast-stack does not block clicks', () => {
    const toastBlock = css.match(/\.toast-stack\s*\{[^}]*\}/);
    assert.ok(toastBlock, '.toast-stack rule exists');
    assert.match(toastBlock[0], /pointer-events:\s*none/);
});

test('Bug 3: .board is responsive on desktop and mobile', () => {
    assert.doesNotMatch(css, /repeat\(3,\s*340px\)/);
    assert.match(css, /@media\s*\(max-width:\s*860px\)[\s\S]*grid-template-columns:\s*1fr/);
});

test('Bug 4: render() filters with === instead of =', () => {
    assert.match(appJs, /t\.status\s*===\s*status/);
    assert.doesNotMatch(appJs, /t\.status\s*=\s*status/);
});

test('Bug 5: board click listener is outside render()', () => {
    const renderFn = appJs.match(/function\s+render\s*\(\)\s*\{[\s\S]*?\n\}/);
    assert.ok(renderFn, 'render() function exists');
    assert.doesNotMatch(renderFn[0], /addEventListener/);
    assert.match(appJs, /\$\('#board'\)\.addEventListener\('click'/);
});

test('Bug 6: cardHtml escapes title and assignee to prevent XSS', () => {
    assert.match(appJs, /function\s+escapeHtml/);
    assert.match(appJs, /escapeHtml\(task\.title\)/);
    assert.match(appJs, /escapeHtml\(task\.assignee/);
});

test('Bug 7: load() guards against out-of-order search responses', () => {
    assert.match(appJs, /loadSeq/);
    assert.match(appJs, /if\s*\(\s*seq\s*!==\s*loadSeq\s*\)\s*return/);
});

test('Bug 8: isOverdue() uses local date instead of UTC toISOString()', () => {
    const overdueFn = appJs.match(/function\s+isOverdue\s*\([^)]*\)\s*\{[\s\S]*?\n\}/);
    assert.ok(overdueFn, 'isOverdue() function exists');
    assert.doesNotMatch(overdueFn[0], /toISOString/);
    assert.match(overdueFn[0], /getFullYear\(\)/);
});

test('Bug 12: db.js serializes mutations and writes atomically', () => {
    assert.match(dbJs, /queue/);
    assert.match(dbJs, /rename/);
});

test('Bug 13: express.json() is mounted before /api/tasks', () => {
    const jsonIdx = serverJs.indexOf('express.json');
    const tasksIdx = serverJs.indexOf("'/api/tasks'");
    assert.ok(jsonIdx > -1 && tasksIdx > -1);
    assert.ok(jsonIdx < tasksIdx, 'express.json() must come before /api/tasks');
});

test('Bugs 9, 10, 11, 12, 13 (API): POST, unique IDs, invalid date, PATCH, concurrent writes', async () => {
    const srv = await startTempServer(4199);
    try {
        // Bug 11: reject invalid calendar date
        const badDate = await fetch(`${srv.base}/api/tasks`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: 'Bad date', due: '2026-02-31' }),
        });
        assert.equal(badDate.status, 400);

        // Bug 10 & 13: create task with parsed body and unique ID
        const createdRes = await fetch(`${srv.base}/api/tasks`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: 'Test task', priority: 'high' }),
        });
        assert.equal(createdRes.status, 201);
        const { task: created } = await createdRes.json();

        const listRes = await fetch(`${srv.base}/api/tasks`);
        const { tasks } = await listRes.json();
        const ids = tasks.map((t) => t.id);
        assert.equal(new Set(ids).size, ids.length, 'task IDs must be unique');

        // Bug 9: PATCH /:id works
        const patchRes = await fetch(`${srv.base}/api/tasks/${created.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'doing' }),
        });
        assert.equal(patchRes.status, 200);
        const { task: patched } = await patchRes.json();
        assert.equal(patched.status, 'doing');

        // Bug 12: concurrent POSTs do not lose updates
        const beforeCount = tasks.length;
        await Promise.all(
            Array.from({ length: 5 }, (_, i) =>
                fetch(`${srv.base}/api/tasks`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ title: `Concurrent ${i}` }),
                })
            )
        );
        const afterRes = await fetch(`${srv.base}/api/tasks`);
        const { tasks: afterTasks } = await afterRes.json();
        assert.equal(afterTasks.length, beforeCount + 5);
    } finally {
        srv.stop();
    }
});