/**
 * Vercel Serverless Function: stateless HTTPS CORS proxy for AI / OCR providers
 * that do not send Access-Control-Allow-Origin headers for browser PWAs.
 */
module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  if (req.method !== 'POST') {
    res.status(405).json({ error: { message: 'Method Not Allowed' } });
    return;
  }

  const targetUrl = req.headers['x-target-url'] || '';
  if (typeof targetUrl !== 'string' || !/^https:\/\/[a-zA-Z0-9.-]+/.test(targetUrl)) {
    res.status(400).json({
      error: { message: 'Invalid or missing X-Target-URL (HTTPS required)' },
    });
    return;
  }

  try {
    const forwardHeaders = {};
    if (req.headers.authorization) forwardHeaders.Authorization = req.headers.authorization;
    if (req.headers['content-type']) forwardHeaders['Content-Type'] = req.headers['content-type'];
    if (req.headers.apikey) forwardHeaders.apikey = req.headers.apikey;

    const payload =
      typeof req.body === 'string' || Buffer.isBuffer(req.body)
        ? req.body
        : JSON.stringify(req.body ?? {});

    const upstream = await fetch(targetUrl, {
      method: 'POST',
      headers: forwardHeaders,
      body: payload,
    });

    const text = await upstream.text();
    res.status(upstream.status);
    res.setHeader(
      'Content-Type',
      upstream.headers.get('content-type') || 'application/json',
    );
    res.setHeader('Cache-Control', 'no-store');
    res.send(text);
  } catch (err) {
    res.status(502).json({
      error: { message: err instanceof Error ? err.message : 'Proxy upstream error' },
    });
  }
};
