// Which Android APK /download/android serves. Each app release publishes, in this
// repository's GitHub Releases, the APK plus android-latest.json
// ({version, versionCode, file, url, sha256, size, certificateSha256, notes}). The newest release wins;
// if it cannot be read, the last hand-published build below is used.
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

export async function latestAndroid() {
  try {
    const res = await fetch(PINNED ? `${RELEASES}${PINNED}/android-latest.json` : `https://github.com/${REPO}/releases/latest/download/android-latest.json`, {
      redirect: 'follow',
      cf: { cacheTtl: 300, cacheEverything: true },
    });
    if (!res.ok) return FALLBACK;
    const j = await res.json();
    // Only accept files from this repository's own releases, with a real checksum.
    if (typeof j?.url !== 'string' || !j.url.startsWith(RELEASES) || !/^[0-9a-f]{64}$/.test(j?.sha256 || '')) return FALLBACK;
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
    };
  } catch {
    return FALLBACK;
  }
}
