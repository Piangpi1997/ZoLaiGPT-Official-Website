// GET/HEAD /download/windows — the newest Zolai GPT for the computer (windows), see _desktop.js.
import { serveDesktop } from './_desktop.js';
export const onRequest = ({ request }) => serveDesktop('windows', request);
