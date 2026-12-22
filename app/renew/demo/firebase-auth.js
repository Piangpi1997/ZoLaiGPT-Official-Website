// Stand-in for the preview page only: a sample person, no real sign-in.
const user = { uid: 'demo', displayName: 'Demo', email: 'demo@example.com', emailVerified: true, photoURL: '', getIdToken: async () => 'demo' };
export const getAuth = () => ({ currentUser: user });
export const onAuthStateChanged = (a, cb) => { setTimeout(() => cb(user), 60); return () => {}; };
export const signInWithEmailAndPassword = async () => ({ user }), signInWithPopup = signInWithEmailAndPassword;
export class GoogleAuthProvider {}
export const signOut = async () => location.reload(), sendEmailVerification = async () => {}, reload = async () => {};
