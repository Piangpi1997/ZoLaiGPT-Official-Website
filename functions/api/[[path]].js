// /api/* — the Zolai GPT web app (/app/) talks to the same AI server as the
// Android app through this same-origin pass-through, so the browser never
// needs cross-origin access to the server.
//
// Nothing is decided here: the request is forwarded as is (method, body and
// the visitor's own Firebase ID token in Authorization) and the AI server
// checks the sign-in, the plan and the credits exactly as it does for the app.
// Answers stream back unchanged (Server-Sent Events), so replies appear word
// by word. No secrets live in this file.
const SERVER = 'https://zolai-gpt-ai-server-84612259794.asia-southeast1.run.app';
const FORWARD = ['authorization', 'content-type', 'accept', 'accept-language'];

export async function onRequest({ request }) {
  const url = new URL(request.url);
  const method = request.method;
  if (!['GET', 'POST', 'PUT', 'DELETE'].includes(method)) {
    return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, POST, PUT, DELETE' } });
  }
  // Only this website's own pages may use the pass-through.
  const origin = request.headers.get('origin');
  if (origin && origin !== url.origin) return new Response('Forbidden', { status: 403 });

  const headers = new Headers();
  for (const name of FORWARD) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const upstream = await fetch(SERVER + url.pathname + url.search, {
    method,
    headers,
    body: method === 'POST' || method === 'PUT' ? request.body : undefined,
    redirect: 'manual',
  });

  const out = new Headers();
  for (const name of ['content-type', 'content-disposition']) {
    const value = upstream.headers.get(name);
    if (value) out.set(name, value);
  }
  out.set('cache-control', 'no-store');
  out.set('x-content-type-options', 'nosniff');
  return new Response(upstream.body, { status: upstream.status, headers: out });
}
