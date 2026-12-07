// GET /download/linux.json — version and SHA-256 of what /download/linux serves.
import { describeDesktop } from './_desktop.js';
export const onRequest = () => describeDesktop('linux');
