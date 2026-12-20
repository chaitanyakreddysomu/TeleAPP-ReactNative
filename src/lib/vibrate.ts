import { Vibration } from 'react-native';

/* Times are in milliseconds. */

/** Unlock worked: one long vibration. */
export const vibrateSuccess = () => Vibration.vibrate(1000);

/** Unlock failed: two short ones. The list is wait, vibrate, wait, vibrate. */
export const vibrateFail = () => Vibration.vibrate([0, 500, 250, 500]);
