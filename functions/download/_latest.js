// Which Android APK /download/android serves. Each app release publishes, in this
// repository's GitHub Releases, the APK plus android-latest.json
// ({version, versionCode, file, url, sha256, size, certificateSha256, notes, updates}). The newest release wins;
// if it cannot be read, the last hand-published build below is used.
// updates: small files (1-12 MB) that build this APK from the one on the phone, made by the release
// workflow of the app: [{from, base} or {since}, file, url, sha256, size].
const REPO = 'Piangpi1997/ZoLaiGPT-Official-Website';
const RELEASES = `https://github.com/${REPO}/releases/download/`;

// The release the website serves while a newer one is held back ('' = the newest release).
// Set a tag here only to hold a release back.
const PINNED = '';

// Force update: app versions below this versionCode must update before they can be used
// (0 = nobody is forced). The AI server reads it from /download/android.json.
export const MIN_VERSION_CODE = 0;

// Staged rollout: the share of people (0-100) the app offers the newest version to.
// Start a release at 20, then 50, then 100 once no new crashes show on the dashboard.
export const ROLLOUT_PERCENT = 100;

export const FALLBACK = {
  version: '4.5.3',
  versionCode: 35,
  file: 'ZoLaiGPT-4.5.3.apk',
  url: `${RELEASES}android-v4.5.3/ZoLaiGPT-4.5.3.apk`,
  sha256: '5ab37ead8d3e96a1e192c98cf28ac32395546b80da81bf8c147229ce2ff42999',
  size: 109317012,
  certificateSha256: '7effb8c75aa96e6ebe76f4565a14f68a285f82fe2d6f56ed4252f4ddab44211b',
};

const SHA = /^[0-9a-f]{64}$/;

/** The small updates of a release: only files of this repository's releases, with a checksum and a size. */
function smallUpdates(list) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, 12).map((u) => ({
    from: Number(u?.from) || undefined,
    base: u?.from && typeof u?.base === 'string' ? u.base : undefined,
    since: u?.from ? undefined : Number(u?.since) || undefined,
    file: String(u?.file || '').replace(/[^\w.-]/g, ''),
    url: String(u?.url || ''),
    sha256: String(u?.sha256 || ''),
    size: Number(u?.size) || 0,
  })).filter((u) => u.file && u.size > 0 && u.url.startsWith(RELEASES) && SHA.test(u.sha256) && (u.from ? SHA.test(u.base || '') : u.since));
}

export async function latestAndroid() {
  try {
    const res = await fetch(PINNED ? `${RELEASES}${PINNED}/android-latest.json` : `https://github.com/${REPO}/releases/latest/download/android-latest.json`, {
      redirect: 'follow',
      cf: { cacheTtl: 300, cacheEverything: true },
    });
    if (!res.ok) return FALLBACK;
    const j = await res.json();
    // Only accept files from this repository's own releases, with a real checksum.
    if (typeof j?.url !== 'string' || !j.url.startsWith(RELEASES) || !SHA.test(j?.sha256 || '')) return FALLBACK;
    const version = String(j.version || '').replace(/[^\w.-]/g, '');
    return {
      version,
      versionCode: Number(j.versionCode) || 0,
      notes: typeof j.notes === 'string' ? j.notes.slice(0, 400) : undefined,
      file: String(j.file || `ZoLaiGPT-${version}.apk`).replace(/[^\w.-]/g, ''),
      url: j.url,
      sha256: j.sha256,
      size: Number(j.size) || undefined,
      certificateSha256: typeof j.certificateSha256 === 'string' ? j.certificateSha256.replace(/[^0-9a-fA-F:]/g, '') : undefined,
      updates: smallUpdates(j.updates),
    };
  } catch {
    return FALLBACK;
  }
}

/** A file of a release, streamed through this domain. A Range header is passed on, so interrupted downloads can go on. */
export async function stream(request, url, headers) {
  if (request.method !== 'GET' && request.method !== 'HEAD' && request.method !== 'POST') {
    return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD, POST' } });
  }
  const range = request.headers.get('range');
  let upstream;
  try {
    upstream = await fetch(url, { redirect: 'follow', headers: range ? { range } : {} });
  } catch {
    upstream = null;
  }
  if (!upstream || (upstream.status !== 200 && upstream.status !== 206)) {
    return new Response('The download is unavailable right now. Please try again in a few minutes.', {
      status: 502,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    });
  }
  const out = new Headers({ 'cache-control': 'public, max-age=3600', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex', ...headers });
  for (const name of ['content-length', 'content-range', 'accept-ranges', 'etag', 'last-modified']) {
    const value = upstream.headers.get(name);
    if (value) out.set(name, value);
  }
  return new Response(request.method === 'HEAD' ? null : upstream.body, { status: upstream.status, headers: out });
}
