// GET /download/android.json — version and SHA-256 of the APK that /download/android serves,
// so the app page always shows the checksum of the file people actually get, and the small updates
// that the app itself (4.9.5 and later) can use instead of loading the whole APK.
import { latestAndroid, MIN_VERSION_CODE, ROLLOUT_PERCENT } from './_latest.js';

export async function onRequest() {
  const { version, versionCode, file, sha256, size, certificateSha256, notes, updates } = await latestAndroid();
  const small = (updates || []).map(({ from, base, since, file: name, sha256, size }) => ({ from, base, since, url: `/download/android-update?file=${name}`, sha256, size }));
  return new Response(JSON.stringify({ version, versionCode, file, sha256, size, certificateSha256, notes, minVersionCode: MIN_VERSION_CODE, rollout: ROLLOUT_PERCENT, url: '/download/android', updates: small }), {
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=300', 'x-robots-tag': 'noindex' },
  });
}
