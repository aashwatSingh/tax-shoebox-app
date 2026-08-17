# Tax Shoebox — Landing Page

Next.js 14 landing page for the Tax Shoebox waitlist. Designed to feel like a careful clerk's notebook, not a generic SaaS pitch — paper-and-ink palette, EB Garamond serif, ledger-stamp red accents, no Tailwind.

## Setup

```bash
cd marketing
cp .env.example .env.local
# Fill in NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY
# (use the same Supabase project as the app)

npm install
npm run dev      # http://localhost:3000
```

## Before deploying

1. Apply migration `0006_waitlist.sql` in your Supabase project to create
   the `waitlist_signups` table:
   ```bash
   cd ../supabase
   supabase db push
   ```
2. The marketing site uses the same anon key as the app — no extra
   credentials needed.

## Deploy to Vercel

```bash
cd marketing
npx vercel
```

Vercel will detect Next.js automatically. After the first deploy:

1. Visit Vercel dashboard → Project → Settings → Environment Variables
2. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`
3. (Optional) Add `WAITLIST_IP_SALT` — a random string used to hash IP
   addresses for soft dedup. Keep it secret.
4. Redeploy from the dashboard or push to your default branch.

## Where signups land

Marketing-site form posts go to `public.waitlist_signups`. The anon key
can INSERT but cannot SELECT — only the service-role key (or you in the
Supabase dashboard) can read the list back.

```sql
-- See your waitlist
select email, segment, created_at
from public.waitlist_signups
order by created_at desc;
```

## Customizing

- Copy: `app/page.tsx`
- Colors / typography: `app/globals.css` (CSS variables at the top)
- Receipt illustration: `components/ReceiptIllustration.tsx`
- Wordmark: `components/Wordmark.tsx`
