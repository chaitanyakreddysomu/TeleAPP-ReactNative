import { NativeModule, requireNativeModule } from 'expo';
import { Linking } from 'react-native';

/*
 * A plain Linking.openURL("upi://...") goes straight to whatever app Android
 * (or the user) set as the default handler for that scheme - on some phones
 * that's Samsung Pay, which can reject this app's payments after the PIN is
 * entered ("transaction not allowed"). Our own native module (modules/
 * upi-chooser) forces the app picker every time instead, via
 * Intent.createChooser. Native code needs a new build of the app - it does
 * not run in Expo Go, where this falls back to a plain open.
 */
declare class UpiChooser extends NativeModule<Record<string, never>> {
  open(uri: string, title: string): void;
}

let chooser: UpiChooser | null = null;
try {
  chooser = requireNativeModule<UpiChooser>('UpiChooser');
} catch {
  // Missing (Expo Go, or a build from before this module existed) - still
  // works, just without forcing the picker.
}

/** Opens a upi:// link via Android's app chooser - see coins.tsx's payWithUpi(). */
export function openUpiChooser(uri: string, title = 'Pay with') {
  if (chooser) return chooser.open(uri, title);
  return Linking.openURL(uri);
}
