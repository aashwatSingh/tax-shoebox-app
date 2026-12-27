// =========================================================================
// Subscription / paywall wrapper
// =========================================================================
// We wrap RevenueCat behind a small interface so:
//   1. The app can run in dev/preview builds without RevenueCat configured
//      (e.g. Expo Go or a simulator without iOS purchase entitlements)
//   2. We can swap providers later (Adapty, StoreKit direct) without
//      rewriting screens
//
// In dev/sim the manager runs in "open-bar mode": everyone is treated as
// having an active trial. In production with the API key set, RevenueCat
// is the source of truth.
//
// PAYMENTS_ENABLED: everyone gets Pro for free until this flips to true.
// Every screen in the app already gates on hasPro()/status.state rather
// than talking to RevenueCat/Stripe directly, so this one flag is
// sufficient — no other file needs to change to turn payments back on.
// =========================================================================

import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { supabase } from './supabase';

const PAYMENTS_ENABLED = false;

export type EntitlementStatus =
  | { state: 'unknown' }
  | { state: 'free' }
  | { state: 'trialing'; expiresAt: Date }
  | { state: 'active'; productId: string; expiresAt: Date | null }
  | { state: 'expired'; productId: string };

export type ProductOption = {
  productId: string;
  title: string;
  priceString: string;
  periodLabel: string; // "per month" / "per year"
};

const REVENUECAT_API_KEY_IOS = (Constants.expoConfig?.extra
  ?.revenuecatApiKeyIos as string | undefined) ??
  process.env.EXPO_PUBLIC_REVENUECAT_API_KEY_IOS;

const ENTITLEMENT_ID = 'pro';

let initialized = false;
let purchasesAvailable = false;

/**
 * Initialize RevenueCat. Safe to call multiple times. If the API key is
 * missing or the package isn't installed (web/dev build), we silently
 * stay in fallback mode.
 */
export async function initSubscriptions(userId: string): Promise<void> {
  if (!PAYMENTS_ENABLED) return;
  if (initialized) return;
  initialized = true;

  if (Platform.OS === 'web') return;
  if (!REVENUECAT_API_KEY_IOS) {
    if (!__DEV__) {
      // A production build with no RevenueCat key would otherwise fall
      // through to open-bar mode below and silently grant every user an
      // infinite renewing trial. Fail loudly instead.
      throw new Error(
        '[subscriptions] EXPO_PUBLIC_REVENUECAT_API_KEY_IOS is missing in a ' +
          'production build. Refusing to start in open-bar mode.',
      );
    }
    console.info(
      '[subscriptions] No RevenueCat API key set; running in open-bar mode.',
    );
    return;
  }

  try {
    // Lazy require so apps without react-native-purchases installed still
    // build and run. The require() is wrapped so Metro doesn't tree-shake it.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Purchases = require('react-native-purchases').default;
    Purchases.setLogLevel('warn');
    await Purchases.configure({ apiKey: REVENUECAT_API_KEY_IOS, appUserID: userId });
    purchasesAvailable = true;
  } catch (e) {
    console.warn('[subscriptions] react-native-purchases unavailable:', e);
  }
}

/**
 * Look up the user's current entitlement state. Reads from RevenueCat if
 * available, otherwise from our `subscriptions` table (kept in sync via
 * the revenuecat-webhook function).
 */
export async function getEntitlement(): Promise<EntitlementStatus> {
  if (!PAYMENTS_ENABLED) {
    return { state: 'active', productId: 'free-for-now', expiresAt: null };
  }

  if (purchasesAvailable) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const Purchases = require('react-native-purchases').default;
      const info = await Purchases.getCustomerInfo();
      const entitlement = info?.entitlements?.active?.[ENTITLEMENT_ID];

      if (entitlement) {
        const expiry = entitlement.expirationDate
          ? new Date(entitlement.expirationDate)
          : null;
        if (entitlement.periodType === 'TRIAL') {
          return {
            state: 'trialing',
            expiresAt: expiry ?? new Date(Date.now() + 7 * 86400_000),
          };
        }
        return {
          state: 'active',
          productId: entitlement.productIdentifier,
          expiresAt: expiry,
        };
      }
      return { state: 'free' };
    } catch (e) {
      console.warn('[subscriptions] getCustomerInfo failed:', e);
    }
  }

  // Fallback: read our own subscriptions table (server-side truth from webhook)
  const { data } = await supabase
    .from('subscriptions')
    .select('*')
    .single();

  if (!data) {
    // No row yet. Dev/preview builds without a RevenueCat key get a
    // generous open-bar trial; every other build (including a
    // misconfigured production build, which initSubscriptions() above
    // already refuses to start) fails closed to 'free', never an
    // unearned trial.
    if (!REVENUECAT_API_KEY_IOS && __DEV__) {
      return {
        state: 'trialing',
        expiresAt: new Date(Date.now() + 7 * 86400_000),
      };
    }
    return { state: 'free' };
  }

  const expiry = data.current_period_end ? new Date(data.current_period_end) : null;
  // The same day of slack as subscription_status_view (migration 0012): the
  // renewal webhook can arrive a little after the old period ends.
  if (expiry && expiry.getTime() < Date.now() - 86400_000) {
    return { state: 'expired', productId: data.product_id };
  }
  if (data.status === 'trialing' && expiry) {
    return { state: 'trialing', expiresAt: expiry };
  }
  if (data.status === 'active' || data.status === 'in_grace') {
    return { state: 'active', productId: data.product_id, expiresAt: expiry };
  }
  if (data.status === 'expired' || data.status === 'cancelled') {
    return { state: 'expired', productId: data.product_id };
  }
  return { state: 'free' };
}

/**
 * Fetch the products available for purchase. Returns a default offering
 * with one monthly and one yearly product, fronted by RevenueCat's
 * "current" offering. Falls back to local placeholders in dev.
 */
export async function getProducts(): Promise<ProductOption[]> {
  if (purchasesAvailable) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const Purchases = require('react-native-purchases').default;
      const offerings = await Purchases.getOfferings();
      const current = offerings?.current;
      if (current?.availablePackages?.length) {
        return current.availablePackages.map(
          (p: {
            product: {
              identifier: string;
              title: string;
              priceString: string;
              subscriptionPeriod?: string;
            };
            packageType: string;
          }) => ({
            productId: p.product.identifier,
            title: p.product.title,
            priceString: p.product.priceString,
            periodLabel:
              p.packageType === 'ANNUAL' ? 'per year' : 'per month',
          }),
        );
      }
    } catch (e) {
      console.warn('[subscriptions] getOfferings failed:', e);
    }
  }

  // Fallback / dev placeholder
  return [
    {
      productId: 'tax_shoebox_monthly',
      title: 'Monthly',
      priceString: '$12.99',
      periodLabel: 'per month',
    },
    {
      productId: 'tax_shoebox_yearly',
      title: 'Yearly',
      priceString: '$89.00',
      periodLabel: 'per year (save 43%)',
    },
  ];
}

/**
 * Trigger a purchase flow. Resolves on completion or cancellation.
 */
export async function purchase(productId: string): Promise<EntitlementStatus> {
  if (!purchasesAvailable) {
    // Dev mode: pretend success so we can test downstream UI
    console.warn('[subscriptions] purchase() in fallback mode is a no-op.');
    return getEntitlement();
  }
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Purchases = require('react-native-purchases').default;
  const offerings = await Purchases.getOfferings();
  const pkg = offerings?.current?.availablePackages?.find(
    (p: { product: { identifier: string } }) =>
      p.product.identifier === productId,
  );
  if (!pkg) throw new Error(`Product not found: ${productId}`);
  await Purchases.purchasePackage(pkg);
  return getEntitlement();
}

/**
 * Restore previous purchases (Apple requires a "Restore" button on every
 * paywall).
 */
export async function restorePurchases(): Promise<EntitlementStatus> {
  if (purchasesAvailable) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Purchases = require('react-native-purchases').default;
    await Purchases.restorePurchases();
  }
  return getEntitlement();
}

/**
 * "Pro features" are unlocked for trialing or active users.
 */
export function hasPro(status: EntitlementStatus): boolean {
  return status.state === 'trialing' || status.state === 'active';
}
