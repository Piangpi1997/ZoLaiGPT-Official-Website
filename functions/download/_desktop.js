// Zolai GPT for the computer (Windows and Linux). Each desktop release in this repository's
// GitHub Releases also updates the fixed release "desktop-latest" with windows-latest.json and
// linux-latest.json ({version, file, url, sha256, size, notes}); this reads the newest one.
const REPO = 'Piangpi1997/ZoLaiGPT-Official-Website';
const RELEASES = `https://github.com/${REPO}/releases/download/`;
export const PLATFORMS = {
  windows: { type: 'application/vnd.microsoft.portable-executable', ext: /\.exe$/ },
  linux: { type: 'application/octet-stream', ext: /\.AppImage$/ },
};

export async function latestDesktop(platform) {
  try {
    const res = await fetch(`${RELEASES}desktop-latest/${platform}-latest.json`, { redirect: 'follow', cf: { cacheTtl: 300, cacheEverything: true } });
    if (!res.ok) return null;
    const j = await res.json();
    // Only files from this repository's own releases, with a real checksum.
    if (typeof j?.url !== 'string' || !j.url.startsWith(RELEASES) || !/^[0-9a-f]{64}$/.test(j?.sha256 || '')) return null;
    const file = String(j.file || '').replace(/[^\w.-]/g, '');
    if (!PLATFORMS[platform].ext.test(file)) return null;
    return { version: String(j.version || '').replace(/[^\w.-]/g, ''), file, url: j.url, sha256: j.sha256, size: Number(j.size) || undefined, notes: typeof j.notes === 'string' ? j.notes.slice(0, 400) : undefined };
  } catch {
    return null;
  }
}

// GET/HEAD /download/<platform>: streams the installer from this domain (resumable).
export async function serveDesktop(platform, request) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
  const d = await latestDesktop(platform);
  const unavailable = () => Response.redirect(new URL('/#download', request.url).toString(), 302);
  if (!d) return unavailable();
  const range = request.headers.get('range');
  let up = null;
  try { up = await fetch(d.url, { redirect: 'follow', headers: range ? { range } : {} }); } catch {}
  if (!up || (up.status !== 200 && up.status !== 206)) return unavailable();
  const headers = new Headers({
    'content-type': PLATFORMS[platform].type,
    'content-disposition': `attachment; filename="${d.file}"`,
    'cache-control': 'public, max-age=3600',
    'x-content-type-options': 'nosniff',
    'x-robots-tag': 'noindex',
    'x-checksum-sha256': d.sha256,
    'x-app-version': d.version,
  });
  for (const n of ['content-length', 'content-range', 'accept-ranges', 'etag', 'last-modified']) { const v = up.headers.get(n); if (v) headers.set(n, v); }
  return new Response(request.method === 'HEAD' ? null : up.body, { status: up.status, headers });
}

// GET /download/<platform>.json: version and checksum (the desktop app checks it for updates).
export async function describeDesktop(platform) {
  const d = await latestDesktop(platform);
  const body = d ? { version: d.version, file: d.file, sha256: d.sha256, size: d.size, notes: d.notes, url: `/download/${platform}` } : { available: false };
  return new Response(JSON.stringify(body), { status: d ? 200 : 404, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=300', 'x-robots-tag': 'noindex' } });
}
