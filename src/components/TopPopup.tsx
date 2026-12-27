import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { getArt } from '@/data/images';
import { useGetSeries } from '@/data/series';
import { api } from '@/lib/api';
import { useAppConfig } from '@/lib/catalog';
import { openRefer, openSeries } from '@/lib/nav';
import { colors, useSpace } from '@/theme';

import { Icon } from './Icon';
import { T, Tap } from './kit';

/**
 * Floats at the top of the screen with a close (X) - see AdminDashboard's
 * Popup section. Shown at most once a day per user: the server reports
 * popupSeenToday (see app-config.js), and popup-seen.js is called the
 * moment it's shown so it can show again tomorrow. Supports a plain
 * image-only variant (no title/message), e.g. a "Happy New Year" banner.
 */
export function TopPopup() {
  const { top } = useSpace();
  const popup = useAppConfig((c) => c.popup);
  const milestone = useAppConfig((c) => c.milestone);
  const popupSeenToday = useAppConfig((c) => c.popupSeenToday);
  const getSeries = useGetSeries();
  const [dismissed, setDismissed] = useState(false);

  const show = !!popup?.enabled && !popupSeenToday && !dismissed && (!popup.imageOnly || !!popup.imageUrl);

  useEffect(() => {
    if (!show) return;
    void api('/api/popup-seen', { method: 'POST', body: JSON.stringify({ platform: 'app' }) }).catch(() => {});
  }, [show]);

  if (!show || !popup) return null;

  // Falls back to the old shape (no "action" field, just a seriesId) for a
  // popup saved before this option existed.
  const action = popup.action || (popup.seriesId ? 'series' : 'none');
  const series = action === 'series' && popup.seriesId ? getSeries(popup.seriesId) : null;
  const canTap = action === 'series' ? !!series : action === 'link' ? !!popup.link : action === 'referrals';

  const close = () => setDismissed(true);
  const openFromPopup = () => {
    close();
    if (action === 'series' && popup.seriesId) openSeries(popup.seriesId);
    else if (action === 'link' && popup.link) void Linking.openURL(popup.link);
    else if (action === 'referrals') openRefer();
  };

  return (
    <View style={[s.wrap, { top: top + 6 }]} pointerEvents="box-none">
      <View style={s.card}>
        <Tap onPress={close} accessibilityLabel="Close" style={s.x}>
          <Icon name="close" size={14} />
        </Tap>
        {popup.imageOnly ? (
          <Tap onPress={canTap ? openFromPopup : close} disabled={!canTap}>
            <Image source={{ uri: popup.imageUrl }} style={s.image} contentFit="cover" />
          </Tap>
        ) : (
          <View style={s.row}>
            {series && (
              <Image source={getArt(series.id)} style={s.cover} contentFit="cover" />
            )}
            <View style={{ flex: 1, paddingRight: 18 }}>
              {!!popup.title && <T w={700} s={14}>{popup.title}</T>}
              {!!popup.message && <T w={400} s={13} c="#ffffffbf" style={{ marginTop: 2 }}>{popup.message}</T>}
              {milestone && (
                <T w={600} s={12.5} c={colors.coin} style={{ marginTop: 6 }}>
                  {`\u{1F381} Refer ${milestone.referrals}, earn ${milestone.bonusCoins} bonus coins`}
                </T>
              )}
              <Tap onPress={canTap ? openFromPopup : close} style={s.btn}>
                <T w={700} s={13} c="#fff">{popup.buttonLabel || (series ? `Open ${series.name}` : action === 'referrals' ? 'View referrals' : canTap ? 'Open' : 'OK')}</T>
              </Tap>
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { position: 'absolute', left: 10, right: 10, zIndex: 60 },
  card: { backgroundColor: colors.surface, borderRadius: 14, padding: 12, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  row: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  cover: { width: 52, height: 52, borderRadius: 10 },
  x: { position: 'absolute', top: 8, right: 8, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffff1f', zIndex: 1 },
  btn: { alignSelf: 'flex-start', marginTop: 10, backgroundColor: colors.brand, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 16 },
  image: { width: '100%', aspectRatio: 1.6, borderRadius: 10 },
});
