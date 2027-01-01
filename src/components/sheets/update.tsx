import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { closeSheet, toast } from '@/lib/store';
import { downloadApk, installApk } from '@/lib/update';
import { colors } from '@/theme';

import { Btn, T } from '../kit';

type Phase = 'idle' | 'downloading' | 'downloaded';

export function UpdateSheet({ version, url }: { version: string; url: string }) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [progress, setProgress] = useState(0);
  const [fileUri, setFileUri] = useState<string | null>(null);

  const update = async () => {
    setPhase('downloading');
    setProgress(0);
    try {
      setFileUri(await downloadApk(url, setProgress));
      setPhase('downloaded');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Download failed - try again');
      setPhase('idle');
    }
  };

  const install = async () => {
    if (!fileUri) return;
    try {
      await installApk(fileUri);
    } catch {
      toast('Could not open the installer');
    }
  };

  const text =
    phase === 'idle' ? 'A new version is ready to download.' : phase === 'downloading' ? `Downloading… ${Math.round(progress * 100)}%` : 'Downloaded - ready to install.';

  return (
    <View style={{ paddingTop: 26, paddingHorizontal: 22 }}>
      <T w={700} s={24} lh={1.2}>{`Update ${version} available`}</T>
      <T s={16} lh={1.45} c={colors.mute} style={{ marginTop: 6, marginBottom: 20 }}>{text}</T>
      {phase === 'downloading' ? (
        <View style={u.track}>
          <View style={[u.fill, { width: `${Math.round(progress * 100)}%` }]} />
        </View>
      ) : null}
      {phase === 'idle' ? <Btn label="Update" onPress={() => void update()} style={u.button} /> : null}
      {phase === 'downloaded' ? <Btn label="Install now" onPress={() => void install()} style={u.button} /> : null}
      <Btn label="Not now" bg="#262a33" color={colors.ink} onPress={closeSheet} style={u.button} />
    </View>
  );
}

const u = StyleSheet.create({
  track: { height: 6, borderRadius: 3, backgroundColor: '#ffffff24', overflow: 'hidden', marginBottom: 20 },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.brand },
  button: { marginTop: 10 },
});
