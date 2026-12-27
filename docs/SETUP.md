# Running your own copy

You need Node 22+, the [Supabase CLI](https://supabase.com/docs/guides/cli), and accounts
with Supabase, [Mindee](https://mindee.com) (OCR) and
[Anthropic](https://console.anthropic.com) (Claude). Postmark (email) and RevenueCat
(subscriptions) are optional.

## 1. Backend

```bash
supabase link --project-ref <ref>
supabase db push
supabase secrets set MINDEE_API_KEY=... ANTHROPIC_API_KEY=...
supabase functions deploy process-receipt categorize-receipt
```

Turn on Realtime (Database → Replication) for `receipts`, `receipt_line_items`,
`income_entries`, `mileage_trips` and `subscriptions`.

Daily limits per user default to 50 scans and 100 categorizations. Change them with the
secrets `OCR_DAILY_LIMIT` and `CATEGORIZE_DAILY_LIMIT`.

## 2. Webhooks (optional)

Neither sender has a Supabase login, so `config.toml` turns off the platform's JWT check
for these two functions and they check a shared secret themselves:

```bash
supabase secrets set POSTMARK_WEBHOOK_AUTH=$(openssl rand -hex 32)
supabase secrets set REVENUECAT_WEBHOOK_AUTH=$(openssl rand -hex 32)
supabase functions deploy inbound-email revenuecat-webhook
```

- **Postmark:** point the MX record of `inbound.<your-domain>` at Postmark. Set the inbound
  webhook to `https://<ref>.functions.supabase.co/inbound-email` with the header
  `Authorization: Bearer <POSTMARK_WEBHOOK_AUTH>`. Then tell the database your domain:
  `alter database postgres set app.inbound_email_domain = 'inbound.<your-domain>';`
- **RevenueCat:** add a webhook to `https://<ref>.functions.supabase.co/revenuecat-webhook`
  with `Authorization: Bearer <REVENUECAT_WEBHOOK_AUTH>`. Sandbox purchases are ignored. On a
  test project, turn them on with `supabase secrets set REVENUECAT_ALLOW_SANDBOX=true`.

## 3. Website

```bash
cd marketing
cp .env.example .env.local   # each value is explained in the file
npm ci && npm run dev
```

`npm run build:pages` builds the static demo into `out/`, to be served from `/tax-shoebox/`.

## 4. iPhone app (macOS)

```bash
cd app
cp .env.example .env.local
npm ci
npx expo prebuild --platform ios --clean && npx expo run:ios
```
