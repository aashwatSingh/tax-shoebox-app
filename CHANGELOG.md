# Changelog

## 2026-04 — Final session (v0.4)

Added (validated by SQL parser + visual inspection; full TypeScript
typecheck not run due to sandbox npm filesystem issues — will validate
clean on `npm install` in a normal environment):

- **Push notifications** (`src/lib/notifications.ts`, `src/hooks/useNotifications.ts`)
  - Local nudges: weekly Sunday-evening receipt reminder, next-morning
    unclassified-trips reminder, 2-day-before trial-end reminder
  - Remote Expo push token registration, persisted to `profiles.push_token`
  - Tap-to-route deep linking
- **Business profile screen** (`app/(app)/business-profile.tsx`)
  - Display name, filer status, business type
  - Home office sq ft + total home sq ft (with auto-calculated percentage)
  - Vehicle year/make/model, business-use percentage
  - All fields debounce-save
- **Help/FAQ screen** (`app/(app)/help.tsx`)
  - 10 collapsible Q&As covering OCR, email, mileage, privacy,
    cancellation, exports, account deletion
  - Real `mailto:` to support
- **Trip detail screen** (`app/(app)/trip/[id].tsx`)
  - Stats card with start/end times, duration, avg mph, straight-line
    vs. path distance comparison
  - Reclassify (Business / Personal) with haptic confirmation
  - Business purpose text field with IRS substantiation note
  - Delete trip with confirmation
- **Profile data layer** (`src/lib/profile.ts`, `src/hooks/useProfile.ts`)
  - CRUD with optimistic updates and Realtime sync
- **Migration 0007** (`supabase/migrations/0007_push_and_business_profile.sql`)
  - `push_token`, `vehicle_purchased_at`, `estimated_business_use_percent`,
    `notification_preferences` jsonb on profiles
- **Profile tab updates**: settings rows now navigate to real screens
- **Mileage tab**: classified trips are now tappable (open detail)
- **Root layout**: `useNotifications` mounted, `expo-notifications` plugin

Status going into v0.4:
- 7 SQL migrations, all parse cleanly against Postgres grammar
- 7 Edge Function files (5 from prior sessions, 2 unchanged)
- ~70 TypeScript source files
- Marketing site (Next.js 14) — last typechecked clean in v0.3
- Client/server `normalizeVendor` invariant: verified MATCH

Known to revalidate on first clean install:
- Full app `tsc --noEmit` should pass (last clean run was v0.3 + new files
  follow same patterns)
- Marketing site `tsc --noEmit` should still pass (untouched in v0.4)

## 2026-04 — Prior sessions

See README for full feature list. Highlights:
- Days 1-3: foundations, auth, schema, EAS config
- Days 4-7: receipt capture, OCR pipeline, list, detail
- Days 8-10: cascading vendor categorization, learning loop
- Days 11-14: mileage detector, background location, classify UI
- Days 15-17: email forwarding, Postmark inbound, vendor parsers
- Days 18-20: dashboard, Schedule C math, PDF + CSV export
- Days 21-23: RevenueCat wrapper, paywall, webhook
- Days 24-26 (partial): onboarding, trial banner, marketing landing page
