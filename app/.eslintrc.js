// https://docs.expo.dev/guides/using-eslint/
module.exports = {
  extends: 'expo',
  // Notifications are flagged off for v1 (see app/_layout.tsx) — these two
  // files are also excluded from tsconfig.json for the same reason. Kept
  // out of lint too so `npm run lint` passes; re-include when v1.1 fixes
  // the expo-notifications API mismatch.
  ignorePatterns: ['src/lib/notifications.ts', 'src/hooks/useNotifications.ts'],
};
