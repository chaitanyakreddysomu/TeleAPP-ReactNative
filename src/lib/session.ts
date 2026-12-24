import { clearInitData, isLoggedIn, onSessionRejected } from './api';
import { closeMini, usePlayback } from './player';
import { useData, useUi } from './store';

/**
 * The saved login is missing, or the server no longer accepts it: stop playing
 * and show the login screen. Coins, history and favourites stay on the phone.
 */
function endSession() {
  // Many requests can be refused at the same moment. Only the first one counts.
  if (!useData.getState().session) return;
  if (usePlayback.getState().now) closeMini();
  useUi.setState({ sheet: null, playerOpen: false, want: null, welcome: 'login', sessionEnded: true });
  useData.getState().setSession(null);
  clearInitData().catch(() => {});
}

// The test session from "Skip sign in" has no real login, so the server refusing it means nothing.
onSessionRejected(() => {
  if (useData.getState().session === 'account') endSession();
});

/** True when a real login is saved on the phone. When it should be there and is not, this opens the login screen. */
export async function checkSession() {
  if (await isLoggedIn()) return true;
  const { session } = useData.getState();
  if (session === 'account' || (session === 'guest' && !__DEV__)) endSession();
  return false;
}
