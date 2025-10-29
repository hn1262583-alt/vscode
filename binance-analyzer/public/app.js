async function analyze(symbol, interval) {
  const res = await fetch(`/api/analyze?symbol=${encodeURIComponent(symbol)}&interval=${encodeURIComponent(interval)}`);
  return await res.json();
}

async function fetchNews(query) {
  const res = await fetch(`/api/news?query=${encodeURIComponent(query)}`);
  return await res.json();
}

let chartInstance = null;

function renderChart(klines, stopLoss, takeProfit) {
  const labels = klines.map(k => new Date(k.t).toLocaleString());
  const closes = klines.map(k => k.close);
  const entry = closes[closes.length - 1];
  const slSeries = new Array(closes.length).fill(stopLoss);
  const tpSeries = new Array(closes.length).fill(takeProfit);

  const ctx = document.getElementById('chart').getContext('2d');
  // Plugin: draw SL/TP textual labels on the right side of the chart
  const slTpLabelsPlugin = {
    id: 'slTpLabels',
    afterDraw: function (chart) {
      try {
        const { ctx, chartArea, scales } = chart;
        if (!chartArea) {
          return;
        }
        const yScale = scales.y;
        ctx.save();
        ctx.font = '12px Arial';
        // compute percents relative to entry
        if (typeof entry === 'number') {
          if (typeof stopLoss === 'number') {
            const slPct = ((stopLoss - entry) / entry) * 100;
            const slText = `SL: ${stopLoss.toFixed(6)} (${slPct >= 0 ? '+' : ''}${slPct.toFixed(2)}%)`;
            ctx.fillStyle = '#d62728';
            const y = yScale.getPixelForValue(stopLoss);
            ctx.fillText(slText, chartArea.right - 6 - ctx.measureText(slText).width, y - 4);
          }
          if (typeof takeProfit === 'number') {
            const tpPct = ((takeProfit - entry) / entry) * 100;
            const tpText = `TP: ${takeProfit.toFixed(6)} (${tpPct >= 0 ? '+' : ''}${tpPct.toFixed(2)}%)`;
            ctx.fillStyle = '#2ca02c';
            const y2 = yScale.getPixelForValue(takeProfit);
            ctx.fillText(tpText, chartArea.right - 6 - ctx.measureText(tpText).width, y2 - 4);
          }
        } else {
          // fallback: just show prices
          ctx.fillStyle = '#d62728';
          if (typeof stopLoss === 'number') {
            const y = yScale.getPixelForValue(stopLoss);
            ctx.fillText('SL: ' + stopLoss.toFixed(6), chartArea.right - 6 - ctx.measureText('SL: ' + stopLoss.toFixed(6)).width, y - 4);
          }
          ctx.fillStyle = '#2ca02c';
          if (typeof takeProfit === 'number') {
            const y2 = yScale.getPixelForValue(takeProfit);
            ctx.fillText('TP: ' + takeProfit.toFixed(6), chartArea.right - 6 - ctx.measureText('TP: ' + takeProfit.toFixed(6)).width, y2 - 4);
          }
        }
        ctx.restore();
      } catch (e) {
        // plugin failure should not break chart
        // console.warn('slTpLabels plugin error', e);
      }
    }
  };
  // If Chart.js is available, use it. Otherwise, draw a simple fallback chart on canvas.
  if (typeof Chart !== 'undefined') {
    if (chartInstance) {
      chartInstance.data.labels = labels;
      chartInstance.data.datasets[0].data = closes;
      chartInstance.data.datasets[1].data = slSeries;
      chartInstance.data.datasets[2].data = tpSeries;
      chartInstance.update();
      return;
    }

    chartInstance = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          { label: 'Close', data: closes, borderColor: '#1f77b4', tension: 0.1, pointRadius: 0 },
          { label: 'Stop Loss', data: slSeries, borderColor: '#d62728', borderDash: [6, 4], tension: 0, pointRadius: 0 },
          { label: 'Take Profit', data: tpSeries, borderColor: '#2ca02c', borderDash: [6, 4], tension: 0, pointRadius: 0 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        scales: { x: { display: true }, y: { display: true } }
      },
      plugins: [slTpLabelsPlugin]
    });
    return;
  }

  // Fallback: simple canvas drawing for the line and horizontal SL/TP lines
  const canvas = document.getElementById('chart');
  drawSimpleChart(canvas, closes, stopLoss, takeProfit, labels);
}

function drawSimpleChart(canvas, closes, stopLoss, takeProfit, labels) {
  const ctx = canvas.getContext('2d');
  // clear
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  // size handling for high-DPI
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;
  ctx.scale(dpr, dpr);

  const w = rect.width;
  const h = rect.height;
  const padding = 40;
  const plotW = w - padding * 2;
  const plotH = h - padding * 2;

  // value range
  const min = Math.min(...closes, stopLoss, takeProfit);
  const max = Math.max(...closes, stopLoss, takeProfit);
  const range = max - min || 1;

  function xFor(i) { return padding + (i / (closes.length - 1 || 1)) * plotW; }
  function yFor(v) { return padding + (1 - (v - min) / range) * plotH; }

  // axes
  ctx.strokeStyle = '#ccc';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padding, padding);
  ctx.lineTo(padding, padding + plotH);
  ctx.lineTo(padding + plotW, padding + plotH);
  ctx.stroke();

  // draw close line
  ctx.beginPath();
  ctx.strokeStyle = '#1f77b4';
  ctx.lineWidth = 2;
  closes.forEach((v, i) => {
    const x = xFor(i);
    const y = yFor(v);
    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  });
  ctx.stroke();

  // SL line
  if (typeof stopLoss === 'number') {
    ctx.beginPath();
    ctx.strokeStyle = '#d62728';
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 1.5;
    const y = yFor(stopLoss);
    ctx.moveTo(padding, y);
    ctx.lineTo(padding + plotW, y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // TP line
  if (typeof takeProfit === 'number') {
    ctx.beginPath();
    ctx.strokeStyle = '#2ca02c';
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 1.5;
    const y = yFor(takeProfit);
    ctx.moveTo(padding, y);
    ctx.lineTo(padding + plotW, y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // small labels: left min/max
  ctx.fillStyle = '#333';
  ctx.font = '12px Arial';
  ctx.fillText(max.toFixed(2), 4, padding + 10);
  ctx.fillText(min.toFixed(2), 4, padding + plotH);

  // SL/TP percent labels near the right
  const entry = closes[closes.length - 1];
  ctx.fillStyle = '#d62728';
  if (typeof stopLoss === 'number' && typeof entry === 'number') {
    const slPct = ((stopLoss - entry) / entry) * 100;
    const slText = `SL: ${stopLoss.toFixed(6)} (${slPct >= 0 ? '+' : ''}${slPct.toFixed(2)}%)`;
    const y = yFor(stopLoss);
    ctx.fillText(slText, w - padding - ctx.measureText(slText).width, y - 4);
  }
  ctx.fillStyle = '#2ca02c';
  if (typeof takeProfit === 'number' && typeof entry === 'number') {
    const tpPct = ((takeProfit - entry) / entry) * 100;
    const tpText = `TP: ${takeProfit.toFixed(6)} (${tpPct >= 0 ? '+' : ''}${tpPct.toFixed(2)}%)`;
    const y2 = yFor(takeProfit);
    ctx.fillText(tpText, w - padding - ctx.measureText(tpText).width, y2 - 4);
  }
}

document.getElementById('form').addEventListener('submit', async e => {
  e.preventDefault();
  const symbol = document.getElementById('symbol').value || 'BTCUSDT';
  const interval = document.getElementById('interval').value || '1h';
  const r = document.getElementById('result');
  r.textContent = 'Loading...';
  console.log('Analyze requested for', symbol, interval);
  try {
    const data = await analyze(symbol, interval);
    console.log('Analyze response received:', data && { symbol: data.symbol, sampleCount: data.sampleCount, hasKlines: Array.isArray(data.klines) && data.klines.length });
    r.innerHTML = `<pre>${JSON.stringify(data, null, 2)}</pre>`;
    // render chart
    if (data.klines && data.prediction) {
      console.log('Calling renderChart; Chart defined?', typeof Chart !== 'undefined');
      const canvas = document.getElementById('chart');
      if (canvas) {
        console.log('Canvas rect:', canvas.getBoundingClientRect(), 'devicePixelRatio:', window.devicePixelRatio);
      } else {
        console.warn('Canvas #chart not found');
      }
      renderChart(data.klines, data.prediction.stopLoss, data.prediction.takeProfit);
    }
    const news = await fetchNews(symbol.replace('USDT', ''));
    document.getElementById('news').innerHTML = news.articles && news.articles.length ?
      news.articles.map(a => `<div class="article"><a href="${a.url}" target="_blank">${a.title}</a><div class="source">${a.source.name} • ${new Date(a.publishedAt).toLocaleString()}</div></div>`).join('') :
      `<div class="note">${news.note || 'No news'}</div>`;
  } catch (err) {
    r.textContent = 'Error: ' + (err.message || err);
  }
});
