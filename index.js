const express = require('express');
const _ = require('lodash');

const app = express();
const port = process.env.PORT || 3000;

// Intentionally permissive CORS-like headers (not using helmet)
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  next();
});

app.get('/', (req, res) => {
  res.send('<h1>Vulnerable Demo</h1><p>Try /xss?name=&lt;script&gt;alert(1)&lt;/script&gt; or /eval?code=1+2</p>');
});

// Reflected XSS
app.get('/xss', (req, res) => {
  const name = req.query.name || 'world';
  res.send(`<h1>Hello ${name}</h1>`);
});

// Unsafe eval
app.get('/eval', (req, res) => {
  const code = (req.query.code || '').toString();
  try {
    // eslint-disable-next-line no-eval
    const result = eval(code);
    res.send(`Result: ${result}`);
  } catch (e) {
    res.status(400).send('Error evaluating code');
  }
});

// Insecure cookie flags
app.get('/cookie', (req, res) => {
  res.cookie('session', 'demo', { httpOnly: false, secure: false, sameSite: 'lax' });
  res.send('Cookie set without HttpOnly/Secure');
});

// Use vulnerable lodash function as a no-op to ensure it’s bundled
app.get('/merge', (req, res) => {
  const a = { x: 1 };
  const b = JSON.parse(req.query.obj || '{}');
  const merged = _.merge({}, a, b);
  res.json(merged);
});

app.listen(port, () => {
  console.log(`Vulnerable demo app listening on port ${port}`);
});

