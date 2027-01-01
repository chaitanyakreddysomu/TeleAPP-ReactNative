import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import Animated, { type CSSAnimationKeyframes } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { getSeries } from '@/data/series';
import { ease, once, riseIn } from '@/lib/motion';
import { canUnlock, closeSheet, openSheet, toast, unlockPrice, useData, useUi, waitingTotal } from '@/lib/store';
import { colors, mix } from '@/theme';

import { Icon, Solid } from '../Icon';
import { Btn, T, Tap } from '../kit';
import { Burst, CloseX, Glow } from './parts';
import { buyNow } from './unlock';

// Google Pay (and others) treat a upi:// intent launched directly by another
// app as suspicious and can decline the payment "for security reasons" -
// opening it from a real browser instead doesn't trip that check, which is
// why the web Mini App (BuyCoins.jsx/upi-payment.html, same static page used
// here) never hit this and the app did. So instead of building a upi:// link
// and handing it to an app-picker intent ourselves, this opens the web app's
// hosted upi-payment.html over https - the system browser loads it and it
// redirects to upi:// itself, the same way tapping the link on the website
// already works.
const UPI_PAYMENT_PAGE = 'https://telewebapptp.netlify.app/upi-payment.html';

// `note` carries the claim's ref id (e.g. "coin3sa5x - 50") so the backend's
// auto-match webhook (coin-auto-match.js) can find it in a forwarded
// GPay/PhonePe/Paytm notification - see BuyCoins.jsx on the web Mini App,
// which does the same thing. `ref` also becomes the UPI spec's `tr`
// (transaction reference id) on the payment page - without it, some apps
// (Samsung Pay in particular) reject the payment with "transaction not
// allowed" after the PIN is entered, even though GPay accepts the same link
// fine without it.
const upiPaymentUrl = (amount: number, note: string, refId: string) =>
  `${UPI_PAYMENT_PAGE}?amount=${amount}&note=${encodeURIComponent(note)}&ref=${encodeURIComponent(refId)}`;

// Creates the real claim (so a ref id exists for the auto-match webhook to
// find), then hands straight off to the UPI app's picker - no QR, no popup.
// Coins.tsx (the amount-picker screen) calls this directly from its "Pay"
// button, only when there's no claim already pending (see its own guard) -
// re-paying the same claim while one is in flight would reuse the same ref
// id, so a second real payment could never get its own auto-match.
export async function payWithUpi(amount: number) {
  try {
    await useData.getState().startCoinClaim(amount);
    const claim = useData.getState().claim;
    if (!claim) throw new Error('Could not start this payment. Try again.');
    useUi.setState({ awaitingUpiReturn: true });
    reopenUpi(claim.coins, claim.refId);
  } catch (err) {
    toast((err as Error)?.message || 'Could not start this payment. Try again.');
  }
}

/** Reopens the payment page for an already-existing claim, without creating
 * a new one - used by payWithUpi above and by the Coins screen's "Open UPI
 * app again" button while a claim is still pending. */
export function reopenUpi(coins: number, refId: string) {
  Linking.openURL(upiPaymentUrl(coins, `${refId} - ${coins}`, refId));
}

/* ---------- waiting for the admin ---------- */
const pulse: CSSAnimationKeyframes = { from: { opacity: 0.7, transform: [{ scale: 1 }] }, to: { opacity: 0, transform: [{ scale: 1.5 }] } };
const turn: CSSAnimationKeyframes = { from: { transform: [{ rotate: '0deg' }] }, to: { transform: [{ rotate: '360deg' }] } };

export function ReviewSheet({ sent }: { sent: boolean }) {
  const coins = useData((d) => d.coins);
  const waiting = useData((d) => waitingTotal(d.waiting));
  const approve = () => openSheet({ type: 'approved', ...useData.getState().approveCoins() });
  return (
    <View style={{ paddingTop: 38, paddingHorizontal: 22 }}>
      <Glow color={colors.coin} />
      <CloseX />
      <View style={c.clock}>
        <Animated.View style={[c.pulse, { animationName: pulse, animationDuration: 2200, animationIterationCount: 'infinite', animationTimingFunction: 'ease-out' }]} />
        <Svg width={54} height={54} viewBox="0 0 24 24" fill="none" stroke={colors.coin} strokeWidth={1.5} strokeLinecap="round">
          <Circle cx={12} cy={12} r={8.8} />
          <Path d="M12 12l3.3 2" />
        </Svg>
        <Animated.View style={{ position: 'absolute', animationName: turn, animationDuration: 4000, animationIterationCount: 'infinite', animationTimingFunction: 'linear' }}>
          <Svg width={54} height={54} viewBox="0 0 24 24" fill="none" stroke={colors.coin} strokeWidth={1.5} strokeLinecap="round">
            <Path d="M12 12V7" />
          </Svg>
        </Animated.View>
      </View>
      <T w={700} s={26} lh={1.15} style={c.mid}>{sent ? 'Request sent to admin' : 'Waiting for review'}</T>
      <T s={16} lh={1.45} c="#ffffffb8" style={[c.mid, { marginTop: 3 }]}>
        {`Admin is checking your payment. ${waiting} coins will be added to your ${coins} coins once it is approved.`}
      </T>
      <View style={{ flexDirection: 'row', marginTop: 24 }}>
        <Step label="Paid" state="done" />
        <Step label="In review" state="now" />
        <Step label="Coins added" state="next" />
      </View>
      <Btn label="OK" size={18} bg={colors.coin} color={colors.coinInk} style={c.cta} onPress={closeSheet} />
      {/* Only while developing. In the real app the admin approves from your server. */}
      {__DEV__ && waiting ? (
        <Tap onPress={approve} style={{ height: 48, alignItems: 'center', justifyContent: 'center' }}>
          <T w={600} s={16} c="#ffffffd0">Test only: approve as admin</T>
        </Tap>
      ) : null}
    </View>
  );
}

function Step({ label, state }: { label: string; state: 'done' | 'now' | 'next' }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 8 }}>
      {state === 'done' ? null : <View style={[c.stepLine, { backgroundColor: state === 'now' ? colors.coin : '#ffffff26' }]} />}
      <View style={[c.dot, state === 'done' && { backgroundColor: colors.coin }, state !== 'next' && { borderColor: colors.coin }]}>
        {state === 'done' ? <Icon name="check" size={15} color={colors.coinInk} width={3} /> : null}
        {state === 'now' ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.coin }} /> : null}
      </View>
      <T w={600} s={14.5} c={state === 'next' ? '#ffffff8c' : '#fff'}>{label}</T>
    </View>
  );
}

/* ---------- approved: the two numbers slide together ---------- */
const slide = (x: number): CSSAnimationKeyframes => ({
  '0%': { opacity: 1, transform: [{ translateX: x }] },
  '35%': { opacity: 1, transform: [{ translateX: x }] },
  '90%': { opacity: 1, transform: [{ translateX: x * 0.06 }] },
  '100%': { opacity: 0, transform: [{ translateX: 0 }] },
});
const fromLeft = slide(-74);
const fromRight = slide(74);
const sumIn: CSSAnimationKeyframes = { from: { opacity: 0, transform: [{ scale: 0.4 }] }, to: { opacity: 1, transform: [{ scale: 1 }] } };

export function ApprovedSheet({ before, added }: { before: number; added: number }) {
  const total = before + added;
  const [want] = useState(() => useUi.getState().want);
  const [next] = useState(() => (want && canUnlock(want) && total >= unlockPrice(want) ? want : null));
  return (
    <View style={{ paddingTop: 38, paddingHorizontal: 22 }}>
      <Glow color={colors.coin} />
      <View style={{ height: 150, marginTop: 14, marginBottom: 6, alignItems: 'center', justifyContent: 'center' }}>
        <Burst accent={colors.coin} delay={1150} />
        <Animated.View style={[c.number, once(fromLeft, 1000, 200, ease.inOut)]}>
          <Solid name="coin" size={34} color={colors.coin} />
          <T w={800} s={46} lh={1}>{before}</T>
        </Animated.View>
        <Animated.View style={[c.number, once(fromRight, 1000, 200, ease.inOut)]}>
          <T w={800} s={46} lh={1} c={colors.coin}>{`+${added}`}</T>
        </Animated.View>
        <Animated.View style={[c.number, { gap: 12 }, once(sumIn, 550, 1120, ease.pop)]}>
          <Solid name="coin" size={60} color={colors.coin} />
          <T w={800} s={84} lh={1} style={{ letterSpacing: -2.5 }}>{total}</T>
        </Animated.View>
      </View>
      <Animated.View style={once(riseIn, 500, 1300)}>
        <T w={700} s={26} lh={1.15} style={c.mid}>Payment approved</T>
        <T s={16} lh={1.45} c="#ffffffb8" style={[c.mid, { marginTop: 3 }]}>{`${added} coins added. You now have ${total} coins.`}</T>
      </Animated.View>
      <Animated.View style={once(riseIn, 500, 1450)}>
        {next ? (
          <Btn label={`Unlock ${next.full ? '' : `Ep ${next.n} of `}${getSeries(next.id).name}`} size={18} bg={colors.coin} color={colors.coinInk} style={c.cta} onPress={() => buyNow(next)} />
        ) : null}
        <Btn
          label="Done"
          size={18}
          bg={next ? mix('#ffffff', '#181b21', 10) : colors.coin}
          color={next ? '#fff' : colors.coinInk}
          style={[c.cta, next && { marginTop: 10 }]}
          onPress={closeSheet}
        />
      </Animated.View>
    </View>
  );
}

const c = StyleSheet.create({
  mid: { textAlign: 'center' },
  clock: { width: 104, height: 104, borderRadius: 52, alignSelf: 'center', marginTop: 22, marginBottom: 24, backgroundColor: '#f3c34e24', alignItems: 'center', justifyContent: 'center' },
  pulse: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: 52, borderWidth: 2, borderColor: colors.coin },
  stepLine: { position: 'absolute', top: 12, left: '-50%', right: '50%', height: 2, marginHorizontal: 19 },
  dot: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: '#ffffff40', alignItems: 'center', justifyContent: 'center' },
  number: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 8 },
  cta: { height: 56, marginTop: 22 },
});
