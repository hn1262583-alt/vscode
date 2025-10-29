const { fetchKlines } = require('./binanceClient');
const ti = require('technicalindicators');

function linearRegressionPredict(values) {
  // simple linear regression (least squares) on index -> price
  const n = values.length;
  if (n === 0) return { slope: 0, intercept: 0, predictNext: null };
  let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
  for (let i = 0; i < n; i++) {
    const x = i;
    const y = values[i];
    sumX += x;
    sumY += y;
    sumXY += x * y;
    sumXX += x * x;
  }
  const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX || 1);
  const intercept = (sumY - slope * sumX) / n;
  const predictNext = intercept + slope * n;
  return { slope, intercept, predictNext };
}

async function analyzeSymbol(symbol = 'BTCUSDT', interval = '1h', limit = 200) {
  const klines = await fetchKlines(symbol, interval, limit);
  const closes = klines.map(k => k.close);

  // indicators
  const sma20 = ti.SMA.calculate({ period: 20, values: closes });
  const sma50 = ti.SMA.calculate({ period: 50, values: closes });
  const rsi14 = ti.RSI.calculate({ period: 14, values: closes });
  const atr14 = ti.ATR.calculate({ high: klines.map(k => k.high), low: klines.map(k => k.low), close: closes, period: 14 });

  const latest = {
    close: closes[closes.length - 1],
    sma20: sma20[sma20.length - 1] || null,
    sma50: sma50[sma50.length - 1] || null,
    rsi14: rsi14[rsi14.length - 1] || null,
    atr14: atr14[atr14.length - 1] || null
  };

  // simple regression prediction on recent N closes
  const recentWindow = Math.min(60, closes.length);
  const recent = closes.slice(closes.length - recentWindow);
  const reg = linearRegressionPredict(recent);

  // direction judgment: slope positive => up, else down. Add thresholds using ATR
  const slopeNormalized = reg.slope; // price change per candle
  const expected = reg.predictNext;
  const changePct = expected && latest.close ? ((expected - latest.close) / latest.close) * 100 : 0;

  // use ATR to set confidence
  const atr = latest.atr14 || 0;
  let confidence = 0.5;
  if (Math.abs(slopeNormalized) > (atr || 0.0001) * 0.01) confidence = 0.7;
  if (Math.abs(changePct) > 1) confidence = 0.8;
  if (Math.abs(changePct) > 3) confidence = 0.9;

  const direction = changePct > 0 ? 'up' : 'down';

  // compute stop-loss (SL) and take-profit (TP) suggestions
  const entry = latest.close;
  // fallback pct if regression predict is not available
  const fallbackPct = Math.max(0.005, Math.min(0.03, Math.abs(changePct) / 100 || 0.01));
  let takeProfit = expected || (direction === 'up' ? entry * (1 + fallbackPct) : entry * (1 - fallbackPct));
  let stopLoss;
  if (atr && atr > 0) {
    const atrMult = 1.5;
    if (direction === 'up') {
      stopLoss = entry - atr * atrMult;
    } else {
      stopLoss = entry + atr * atrMult;
    }
  } else {
    // fallback 1% SL
    stopLoss = direction === 'up' ? entry * (1 - 0.01) : entry * (1 + 0.01);
  }

  // compute risk-reward ratio (abs distances)
  const distToTP = Math.abs(takeProfit - entry);
  const distToSL = Math.abs(entry - stopLoss);
  const rrRatio = distToSL > 0 ? +(distToTP / distToSL).toFixed(3) : null;

  const prediction = {
    direction,
    expectedPrice: takeProfit,
    expectedChangePercent: changePct,
    confidence: Math.min(0.99, Math.max(0.01, confidence)),
    stopLoss: +stopLoss.toFixed(8),
    takeProfit: +takeProfit.toFixed(8),
    riskReward: rrRatio
  };

  return {
    symbol,
    interval,
    latest,
    prediction,
    regression: reg,
    sampleCount: closes.length
  };
}

module.exports = { analyzeSymbol };
