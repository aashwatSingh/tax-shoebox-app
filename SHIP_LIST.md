# Ship List

This is what stands between you and your first paying customer. The code is mostly done — the rest is your work, in roughly the order it should happen. Estimates assume you can give it a few hours a day.

---

## Week 1: Get it running on your phone

### Day 1 — Account setup (3-4 hours)
Open these tabs and walk through them in this order. Each is independent — if one is blocked (e.g. waiting on Apple to verify your account), move to the next.

1. **Apple Developer Program** — apple.com/developer/enroll. $99/year, takes 1-2 days for Apple to approve. Start this FIRST so it's processing while you do the rest.
2. **Supabase project** — supabase.com/dashboard. Free tier. Save the URL and anon key somewhere.
3. **Mindee account** — mindee.com. Free tier covers 250 receipts/month. Save the API key.
4. **Anthropic API key** — console.anthropic.com. You'll be billed per token; budget ~$5/month for normal beta usage.
5. **Domain you control** — for `inbound.taxshoebox.com` (email forwarding) and the marketing site. If you don't have one yet, Cloudflare or Porkbun, ~$15/year.
6. **Postmark** — postmarkapp.com. Free tier covers 100 emails/month for testing. You only need this once you're ready to test email forwarding end-to-end.
7. **RevenueCat** — revenuecat.com. Free up to $2.5K/month MTR. Skip until you're ready to charge.

### Day 2-3 — Build and run the app locally
Follow the README runbook. The first `npx expo run:ios` takes 5-10 minutes; after that it's quick.

The end-to-end smoke test in the README is the gating thing — once you can sign up, capture a receipt, see it parse, and edit the category, the core product loop works.

### Day 4-7 — Live with the app yourself
Use it. Capture every receipt. Log your income. Drive somewhere with mileage tracking on. Forward yourself an Amazon order email. You'll find 20 things — write them all down. Some will be real bugs, most will be "this should work differently."

This week is the highest-value thing you can do. Real usage surfaces issues no amount of code review catches.

---

## Week 2: TestFlight and beta

### Day 8 — TestFlight build
```bash
cd app
eas login && eas init && eas credentials
eas build --platform ios --profile preview
eas submit --platform ios --latest
```

EAS Build takes 15 minutes. Submit to App Store Connect, add yourself as an internal tester, install via TestFlight on your phone. Now you're using a real production build, not a dev build.

### Day 9-10 — Beta tester recruitment
Where to find them:
- Reddit: r/freelance (1.4M), r/doordash (350K), r/beermoney, r/sidehustle
- Indie Hackers
- Hacker News "Show HN" (only after you have 50+ users — HN penalizes empty products)
- Your own network — anyone you know with 1099 income
- Twitter/X with the hashtag #1099tax #selfemployed during tax season

The pitch that works (steal it):
> "I built an app that auto-files your receipts year-round so you have a clean Schedule C in January. Free during beta. Looking for 5-10 freelancers/gig workers to try it for 30 days and tell me what's broken. iOS only."

Don't oversell. Beta users tolerate bugs if you set expectations right.

### Day 11-14 — Watch them use it
The single most valuable thing you can do is sit next to a real beta user (or screen-share) and watch them use it without coaching. Where do they hesitate? What do they tap that doesn't do what they expected? What feature do they ask for that you didn't build?

Take notes. Don't fix anything yet — observation first, action second. Patterns emerge after the third user.

---

## Week 3: Fix what beta surfaced

What you'll likely find (educated guesses based on similar apps):
- The OCR is wrong on ~10% of receipts. Users expect it to be right 100%. The fix: better empty/error states that make corrections feel one-tap, not embarrassing.
- The mileage thresholds are wrong somewhere. Probably triggering on bus rides or missing slow city driving. Tune `DEFAULT_DETECTION_CONFIG` in `mileageDetector.ts`.
- The category picker is too long for first-time users. Consider showing the most-used 5 categories prominently, with "all categories" expandable.
- Onboarding is too long. Cut the 4-step flow to 2 steps if users skip it.
- Someone's accountant will send back the PDF and ask for a different format. Build that format.

Fix the top 5 issues. Push a new TestFlight build. Watch users try the new build.

---

## Week 4: App Store submission

### Pre-submission checklist (the rejection-prevention list)

These are the most common Apple rejection causes. Get all of them right before you submit:

- **Privacy policy URL** — must exist at a real URL when you submit. Easiest: deploy the marketing site to Vercel, add `/privacy` and `/terms` pages with real (not lorem ipsum) text. Required for any app, doubly required for one that handles financial data.
- **App Store metadata** — name, subtitle (30 chars), promotional text (170 chars), description (4000 chars). Don't use words like "best" or "#1". Don't claim things the app doesn't do.
- **Screenshots** — 6.7" required (iPhone 15 Pro Max). 5-7 screenshots. Show real-feeling data, not lorem ipsum receipts.
- **Subscription disclosure** — the paywall MUST clearly say: price per period, length of free trial, "auto-renews unless cancelled" language. Already in `paywall.tsx` but verify it's visible without scrolling.
- **Apple Sign In** — present and working. Apple requires it if you have any other social login (and Tax Shoebox does, via Apple itself, so it's fine).
- **Demo account credentials** — give Apple's reviewer a real account with seeded data. Note in the review notes which features depend on what (e.g. "Email forwarding requires a configured Postmark inbound address — please test the camera capture path").
- **Sign-in flow** — the reviewer will sign in. Make sure your demo account has 2-3 sample receipts, 1 income entry, no paywall blockers.

### Common rejections and how to handle them

- **"Guideline 5.1.1 — Data Collection and Storage."** They want clarity on data collection. Make sure the privacy policy lists every category of data and every third party (Mindee, Anthropic, RevenueCat).
- **"Guideline 3.1.2 — Subscription terms not displayed."** Add the auto-renew text to the paywall *above* the purchase button, not in a separate "Terms" link.
- **"Guideline 4.0 — Design."** Usually means a screen has a tappable element with no visible affordance. Audit your UI for this.
- **"Guideline 2.1 — Performance."** Means it crashed on review. Run it on a real device and exercise every screen before submitting.

First submission rejected: 70%+ of apps. Two rejections is normal. Three is common. Each cycle is 1-3 days.

### Pricing decision
$12.99/month and $89/year are reasonable starting numbers. Don't A/B test on day 1 — you don't have the volume. Ship one price, watch conversion, adjust after 100 trials.

---

## Week 5+: First paid users

Once it's live in the App Store:

1. **Re-run the Reddit pitch** but with "Free 7-day trial, $13/mo if you keep it" instead of "free during beta." The conversion rate will be lower but the MRR is real.
2. **Build a referral mechanic** — Day 30+ work — give existing users 1 free month for each referral.
3. **Watch the cancellation reasons.** Add an exit survey to the paywall cancellation flow (Apple lets you do this in TestFlight, harder in production but possible).
4. **Tax season is your moment.** Plan a marketing push for early January. People who would never download "tax software" download "the app that already has my receipts" the week before TurboTax.

---

## When to call me back

- You hit a real bug you can't trace. Send me the error and the file.
- An App Store rejection that needs interpretation. Paste the rejection text.
- You want a feature beta users keep asking for and it's not in scope yet (e.g. share extension, widget).
- You're ready for v1.1 — recurring receipts, multi-vehicle, partner accountant export, etc.

Don't call me for:
- "Can you add this small thing?" before you've shipped. Every feature delays your validation by ~3 days.
- "Should I A/B test pricing?" with under 100 trials. Not enough signal.
- "What should I post on Reddit?" — your voice is better than mine. Go.

---

## Resources

- React Native debugging on real device: `npx react-native log-ios` while app is running
- Supabase logs: dashboard → Logs (filter by Edge Function name)
- Postmark inbound debugging: their dashboard shows the raw payload of every received email
- RevenueCat sandbox: use a Sandbox Apple ID for testing purchases without real charges
- Apple's review guidelines: developer.apple.com/app-store/review/guidelines/

You've got this. The product is real. The market is real. The remaining work is the work that gets it in front of people. Go.
