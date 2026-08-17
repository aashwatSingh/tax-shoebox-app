import { useEffect, useState } from 'react';
import { ImageStyle, StyleProp, View, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { getSignedUrl } from '@/lib/storage';
import { colors } from '@/theme/colors';

type Props = {
  path: string | null | undefined;
  style?: StyleProp<ImageStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  ttlSeconds?: number;
  contentFit?: 'cover' | 'contain' | 'fill';
};

const urlCache = new Map<string, { url: string; expiresAt: number }>();

/**
 * Render an image stored in a private Supabase Storage bucket. Manages
 * signed-URL fetching with a small in-memory cache keyed on path so we
 * don't refetch URLs on every list scroll.
 */
export function SignedImage({
  path,
  style,
  containerStyle,
  ttlSeconds = 300,
  contentFit = 'cover',
}: Props) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!path) {
      setUrl(null);
      return;
    }

    const cached = urlCache.get(path);
    if (cached && cached.expiresAt > Date.now()) {
      setUrl(cached.url);
      return;
    }

    getSignedUrl(path, ttlSeconds)
      .then((newUrl) => {
        if (cancelled) return;
        urlCache.set(path, {
          url: newUrl,
          expiresAt: Date.now() + (ttlSeconds - 30) * 1000, // refresh a bit early
        });
        setUrl(newUrl);
      })
      .catch(() => {
        if (cancelled) return;
        setUrl(null);
      });

    return () => {
      cancelled = true;
    };
  }, [path, ttlSeconds]);

  return (
    <View
      style={[
        { backgroundColor: colors.rule, overflow: 'hidden' },
        containerStyle,
      ]}
    >
      {url ? (
        <Image
          source={{ uri: url }}
          style={[{ width: '100%', height: '100%' }, style]}
          contentFit={contentFit}
          transition={200}
        />
      ) : null}
    </View>
  );
}
