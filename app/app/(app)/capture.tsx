import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { alert } from '@/lib/alert';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { Button } from '@/components/Button';
import { HeaderBar } from '@/components/HeaderBar';
import { useReceiptUpload, UploadStage } from '@/hooks/useReceiptUpload';
import { colors, radii, spacing, type } from '@/theme/colors';

type Mode = 'choice' | 'preview' | 'uploading' | 'success';

export default function CaptureScreen() {
  const router = useRouter();
  const { state, upload, reset } = useReceiptUpload();
  const [mode, setMode] = useState<Mode>('choice');
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [source, setSource] = useState<'camera' | 'gallery'>('camera');

  // Move to success mode when upload finishes
  useEffect(() => {
    if (state.stage === 'done') {
      setMode('success');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {},
      );
    }
  }, [state.stage]);

  const handleCamera = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      alert(
        'Camera access needed',
        'Enable camera access in Settings to capture receipts.',
      );
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: false,
      quality: 1,
      exif: false,
    });
    if (result.canceled) return;
    setPreviewUri(result.assets[0].uri);
    setSource('camera');
    setMode('preview');
  };

  const handleGallery = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      alert(
        'Photo library access needed',
        'Enable photo access in Settings to import receipts.',
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: false,
      quality: 1,
      exif: false,
    });
    if (result.canceled) return;
    setPreviewUri(result.assets[0].uri);
    setSource('gallery');
    setMode('preview');
  };

  const handleConfirm = async () => {
    if (!previewUri) return;
    setMode('uploading');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    await upload(previewUri, source);
    // Effect above moves to 'success' on completion
  };

  const handleViewReceipt = () => {
    if (state.receiptId) {
      router.replace(`/receipt/${state.receiptId}`);
    } else {
      router.back();
    }
  };

  const handleDone = () => {
    router.back();
  };

  const handleRetake = () => {
    setPreviewUri(null);
    setMode('choice');
    reset();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }}>
      <HeaderBar
        eyebrow="NEW RECEIPT"
        title={
          mode === 'choice'
            ? 'Capture'
            : mode === 'preview'
            ? 'Looks good?'
            : mode === 'uploading'
            ? 'Filing…'
            : 'Filed'
        }
        rightSlot={
          mode !== 'uploading' ? (
            <Pressable
              onPress={() => router.back()}
              hitSlop={12}
              style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
            >
              <Text style={[type.label, { color: colors.inkSoft }]}>Close</Text>
            </Pressable>
          ) : null
        }
      />

      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: spacing.lg,
          paddingBottom: spacing.xl,
        }}
      >
        {mode === 'choice' && (
          <ChoiceMode onCamera={handleCamera} onGallery={handleGallery} />
        )}
        {mode === 'preview' && previewUri && (
          <PreviewMode
            uri={previewUri}
            onRetake={handleRetake}
            onConfirm={handleConfirm}
          />
        )}
        {mode === 'uploading' && (
          <UploadingMode stage={state.stage} progress={state.progress} />
        )}
        {mode === 'success' && (
          <SuccessMode
            onDone={handleDone}
            onView={handleViewReceipt}
            onAnother={handleRetake}
          />
        )}
      </ScrollView>

      {state.stage === 'failed' && (
        <View
          style={{
            margin: spacing.lg,
            padding: spacing.md,
            backgroundColor: colors.danger + '15',
            borderColor: colors.danger + '40',
            borderWidth: 1,
            borderRadius: radii.md,
          }}
        >
          <Text style={{ color: colors.danger, fontWeight: '600' }}>
            Upload failed
          </Text>
          <Text
            style={[
              type.bodySmall,
              { color: colors.inkSoft, marginTop: 4 },
            ]}
          >
            {state.error}
          </Text>
          <Button
            label="Try again"
            variant="secondary"
            onPress={handleRetake}
            style={{ marginTop: spacing.md }}
          />
        </View>
      )}
    </SafeAreaView>
  );
}

// -------------------------------------------------------------------------
// Sub-views by mode
// -------------------------------------------------------------------------

function ChoiceMode({
  onCamera,
  onGallery,
}: {
  onCamera: () => void;
  onGallery: () => void;
}) {
  return (
    <View style={{ flex: 1, paddingTop: spacing.lg, gap: spacing.md }}>
      <Text style={[type.body, { color: colors.inkSoft }]}>
        Take a photo of your receipt or pick one from your library. We'll read
        the vendor, amount, and date automatically.
      </Text>

      <View style={{ marginTop: spacing.lg, gap: spacing.md }}>
        <Pressable
          onPress={onCamera}
          style={({ pressed }) => ({
            backgroundColor: colors.ink,
            borderRadius: radii.lg,
            padding: spacing.xl,
            alignItems: 'center',
            opacity: pressed ? 0.85 : 1,
          })}
        >
          <Text style={[type.label, { color: colors.stampSoft }]}>
            PRIMARY
          </Text>
          <Text
            style={{
              color: colors.paper,
              fontSize: 22,
              fontWeight: '600',
              fontFamily: 'Georgia',
              marginTop: spacing.xs,
            }}
          >
            Take a photo
          </Text>
          <Text
            style={[
              type.bodySmall,
              { color: colors.paper + 'AA', marginTop: spacing.xs },
            ]}
          >
            Best for crisp, well-lit results
          </Text>
        </Pressable>

        <Pressable
          onPress={onGallery}
          style={({ pressed }) => ({
            backgroundColor: colors.paperElevated,
            borderColor: colors.rule,
            borderWidth: 1,
            borderRadius: radii.lg,
            padding: spacing.xl,
            alignItems: 'center',
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <Text
            style={{
              color: colors.ink,
              fontSize: 18,
              fontWeight: '600',
              fontFamily: 'Georgia',
            }}
          >
            Choose from library
          </Text>
          <Text
            style={[
              type.bodySmall,
              { color: colors.inkFaint, marginTop: spacing.xs },
            ]}
          >
            Or import a screenshot
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

function PreviewMode({
  uri,
  onRetake,
  onConfirm,
}: {
  uri: string;
  onRetake: () => void;
  onConfirm: () => void;
}) {
  return (
    <View style={{ flex: 1, gap: spacing.lg }}>
      <View
        style={{
          backgroundColor: colors.paperElevated,
          borderRadius: radii.lg,
          borderWidth: 1,
          borderColor: colors.rule,
          padding: spacing.sm,
          alignItems: 'center',
        }}
      >
        <Image
          source={{ uri }}
          style={{
            width: '100%',
            aspectRatio: 3 / 4,
            borderRadius: radii.md,
          }}
          contentFit="contain"
        />
      </View>
      <Text
        style={[
          type.body,
          { color: colors.inkSoft, textAlign: 'center' },
        ]}
      >
        Make sure the total and vendor are clearly visible.
      </Text>
      <View style={{ gap: spacing.md, marginTop: 'auto' }}>
        <Button label="Use this photo" onPress={onConfirm} fullWidth />
        <Button
          label="Try another"
          variant="ghost"
          onPress={onRetake}
          fullWidth
        />
      </View>
    </View>
  );
}

const stageMessages: Record<UploadStage, string> = {
  idle: '',
  creating: 'Opening a new file…',
  compressing: 'Compressing image…',
  uploading: 'Uploading receipt…',
  thumbnail: 'Generating preview…',
  queueing: 'Sending to OCR…',
  done: 'Filed.',
  failed: 'Something went wrong.',
};

function UploadingMode({
  stage,
  progress,
}: {
  stage: UploadStage;
  progress: number;
}) {
  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.lg,
        paddingTop: spacing.xxl,
      }}
    >
      <ActivityIndicator size="large" color={colors.ink} />
      <Text style={[type.h2, { color: colors.ink, textAlign: 'center' }]}>
        {stageMessages[stage]}
      </Text>
      {/* Progress bar */}
      <View
        style={{
          height: 4,
          width: '70%',
          backgroundColor: colors.rule,
          borderRadius: 2,
          overflow: 'hidden',
        }}
      >
        <View
          style={{
            height: '100%',
            width: `${Math.round(progress * 100)}%`,
            backgroundColor: colors.ink,
          }}
        />
      </View>
      <Text
        style={[
          type.bodySmall,
          { color: colors.inkFaint, textAlign: 'center' },
        ]}
      >
        Reading the receipt usually takes a few seconds.{'\n'}
        You can leave this screen — we'll keep working in the background.
      </Text>
    </View>
  );
}

function SuccessMode({
  onDone,
  onView,
  onAnother,
}: {
  onDone: () => void;
  onView: () => void;
  onAnother: () => void;
}) {
  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingTop: spacing.xxl,
        gap: spacing.lg,
      }}
    >
      <View
        style={{
          width: 80,
          height: 80,
          borderRadius: 40,
          borderWidth: 2,
          borderColor: colors.success,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ color: colors.success, fontSize: 36 }}>✓</Text>
      </View>
      <Text style={[type.h1, { color: colors.ink, textAlign: 'center' }]}>
        Filed.
      </Text>
      <Text
        style={[
          type.body,
          { color: colors.inkSoft, textAlign: 'center', maxWidth: 320 },
        ]}
      >
        Your receipt is uploaded. We're reading it now — refresh in a few
        seconds to see the parsed details.
      </Text>

      <View
        style={{
          width: '100%',
          gap: spacing.md,
          marginTop: spacing.xl,
        }}
      >
        <Button label="View receipt" onPress={onView} fullWidth />
        <Button
          label="Capture another"
          variant="secondary"
          onPress={onAnother}
          fullWidth
        />
        <Button label="Done" variant="ghost" onPress={onDone} fullWidth />
      </View>
    </View>
  );
}
