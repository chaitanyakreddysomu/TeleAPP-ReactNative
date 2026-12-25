import { useRef, useState, type ReactNode, type Ref } from 'react';
import { Keyboard, StyleSheet, TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { checkEmailOrPhone, checkPassword, logIn, logInWithGoogle, logInWithTelegram, type LoginResult } from '@/lib/auth';
import { toast, useData, useUi } from '@/lib/store';
import { colors, noOutline, useSpace } from '@/theme';

import { Icon } from '../Icon';
import { Btn, T, Tap } from '../kit';
import { WelcomeBackdrop } from './Backdrop';

// Email/phone+password and "Continue with Telegram" are fully built and
// working (see lib/auth.ts's logIn/logInWithTelegram) but hidden from the UI
// for now - only Google sign-in is shown. Flip this to true to bring the rest
// back without touching any of the logic below.
const SHOW_OTHER_LOGINS = false;

const enter = (session: 'guest' | 'account') => {
  useUi.setState({ sessionEnded: false });
  useData.getState().setSession(session);
};

export function Login({ onBack }: { onBack: () => void }) {
  const { dockBottom } = useSpace();
  const ended = useUi((u) => u.sessionEnded);
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [hidden, setHidden] = useState(true);
  const [errors, setErrors] = useState({ name: '', password: '' });
  const [busy, setBusy] = useState(false);
  const passwordBox = useRef<TextInputInstance>(null);

  const run = async (login: () => Promise<LoginResult>) => {
    if (busy) return;
    Keyboard.dismiss();
    setBusy(true);
    try {
      const result = await login();
      if (result.ok) enter('account');
      else if (result.message) toast(result.message);
    } catch {
      toast('Could not connect. Try again.');
    } finally {
      setBusy(false);
    }
  };
  const submit = () => {
    const found = { name: checkEmailOrPhone(name), password: checkPassword(password) };
    setErrors(found);
    if (!found.name && !found.password) void run(() => logIn(name.trim(), password));
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <WelcomeBackdrop onBack={onBack} />

      <View style={[l.bottom, { paddingBottom: dockBottom + 10 }]}>
        <T w={750} s={34} lh={1.12} style={{ letterSpacing: -0.4 }} accessibilityRole="header">Log in to continue</T>
        <T s={16} lh={1.45} c="#c3c8d1" style={{ marginTop: 10, marginBottom: 26 }}>{ended ? 'Your session has ended. Please log in again.' : 'Your coins, series and history are waiting.'}</T>

        <Btn
          label={busy ? 'Please wait' : 'Continue with Google'}
          size={18}
          bg={colors.brand}
          color="#02151f"
          icon={busy ? undefined : <GoogleLogo />}
          onPress={() => void run(logInWithGoogle)}
          style={{ height: 58, borderRadius: 29 }}
        />

        {/* Only while developing. It does not appear in the published app. */}
        {__DEV__ ? (
          <Tap onPress={() => enter('guest')} style={l.skip}>
            <T w={600} s={16} c="#ffffffc4">Skip sign in (test only)</T>
          </Tap>
        ) : null}

        {SHOW_OTHER_LOGINS && (
          <>
            <View style={l.or}>
              <View style={l.line} />
              <T c={colors.mute}>or</T>
              <View style={l.line} />
            </View>

            <Field
              label="Email or phone number"
              value={name}
              error={errors.name}
              onChangeText={(t) => {
                setName(t);
                setErrors((e) => ({ ...e, name: '' }));
              }}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="username"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => passwordBox.current?.focus()}
            />
            <Field
              label="Password"
              inputRef={passwordBox}
              value={password}
              error={errors.password}
              onChangeText={(t) => {
                setPassword(t);
                setErrors((e) => ({ ...e, password: '' }));
              }}
              secureTextEntry={hidden}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="current-password"
              returnKeyType="go"
              onSubmitEditing={submit}
            >
              <Tap onPress={() => setHidden(!hidden)} accessibilityLabel={hidden ? 'Show password' : 'Hide password'} style={l.eye}>
                <Icon name={hidden ? 'eye' : 'eyeOff'} color={colors.mute} />
              </Tap>
            </Field>

            <Btn label={busy ? 'Please wait' : 'Log in'} size={18} bg={colors.brand} color="#02151f" onPress={submit} style={{ height: 56, marginTop: 8 }} />
            <Btn
              label={busy ? 'Please wait' : 'Continue with Telegram'}
              bg={colors.surface2}
              color={colors.ink}
              icon={busy ? undefined : <TelegramLogo />}
              onPress={() => void run(logInWithTelegram)}
              style={[l.other, { marginTop: 10 }]}
            />
          </>
        )}
      </View>
    </View>
  );
}

type FieldProps = TextInputProps & { label: string; error: string; children?: ReactNode; inputRef?: Ref<TextInputInstance> };
function Field({ label, error, children, inputRef, ...input }: FieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ marginBottom: 16 }}>
      <T w={500} c="#c3c8d1" style={{ marginBottom: 7 }}>{label}</T>
      <View style={[l.box, focused && { borderColor: colors.brand }, !!error && { borderColor: colors.red }]}>
        <TextInput
          ref={inputRef}
          {...input}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          accessibilityLabel={label}
          selectionColor={colors.brand}
          style={l.input}
        />
        {children}
      </View>
      {error ? <T s={14} c={colors.red} style={{ marginTop: 5 }} accessibilityLiveRegion="polite">{error}</T> : null}
    </View>
  );
}

const GoogleLogo = () => (
  <Svg width={21} height={21} viewBox="0 0 24 24">
    <Path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.45a5.51 5.51 0 0 1-2.39 3.62v3h3.87c2.26-2.09 3.57-5.16 3.57-8.81z" />
    <Path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.14-4.06 1.14-3.12 0-5.77-2.11-6.71-4.95h-4v3.1A12 12 0 0 0 12 24z" />
    <Path fill="#FBBC05" d="M5.29 14.28a7.2 7.2 0 0 1 0-4.56v-3.1h-4a12 12 0 0 0 0 10.76l4-3.1z" />
    <Path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.43-3.43A11.5 11.5 0 0 0 12 0 12 12 0 0 0 1.29 6.62l4 3.1C6.23 6.88 8.88 4.77 12 4.77z" />
  </Svg>
);
const TelegramLogo = () => (
  <Svg width={23} height={23} viewBox="0 0 24 24">
    <Path fill="#2AABEE" d="M12 0a12 12 0 1 0 0 24 12 12 0 0 0 0-24z" />
    <Path fill="#fff" d="M17.9 7.15 15.8 17.1c-.15.7-.57.87-1.16.54l-3.2-2.36-1.55 1.49c-.17.17-.31.31-.64.31l.23-3.26 5.94-5.37c.26-.23-.06-.36-.4-.13L7.68 12.94l-3.16-.99c-.69-.21-.7-.69.14-1.02l12.36-4.76c.57-.21 1.07.14.88.98z" />
  </Svg>
);

const l = StyleSheet.create({
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 24 },
  box: { height: 56, flexDirection: 'row', alignItems: 'center', borderRadius: 18, borderWidth: 1.5, borderColor: '#ffffff14', backgroundColor: colors.surface },
  input: { flex: 1, height: '100%', paddingHorizontal: 17, paddingVertical: 0, color: '#fff', fontFamily: 'TPSans-500', fontSize: 17, includeFontPadding: false, ...noOutline },
  eye: { width: 50, height: '100%', alignItems: 'center', justifyContent: 'center' },
  or: { flexDirection: 'row', alignItems: 'center', gap: 14, marginVertical: 20 },
  line: { flex: 1, height: 1, backgroundColor: '#ffffff1c' },
  other: { height: 54 },
  skip: { height: 50, marginTop: 10, alignItems: 'center', justifyContent: 'center' },
});
