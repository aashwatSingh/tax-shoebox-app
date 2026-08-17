import { ExpoConfig, ConfigContext } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Tax Shoebox',
  slug: 'tax-shoebox',
  scheme: 'taxshoebox',
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  splash: {
    image: './assets/splash.png',
    resizeMode: 'contain',
    backgroundColor: '#0E1414',
  },
  assetBundlePatterns: ['**/*'],
  ios: {
    supportsTablet: false,
    bundleIdentifier: 'com.taxshoebox.app',
    usesAppleSignIn: true,
    infoPlist: {
      NSCameraUsageDescription:
        'Tax Shoebox uses your camera to capture receipts so you can deduct them at tax time.',
      NSPhotoLibraryUsageDescription:
        'Tax Shoebox needs access to your photos so you can attach existing receipt images.',
      // Location strings + UIBackgroundModes removed with mileage tracking
      // (cut for v1 — see (tabs)/mileage.tsx). They were the app's only
      // reason to request location at all; re-add if mileage returns.
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#0E1414',
    },
    package: 'com.taxshoebox.app',
  },
  plugins: [
    'expo-router',
    'expo-apple-authentication',
    'expo-secure-store',
    [
      'expo-image-picker',
      {
        photosPermission:
          'Tax Shoebox needs access to your photos so you can attach existing receipt images.',
        cameraPermission:
          'Tax Shoebox uses your camera to capture receipts so you can deduct them at tax time.',
      },
    ],
    [
      'expo-splash-screen',
      {
        backgroundColor: '#0E1414',
        image: './assets/splash.png',
        imageWidth: 200,
      },
    ],
  ],
  extra: {
    supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
    supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
    revenuecatApiKeyIos: process.env.EXPO_PUBLIC_REVENUECAT_API_KEY_IOS,
    eas: {
      projectId: process.env.EAS_PROJECT_ID,
    },
  },
  experiments: {
    typedRoutes: true,
  },
});
