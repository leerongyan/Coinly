/**
 * Cloudflare Pages Function: stateless HTTPS CORS proxy for AI / OCR providers
 * that do not send Access-Control-Allow-Origin headers for browser PWAs.
 */
export async function onRequestPost(context: { request: Request }): Promise<Response> {
  const { request } = context;
  const targetUrl = request.headers.get('X-Target-URL') || '';

  if (!/^https:\/\/[a-zA-Z0-9.-]+/.test(targetUrl)) {
    return new Response(
      JSON.stringify({ error: { message: 'Invalid or missing X-Target-URL (HTTPS required)' } }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }

  const forwardHeaders = new Headers();
  const auth = request.headers.get('Authorization');
  const contentType = request.headers.get('Content-Type');
  const apiKeyHeader = request.headers.get('apikey');
  if (auth) forwardHeaders.set('Authorization', auth);
  if (contentType) forwardHeaders.set('Content-Type', contentType);
  if (apiKeyHeader) forwardHeaders.set('apikey', apiKeyHeader);

  const body = await request.arrayBuffer();
  const upstream = await fetch(targetUrl, {
    method: 'POST',
    headers: forwardHeaders,
    body,
  });

  const respHeaders = new Headers();
  const upstreamType = upstream.headers.get('Content-Type') || 'application/json';
  respHeaders.set('Content-Type', upstreamType);
  respHeaders.set('Cache-Control', 'no-store');

  return new Response(upstream.body, {
    status: upstream.status,
    headers: respHeaders,
  });
}
