import * as SecureStore from 'expo-secure-store';

const KEY = 'onboarding_completed_v1';

/**
 * Lightweight onboarding-completed flag stored in SecureStore. We use
 * SecureStore (not AsyncStorage) so it survives uninstall-reinstall on
 * the same device — punishing reinstalls with a re-onboarding feels bad.
 * Actually wait — SecureStore is per-app, so it does NOT survive uninstall.
 * That's fine; one re-onboard after uninstall is acceptable.
 */
export async function isOnboardingComplete(): Promise<boolean> {
  try {
    const v = await SecureStore.getItemAsync(KEY);
    return v === '1';
  } catch {
    return false;
  }
}

export async function markOnboardingComplete(): Promise<void> {
  try {
    await SecureStore.setItemAsync(KEY, '1');
  } catch (e) {
    console.warn('Failed to persist onboarding flag:', e);
  }
}

export async function resetOnboarding(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(KEY);
  } catch {
    // ignore
  }
}
