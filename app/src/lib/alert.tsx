// =========================================================================
// Cross-platform alert() — drop-in replacement for RN's Alert.alert()
// =========================================================================
// Confirmed live in the browser: Alert.alert() is a silent no-op on
// react-native-web (no dialog, no console warning). Every confirm/error
// dialog in the app depends on it, so this restores that behavior on web
// via a real modal, matching Alert.alert's (title, message?, buttons?)
// signature so call sites only need their import swapped.
//
// Native is untouched — alert() delegates straight to the real
// Alert.alert, so iOS behavior is unchanged.
// =========================================================================

import { useState } from 'react';
import {
  Alert as RNAlert,
  AlertButton,
  Modal,
  Platform,
  Text,
  View,
} from 'react-native';
import { Button } from '@/components/Button';
import { colors, radii, spacing, type } from '@/theme/colors';

type Queued = { title: string; message?: string; buttons: AlertButton[] };

let setQueued: ((q: Queued | null) => void) | null = null;

export function alert(
  title: string,
  message?: string,
  buttons?: AlertButton[],
): void {
  if (Platform.OS !== 'web') {
    RNAlert.alert(title, message, buttons);
    return;
  }
  setQueued?.({
    title,
    message,
    buttons: buttons && buttons.length > 0 ? buttons : [{ text: 'OK' }],
  });
}

/** Mount once near the root. Renders nothing on native or when idle. */
export function AlertHost() {
  const [queued, setQ] = useState<Queued | null>(null);
  setQueued = setQ;

  if (Platform.OS !== 'web' || !queued) return null;

  const handle = (button: AlertButton) => {
    setQ(null);
    button.onPress?.();
  };

  return (
    <Modal
      transparent
      animationType="fade"
      visible
      onRequestClose={() => setQ(null)}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: 'rgba(14,20,20,0.5)',
          alignItems: 'center',
          justifyContent: 'center',
          padding: spacing.lg,
        }}
      >
        <View
          style={{
            backgroundColor: colors.paperElevated,
            borderRadius: radii.lg,
            borderWidth: 1,
            borderColor: colors.rule,
            padding: spacing.lg,
            width: '100%',
            maxWidth: 360,
          }}
        >
          <Text style={[type.h2, { color: colors.ink }]}>{queued.title}</Text>
          {queued.message ? (
            <Text
              style={[type.body, { color: colors.inkSoft, marginTop: spacing.sm }]}
            >
              {queued.message}
            </Text>
          ) : null}
          <View style={{ marginTop: spacing.lg, gap: spacing.sm }}>
            {queued.buttons.map((b, i) => (
              <Button
                key={i}
                label={b.text ?? 'OK'}
                variant={
                  b.style === 'destructive'
                    ? 'danger'
                    : b.style === 'cancel'
                    ? 'ghost'
                    : 'secondary'
                }
                fullWidth
                onPress={() => handle(b)}
              />
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}
