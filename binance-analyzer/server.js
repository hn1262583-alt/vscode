require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { analyzeSymbol } = require('./src/analysis');
const { fetchNews } = require('./src/newsClient');
const fs = require('fs');
const cron = require('node-cron');

// ensure reports dir
const reportsDir = path.join(__dirname, 'reports');
if (!fs.existsSync(reportsDir)) {
  try { fs.mkdirSync(reportsDir); } catch (err) { console.warn('Could not create reports dir', err); }
}

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/analyze', async (req, res) => {
  try {
    const symbol = (req.query.symbol || 'BTCUSDT').toUpperCase();
    const interval = req.query.interval || '1h';
    const limit = parseInt(req.query.limit || '200', 10);
    const result = await analyzeSymbol(symbol, interval, limit);
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || 'server error' });
  }
});

app.get('/api/news', async (req, res) => {
  try {
    const query = req.query.query || 'bitcoin';
    const result = await fetchNews(query);
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || 'server error' });
  }
});

// generate or fetch a report for a symbol (on-demand)
app.get('/api/report', async (req, res) => {
  try {
    const symbol = (req.query.symbol || 'BTCUSDT').toUpperCase();
    const interval = req.query.interval || '1h';
    const limit = parseInt(req.query.limit || '200', 10);
    const result = await analyzeSymbol(symbol, interval, limit);
    const now = new Date();
    const filename = `${symbol}-${now.toISOString().slice(0, 10)}.json`;
    const outPath = path.join(reportsDir, filename);
    fs.writeFile(outPath, JSON.stringify({ generatedAt: now.toISOString(), result }, null, 2), err => {
      if (err) console.warn('Failed to write report', err);
    });
    res.json({ generatedAt: new Date().toISOString(), symbol, result });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || 'server error' });
  }
});

// schedule daily reports at 00:00 server local time for a small set of default symbols
const schedule = process.env.REPORT_CRON || '0 0 * * *'; // daily midnight
const defaultSymbols = (process.env.REPORT_SYMBOLS || 'BTCUSDT,ETHUSDT').split(',').map(s => s.trim()).filter(Boolean);
cron.schedule(schedule, async () => {
  try {
    for (const symbol of defaultSymbols) {
      const report = await analyzeSymbol(symbol, '1h', 200);
      const now = new Date();
      const filename = `${symbol}-${now.toISOString().slice(0, 10)}.json`;
      fs.writeFileSync(path.join(reportsDir, filename), JSON.stringify({ generatedAt: now.toISOString(), report }, null, 2));
    }
    console.log('Daily reports generated', new Date().toISOString());
  } catch (err) {
    console.error('Scheduled report failed', err);
  }
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Binance Analyzer running on http://localhost:${port}`));
