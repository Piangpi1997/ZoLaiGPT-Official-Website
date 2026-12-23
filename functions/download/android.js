// GET, HEAD and POST /download/android — the newest Zolai GPT for Android APK,
// served from this domain. The file lives in this repository's public GitHub
// Releases (Cloudflare Pages cannot host files over 25 MiB); this function
// streams it through so visitors only see zolaigptofficial.com and a clean
// file name. Each app release is published there automatically (see
// _latest.js), so nothing here changes per version.
//
// Anyone can download it: no sign-in is needed for the APK (the app itself
// asks for a Gmail account when it opens).
import { latestAndroid, stream } from './_latest.js';

export async function onRequest({ request }) {
  const apk = await latestAndroid();
  return stream(request, apk.url, {
    'content-type': 'application/vnd.android.package-archive',
    'content-disposition': `attachment; filename="${apk.file}"`,
    'x-checksum-sha256': apk.sha256,
    'x-app-version': apk.version,
  });
}
