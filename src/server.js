'use strict';

require('dotenv').config();
const express = require('express');
const fetch = require('node-fetch');
const NodeCache = require('node-cache');
const morgan = require('morgan');
const logger = require('./logger');

const app = express();
// Add maxKeys to prevent memory issues
const cache = new NodeCache({ stdTTL: 60 * 5, maxKeys: 1000 });

const apiBaseUrl = process.env.API_BASE_URL;
if (!apiBaseUrl) {
  logger.fatal('Missing required env: API_BASE_URL');
  process.exit(1);
}

function getCustomHeaders() {
  return Object.entries(process.env)
    .filter(([key]) => key.startsWith('PROXY_HEADER_'))
    .reduce((headers, [key, value]) => {
      const headerName = key.replace('PROXY_HEADER_', '').replace(/_/g, '-');
      headers[headerName] = value;
      return headers;
    }, {});
}

function createCacheKey(req) {
  const localUrl = new URL(req.originalUrl, 'http://local');
  localUrl.searchParams.delete('refresh');
  localUrl.searchParams.sort();
  return `${req.method}:${localUrl.pathname}${localUrl.search}`;
}

app.use(express.json());
app.use(
  morgan('dev', {
    stream: { write: (message) => logger.info(message.trim()) },
  }),
);

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Cache middleware - only for GET requests
app.use(async (req, res, next) => {
  if (req.method !== 'GET') return next();

  const refreshRequested = req.query.refresh !== undefined;
  const cacheKey = createCacheKey(req);
  const cached = cache.get(cacheKey);

  if (cached && !refreshRequested) {
    logger.debug({ cacheKey }, 'cache hit');
    res.set('X-Cache-Key', cacheKey);
    res.set('X-Cache-Status', 'HIT');
    return res.json(cached);
  }

  logger.info({ cacheKey }, refreshRequested ? 'cache refresh' : 'cache miss');
  res.locals.cacheKey = cacheKey;
  res.set('X-Cache-Key', cacheKey);
  res.set('X-Cache-Status', 'MISS');
  next();
});

// Proxy handler
app.use(async (req, res, next) => {
  try {
    const urlObj = new URL(apiBaseUrl + req.originalUrl);
    urlObj.searchParams.delete('refresh');
    const url = urlObj.toString();

    const {
      host,
      connection,
      'content-length': contentLength,
      ...headers
    } = req.headers;

    const conditionalHeaders = [
      'if-none-match',
      'if-modified-since',
      'if-match',
      'if-unmodified-since',
      'if-range',
    ];
    conditionalHeaders.forEach((h) => delete headers[h]);

    Object.assign(headers, getCustomHeaders());

    const hasBody = ['POST', 'PUT', 'PATCH'].includes(req.method);

    const options = {
      method: req.method,
      headers,
      body: hasBody ? JSON.stringify(req.body) : undefined,
      signal: AbortSignal.timeout(10000),
    };

    const apiRes = await fetch(url, options);

    const contentType = apiRes.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');

    const data = isJson ? await apiRes.json() : await apiRes.text();

    if (req.method === 'GET' && apiRes.ok && isJson && res.locals.cacheKey) {
      cache.set(res.locals.cacheKey, data);
      logger.debug({ cacheKey: res.locals.cacheKey }, 'cache store');
      res.set('X-Cache-Status', 'STORE');
    }

    res.status(apiRes.status);
    return isJson ? res.json(data) : res.send(data);
  } catch (err) {
    if (err.name === 'AbortError') {
      logger.warn('Request timeout');
      return res.status(504).json({ error: 'Gateway timeout' });
    }
    return next(err);
  }
});

app.use((err, req, res, next) => {
  logger.error({ err }, 'unhandled error');
  res.status(500).json({ error: 'Proxy error', details: err.message });
});

const port = process.env.PORT || 3000;
app.listen(port, () => {
  logger.info({ port }, 'proxy cache server running');
});
