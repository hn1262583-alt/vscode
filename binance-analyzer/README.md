# Binance Analyzer (minimal)

This is a small demo app that fetches Binance klines, computes simple technical indicators and a naive short-term prediction (up/down, next-price estimate), and fetches news (optional NewsAPI key).

Environment variables
- `PORT` (optional) default 3000
- `NEWSAPI_KEY` (optional) API key for NewsAPI.org for news fetching

Install

```bash
cd binance-analyzer
npm install
```

Run

```bash
npm start
```

Usage
- Open http://localhost:3000 and use the UI to query a symbol like `BTCUSDT`.
- API endpoints:
  - `GET /api/analyze?symbol=BTCUSDT&interval=1h&limit=200` - returns indicators and prediction
  - `GET /api/news?query=bitcoin` - returns news (requires NEWSAPI_KEY)
  - `GET /api/report?symbol=BTCUSDT&interval=1h&limit=200` - on-demand report; also writes a JSON report into `reports/`

Scheduled reports
- A scheduled daily report runs at server local midnight by default and generates reports for `BTCUSDT,ETHUSDT` into `reports/`.
- You can configure cron schedule and symbols via environment vars:
  - `REPORT_CRON` (cron expression, default `0 0 * * *`)
  - `REPORT_SYMBOLS` comma-separated symbols (default `BTCUSDT,ETHUSDT`)

Notes and limitations
- This is a demo/prototype. Predictions are simple heuristics + linear regression and not financial advice.
 - The analysis now provides suggested stop-loss (`stopLoss`) and take-profit (`takeProfit`) prices and a `riskReward` ratio in the prediction object.

Packaging to Android APK (Capacitor)
----------------------------------

You can wrap this web app into a native Android APK using Capacitor. Building the final APK requires Android Studio and Android SDK installed on your machine. The repository includes a `capacitor.config.json` already configured to use the `public/` folder as the web assets.

Quick steps (on your development machine):

1. Install Capacitor CLI and Android platform (if you don't have it):

```bash
cd binance-analyzer
npm install --save-dev @capacitor/cli @capacitor/core
npx cap init
```

2. (optional) If you already have `capacitor.config.json` (provided), skip init. Copy web assets (public) and add Android:

```bash
# ensure web assets are ready (public/ already contains the app)
npm run build:web
# copy assets into native project
npx cap copy
# add android platform (one time)
npx cap add android
# open Android Studio to build signed APK
npx cap open android
```

3. In Android Studio: Build -> Generate Signed Bundle / APK. Follow Android Studio instructions to create a signed APK.

Notes and tips
- The mobile app will call your backend at relative paths (e.g., `/api/analyze`). For a device, you must host the backend on a reachable URL (public server) and update front-end API base URL accordingly. You can set a global variable in `public/app.js` or use environment-based injection during build.
- If you prefer not to use Capacitor, alternatives include Cordova or building a small Android native app that loads the `public/` folder from assets into a WebView.
- I cannot build the APK inside this environment because Android Studio / SDK are required. I can continue preparing scripts and assets here.

If you'd like, I can:
- Add `@capacitor/cli` and `@capacitor/core` to `devDependencies` in `package.json` (you still must run npm install locally).
- Create a small README with exact Gradle commands to build the APK from the command line.
- Or scaffold a minimal Android Studio project that embeds the `public/` assets (I can generate the project files, but building still requires Android SDK).
- Configure and test with small requests first.

