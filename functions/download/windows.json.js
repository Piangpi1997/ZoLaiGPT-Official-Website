// GET /download/windows.json — version and SHA-256 of what /download/windows serves.
import { describeDesktop } from './_desktop.js';
export const onRequest = () => describeDesktop('windows');
