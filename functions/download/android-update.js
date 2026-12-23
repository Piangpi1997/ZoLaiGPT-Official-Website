// GET /download/android-update?file=… — a small update for the Android app (see /download/android.json):
// the app builds its newest version from the file it has and this one, 1-12 MB instead of the whole APK.
import { latestAndroid, stream } from './_latest.js';

export async function onRequest({ request }) {
  const name = new URL(request.url).searchParams.get('file');
  const update = (await latestAndroid()).updates?.find((u) => u.file === name);
  // An older one: the app then loads the whole APK.
  if (!update) return new Response('This update is no longer offered.', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
  return stream(request, update.url, {
    'content-type': 'application/octet-stream',
    'content-disposition': `attachment; filename="${update.file}"`,
    'x-checksum-sha256': update.sha256,
  });
}
