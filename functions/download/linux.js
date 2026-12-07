// GET/HEAD /download/linux — the newest Zolai GPT for the computer (linux), see _desktop.js.
import { serveDesktop } from './_desktop.js';
export const onRequest = ({ request }) => serveDesktop('linux', request);
