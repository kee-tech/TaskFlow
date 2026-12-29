const path = require('path');
const express = require('express');
const db = require('./src/db');

const app = express();
const PORT = Number(process.env.PORT) || 4102;

app.disable('x-powered-by');
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json({ limit: '20kb' }));
app.use('/api/tasks', require('./src/routes/tasks'));

app.get('/api/health', (req, res) => res.json({ ok: true }));

app.use((err, req, res, next) => {
  console.error('[error]', err);
  res.status(err.status || 500).json({ error: err.expose ? err.message : 'Internal error' });
});

db.init().then(() => {
  app.listen(PORT, () => console.log(`TaskFlow listening on http://localhost:${PORT}`));
});