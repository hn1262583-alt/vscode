const axios = require('axios');

const BASE = 'https://api.binance.com/api/v3';

async function fetchKlines(symbol = 'BTCUSDT', interval = '1h', limit = 500) {
  const url = `${BASE}/klines`;
  const params = { symbol, interval, limit };
  const resp = await axios.get(url, { params, timeout: 10000 });
  // Binance returns array of arrays: [ openTime, open, high, low, close, ... ]
  return resp.data.map(k => ({
    openTime: k[0],
    open: parseFloat(k[1]),
    high: parseFloat(k[2]),
    low: parseFloat(k[3]),
    close: parseFloat(k[4]),
    volume: parseFloat(k[5]),
    closeTime: k[6]
  }));
}

module.exports = { fetchKlines };
