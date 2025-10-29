const axios = require('axios');

async function fetchNews(query = 'bitcoin') {
  const apiKey = process.env.NEWSAPI_KEY;
  if (!apiKey) {
    return { articles: [], note: 'No NEWSAPI_KEY configured; set NEWSAPI_KEY to fetch news from NewsAPI.org' };
  }
  const url = 'https://newsapi.org/v2/everything';
  const params = { q: query, sortBy: 'publishedAt', language: 'en', apiKey, pageSize: 10 };
  const resp = await axios.get(url, { params, timeout: 10000 });
  return { articles: resp.data.articles || [] };
}

module.exports = { fetchNews };
