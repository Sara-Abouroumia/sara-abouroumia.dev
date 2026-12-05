# Tip Jar Plan: a Stripe test-mode build, a case study, and the Turkey options

Status: planned, nothing built yet. Written 2026-11-14.

This is a **showcase build**. It runs entirely in Stripe's sandbox, never takes real money, and
exists to demonstrate payment engineering. The written case study and guide are half the
deliverable: as far as our research found, no Turkish-language guide covers this, so the write-up
is the part other developers will copy.

---

## 1. Why test mode only (the constraint, with sources)

| Fact | Source | Confidence |
|---|---|---|
| Turkey is **not** on Stripe's supported-countries list (51 countries). | https://stripe.com/global | Official |
| Stripe's agreement ties the account to the country of your business address. Picking a country you don't live in would misstate it. | https://stripe.com/legal/ssa | Official (partial read) |
| A new Stripe account starts in a sandbox with test keys. Live mode needs separate activation. | https://docs.stripe.com/testing-use-cases | Official |
| **`stripe sandbox create`** gives test keys with no account at all. It expires after 7 days unless you claim it (claiming means creating an account). | https://docs.stripe.com/cli/sandbox | Official |
| PayPal has been out of Turkey since 2016 (BDDK license refused). Despite 2026 speculation, no return confirmed. | fintechfutures.com, evrensel.net (see section 9) | Secondary |

**What this means for the build.** We can write, run and test the whole system, but we cannot
honestly open a permanent Stripe account from Turkey. That shapes two decisions:

1. **Keys come from a CLI sandbox**, recreated when it expires (7 days). We never sign up claiming
   a country we don't live in. Saying so openly in the guide is part of its value.
2. **The public demo must survive expired keys.** When Stripe keys are missing or rejected, the
   page switches to a "demo offline" state with a recorded walkthrough (GIF and screenshots). This
   copies the site's existing pattern: `db` is `null` without `DATABASE_URL` and every caller copes
   (see [src/db/index.ts](../src/db/index.ts)).

> Open question for later: if an iyzico sandbox (section 7, Phase 6) turns out not to expire and
> not to need a company, it can become the permanently live demo, with Stripe as the recorded one.

---

## 2. Goals and non-goals

**Goals**
- A `/tip` page: choose an amount, go to Stripe's hosted checkout, optionally leave a name and note,
  land on a thank-you page.
- Server-side correctness: amount validated on the server, webhook signature verified, each tip
  saved exactly once, an email to the owner.
- A clearly labelled demo: "Test mode. No real money. Use card 4242 4242 4242 4242."
- A case study and a reusable guide (English, then Turkish).

**Non-goals**
- Real payments, payouts, invoices or refunds.
- Showing supporter notes publicly (deferred; it needs moderation, see Phase 7).
- Subscriptions or memberships.
- Card fields embedded in our own page (Elements). Hosted Checkout keeps card data off our servers
  entirely, which is the point.

---

## 3. Architecture

```
/tip  (Server Component page + small client form)
  │  POST form: amount (preset or custom), honeypot
  ▼
createTipCheckout  (Server Action, src/app/tip/actions.ts)
  1. honeypot → silent fake success
  2. zod: amount is an integer in cents, MIN..MAX
  3. rate limit (reuse lib/rate-limit.ts, scope "tip:*")
  4. stripe.checkout.sessions.create({...})   ← price set by OUR server, never by the client
  5. redirect(session.url)                    ← redirect() throws, so it must sit outside try/catch
  ▼
Stripe hosted Checkout  (card, 3D Secure, Radar; the note is collected here as a custom field)
  │
  ├──► browser returns to  /tip/thanks?session_id=cs_test_...
  │       page retrieves the session server-side and shows "thank you" or "not completed"
  │       (never trusts the query string alone)
  │
  └──► Stripe POSTs  /api/stripe/webhook   (server to server, independent of the browser)
          1. raw body via await request.text()
          2. stripe.webhooks.constructEvent(raw, Stripe-Signature, STRIPE_WEBHOOK_SECRET)
          3. on checkout.session.completed with payment_status "paid":
               insert into tips ... on conflict (stripe_session_id) do nothing
          4. respond 200 at once; send the Resend email in after()
```

### Why each piece is shaped this way

- **The server sets the price.** If the browser sent "charge 5 USD" and the server forwarded it
  unchanged, anyone could edit the request. The client sends a *choice* (a preset id or a number),
  and the server checks it and builds `price_data` itself.
  - We use `price_data` rather than Stripe's "pay what you want" (`custom_unit_amount`). The amount
    then passes through *our* zod schema and limits, which is the skill we want to show.
  - "Pay what you want" gets a mention in the guide as the no-code alternative
    (https://docs.stripe.com/payments/checkout/pay-what-you-want.md).
- **The note is collected by Stripe, not by us.** Checkout `custom_fields` supports `text` fields
  (up to 3 fields, max 255 characters, `optional: true`), returned in the webhook event
  (https://docs.stripe.com/payments/checkout/custom-components.md).
  - The result: a note exists only once a payment succeeded. Spam bots can't fill our database
    with notes without paying, so that whole category of abuse disappears.
- **The webhook, not the redirect, is the source of truth.** The browser might close before reaching
  `/tip/thanks`, and anyone can type that URL. Only Stripe can produce a correctly signed webhook, so
  only the webhook writes to the database.
- **Each tip is saved once, even if Stripe sends the event twice.** Stripe retries failed deliveries
  (for days), so the same event can arrive more than once. A unique constraint on
  `stripe_session_id` plus `onConflictDoNothing()` makes a repeat harmless. The database enforces
  the rule, so no "check first, then insert" race exists.
- **Reply fast, work later.** Stripe treats a slow reply as a failure and retries. The insert is
  cheap and stays inline, so a 200 really means "saved". The email goes in `after()`, the same
  technique as [src/app/api/beacon/route.ts](../src/app/api/beacon/route.ts).
- **Node runtime, not Edge.** `constructEvent` uses Node's crypto. Route handlers default to Node,
  so we don't opt into Edge (Edge would need `constructEventAsync` plus a SubtleCrypto provider).

### Files

| File | Purpose |
|---|---|
| `src/lib/stripe.ts` | Server-only Stripe client (`import "server-only"`), `apiVersion` pinned, `null` when the key is missing |
| `src/content/tips.ts` | Presets, min/max, currency, copy. Content stays in `content/`, as elsewhere |
| `src/app/tip/page.tsx` | Page, "test mode" banner, test-card hints, demo-offline fallback |
| `src/app/tip/tip-form.tsx` | Client form (`useActionState`, like the contact form) |
| `src/app/tip/actions.ts` | `createTipCheckout` Server Action |
| `src/app/tip/thanks/page.tsx` | Reads `session_id` (async `searchParams` in Next 16), retrieves the session |
| `src/app/api/stripe/webhook/route.ts` | Signature check, idempotent insert, email |
| `src/db/schema.ts` | `tips` table |
| `.env.example` | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, documented like the existing entries |

### The `tips` table (minimal data, matching the site's privacy stance)

```ts
tips(
  stripe_session_id  text primary key,   // "cs_test_...", natural idempotency key
  amount             integer not null,   // smallest currency unit (cents); never floats for money
  currency           char(3) not null,   // "usd"
  name               text,               // optional custom field
  note               text,               // optional custom field, max 255
  livemode           boolean not null,   // must be false; asserted in the webhook
  created_at         timestamptz not null default now()
)
```

**Deliberately not stored:** the supporter's email address and anything about the card. Stripe keeps
those. The owner's notification email includes the supporter's email, so a thank-you is possible
without the database becoming a list of personal data. This follows the reasoning in the
`visitCounts` comment in [src/db/schema.ts](../src/db/schema.ts).

---

## 4. Threat model (read before building)

| Threat | What happens | Defence |
|---|---|---|
| **Card testing** | Bots use donation forms with free-choice amounts to check stolen cards. In live mode this means dispute fees and a frozen account. | Minimum amount, rate limit per network, honeypot. Radar (it works in sandboxes; test with 4100 0000 0000 0019). The guide must warn readers who go live. |
| **Forged webhook** | Someone POSTs a fake "paid" event to our endpoint. | `constructEvent` with the signing secret; reject on failure (400). Also assert `event.livemode === false`. |
| **Edited amount** | Client tampers with the form values. | Server builds `price_data`; zod enforces integer cents between MIN and MAX. |
| **Fake thank-you URL** | Someone visits `/tip/thanks?session_id=whatever`. | The page retrieves the session from Stripe and only says thanks when `payment_status === "paid"`. No database writes happen there. |
| **Secret key leak** | Key bundled into client JS, or committed. | `server-only` import in `lib/stripe.ts` (the build fails if a client component imports it); keys only in `.env.local` and Vercel env vars; never prefixed `NEXT_PUBLIC_`. |
| **Stored XSS through notes** | A note containing HTML or script. | Notes are only rendered as React text (auto-escaped) and plain-text email. Never `dangerouslySetInnerHTML`. |
| **Email flood** | Many tips cause many emails. | Rate limit on checkout creation; Resend daily quota; the payment step itself is friction. |
| **Visitor confusion** | Someone tries a real card. | In a sandbox, real cards are declined. Banner text and `custom_text` on Checkout both say "test mode". |

---

## 5. Build phases (each ends with a check you can see)

### Phase 0: Setup
- Install the Stripe CLI. Run `stripe sandbox create`, then put the test keys in `.env.local`.
- `npm i stripe` (latest stable at writing: **v23.1.0**, needs Node 20+). Pin `apiVersion` to the
  version current on build day (at writing: `2026-10-28.endive`, https://docs.stripe.com/changelog).
  - Why pin: without it the SDK uses its own default, and a library upgrade could silently change
    response shapes.
- Read `node_modules/next/dist/docs` sections on Server Actions (`07-mutating-data.md`) and Route
  Handlers (`15-route-handlers.md`, `02-guides/backend-for-frontend.md`) before writing code, as
  AGENTS.md requires.
- **Check:** `stripe listen --events checkout.session.completed --forward-to localhost:3000/api/stripe/webhook`
  prints a `whsec_` secret.
  - Note: the CLI now *requires* `--events`, see https://docs.stripe.com/cli/listen.

### Phase 1: Checkout happy path
- `lib/stripe.ts`, `content/tips.ts`, `/tip` page and form, `createTipCheckout`.
- Checkout options: `mode: "payment"`, `submit_type: "donate"`, `price_data` from the validated
  amount, `custom_fields` (name, note), `custom_text.submit` noting test mode, and success/cancel URLs.
- **Check:** pay with 4242 4242 4242 4242 and land on `/tip/thanks`, which shows "thank you".

### Phase 2: Webhook, database, email
- `tips` table, then `npm run db:push`.
- Webhook route with signature check, `livemode` assert, idempotent insert, and email in `after()`.
- **Check:** one test payment gives one row and one email. `stripe events resend <evt_id>` gives
  still one row (the duplicate-delivery test).

### Phase 3: Failure paths and hardening
- Rate limit (`tip:10m`, `tip:1d`), honeypot, and a demo-offline state when the key is missing.
- Test matrix (cards from https://docs.stripe.com/testing):

  | Scenario | Card | Expected |
  |---|---|---|
  | Success | 4242 4242 4242 4242 | Row + email + thank-you |
  | Decline | 4000 0000 0000 0002 | Error shown on Checkout, no row |
  | 3D Secure | 4000 0027 6000 3184 | Authentication step, then success |
  | Radar block | 4100 0000 0000 0019 | Blocked, no row |
  | Cancel | (press back) | Returns to `/tip` with a friendly message |
  | Forged webhook | `curl -X POST` with no signature | 400, no row |
  | Amount below minimum | Edited form | Field error, no session created |
  | No keys | Unset `STRIPE_SECRET_KEY` | Demo-offline page, no crash |

### Phase 4: UI and layout
- Match the site's look: the panel and border tokens, the `PROSE` width and the contact form's field
  styles.
- Add a quiet entry point: footer "Elsewhere" tile or a "Pages" link labelled "Tip jar (demo)".
- **Check:** screenshots in light and dark mode at 375px and 1280px. Nothing misaligned, the banner
  readable in both themes, the test-card hint easy to copy.

### Phase 5: Record the demo
- GIF of the full flow plus screenshots of the Stripe dashboard event log. These power the
  demo-offline state and the case study.

### Phase 6 (optional, the Turkey chapter): iyzico sandbox adapter
- iyzico offers a self-service sandbox (https://sandbox-merchant.iyzipay.com/auth/register; the
  sandbox OTP is always `123456`) and an official Node SDK, `iyzipay`
  (https://github.com/iyzico/iyzipay-node).
- Introduce a small `PaymentProvider` interface (`createCheckout`, `verifyCallback`) with Stripe and
  iyzico implementations. The case study can then show what changes for the Turkish market:
  installments (*taksit*), mandatory 3D Secure, and callback verification instead of signed webhooks.
- **First verify** that the sandbox works without a company. Our research could not confirm it.

### Phase 7 (optional): public supporter wall
- Only with an `approved boolean default false` column and a manual approval step. Never auto-publish
  strangers' text.

---

## 6. Case study and guide outline

Two pieces from one build:

**A. Case study** (a note on this site, English first, Turkish version after). Reader: recruiters
and engineers judging the work.
1. The problem: "Stripe doesn't serve Turkey. I built it anyway, honestly."
2. Architecture diagram (section 3) and the reasoning behind each decision.
3. Threat model table, card testing especially.
4. What I tested, with the test matrix and the GIF.
5. What changes for Turkey: installments, 3D Secure, e-invoicing, local providers.
6. What I would do to go live (and why I didn't).

**B. Guide** (Turkish first, "Portfolyonuza Stripe ile bağış butonu: test modu rehberi"). Reader:
Turkish developers who will copy it.
1. Can you use Stripe from Turkey? Yes for development, no for live payments, and why.
2. Get keys without misrepresenting your country (`stripe sandbox create`).
3. Step by step code: Server Action, Checkout, webhook, database.
4. The 5 mistakes: trusting the redirect, client-set prices, parsed instead of raw body, no
   idempotency, secret key in the client.
5. Want real money? The options table in section 7, and the tax notes in section 8.
6. Disclaimer: not legal or tax advice; see a *mali müşavir*.

---

## 7. Turkey payment options (researched 2026-11-14)

| Option | Works for a Turkish individual? | How you get paid | Notes | Confidence |
|---|---|---|---|---|
| **GitHub Sponsors** | **Yes**, Turkey is a supported region | Not stated in docs | Best fit for real tips on a developer portfolio | Official (region) |
| **Polar** (merchant of record) | Yes, Turkey supported | Stripe Connect Express | Handles global tax for you; for selling digital products | Official |
| **Lemon Squeezy** (merchant of record) | Turkey on the bank payout list | Bank / PayPal | Owned by Stripe | Official |
| **Kreosus** (Turkish) | Yes, email signup | Bank, PayPal, Payoneer | Platform fee 0 to 10% by lifetime earnings; card fee ~5.4% + $0.30 for TL | Official (FAQ) |
| **Patreon** | Probably | Payoneer or PayPal | Monthly memberships, not one-off tips | Secondary |
| **Ko-fi** | Likely **no** | PayPal or Stripe | Neither available in Turkey | Unverified |
| **Buy Me a Coffee** | Unconfirmed | Stripe Express | | Unverified |
| **iyzico / PayTR / Param / Sipay** | Live: company required (at least a *şahıs şirketi*). iyzico sandbox: self-signup | Turkish bank | Installments, 3D Secure; site legal pages required | Mixed |
| **Stripe Atlas (US LLC)** | Yes, through a foreign company | Stripe | ~$500 plus yearly US filings; for real businesses only | General knowledge |
| **Crypto** | **Not as payment** | n/a | TCMB banned crypto payments from 30.04.2021; still in force | Secondary |

Background mechanism: Stripe Global Payouts lets US/UK platforms pay **individuals** in Turkey in TRY
by wire (https://docs.stripe.com/global-payouts/recipient-requirements). That is how some US platforms
pay Turkish creators even though Turkish residents can't open Stripe accounts.

Papara: TMSF trustee appointed 27.05.2025, license cancelled then reinstated, sold to Emlak Katılım
in 2026, operating again by October 2026. Fine to mention as context, unwise to depend on.

---

## 8. Turkish tax and legal notes (not advice; confirm with a mali müşavir)

- **GVK mükerrer 20/B** (Law 7338, 2021; amended by Law 7491 from 1.1.2024): social content creators
  and **mobile** app developers can receive income into a dedicated Turkish bank account. 15% is
  withheld as the final tax, with a 2026 cap of **5,300,000 TL**. You need an exemption certificate,
  and the IBAN must be reported within one month.
  - Web software does not qualify for the app-developer half.
  - Whether a portfolio tip jar counts as "social content creation" is unclear.
- **Tips vs gifts:** no ruling found. Tips tied to your work most likely count as income, not as
  gifts under *veraset ve intikal* tax.
- **Law 2860 (Yardım Toplama Kanunu):** collecting aid without the governor's permission is
  prohibited, and social media campaigns fall within scope. Always frame tips as support for your
  work, never as raising money for a cause.
- **Selling online for real** brings: a distance sales contract and pre-information form (Law 6502),
  a KVKK privacy notice, ETBİS registration (Law 6563), and e-arşiv/e-fatura duties.
- **The test-mode demo takes no money**, so none of the above should apply. That is our inference,
  not a sourced ruling; the guide should say so.

---

## 9. Sources

- Stripe: https://stripe.com/global · https://stripe.com/legal/ssa · https://docs.stripe.com/sandboxes ·
  https://docs.stripe.com/cli/sandbox · https://docs.stripe.com/cli/listen ·
  https://docs.stripe.com/testing · https://docs.stripe.com/webhooks/signature ·
  https://docs.stripe.com/payments/checkout/custom-components.md ·
  https://docs.stripe.com/payments/checkout/pay-what-you-want.md · https://docs.stripe.com/changelog ·
  https://github.com/stripe/stripe-node
- Platforms: https://docs.github.com/en/sponsors/getting-started-with-github-sponsors/about-github-sponsors ·
  https://polar.sh/docs/merchant-of-record/supported-countries ·
  https://docs.lemonsqueezy.com/help/getting-started/supported-countries · https://kreosus.com/faq
- iyzico: https://docs.iyzico.com/en/getting-started/preliminaries/sandbox.md ·
  https://github.com/iyzico/iyzipay-node
- PayPal in Turkey: https://www.fintechfutures.com/regulatory-actions/paypal-will-shut-down-in-turkey-after-regulators-reject-new-license
- Tax: https://www.fatiharas.com/gvk-mukerrer-madde-20-b-sosyal-icerik-ureticiligi-istisnasi/ ·
  https://www.alomaliye.com/2026/02/21/sosyal-icerik-ureticilerine-yapilan-odemelerden-gelir-vergisi-ve-kdv-uygulamasi/ ·
  https://www.kazimceylan.av.tr/sosyal-medya-ve-mobil-uygulama-vergi-istisnasi
- Crypto ban: https://kpmgvergi.com/yayinlar/mali-bultenler/vergi/turkiye-cumhuriyet-merkez-bankasindan-odemelerde-kripto-varliklarin-kullanilmamasina-dair-yonetmelik-16-nisan-2021-tarihli-resm-gazete-de-yayimlandi/1093
- Papara: https://hukukcularevi.com/papara-son-durum-2026-izin-iptali-kaldirildi-tmsf-satis-emlak-katilim-devir-kullanici-bakiye-iade-6493-20-22-25-yonetmelik-6-7145-gecici-2/
- Law 2860: https://www.hukukihaber.net/toplumsal-fayda-veya-sorun-olarak-internet-sosyal-medyada-yardim-toplama-sorulu-ve-cevapli
- E-commerce duties: https://www.ffkpartnerhukuk.com.tr/e-ticaret-sitelerinin-hukuki-yukumlulukleri-2026-guncel-rehber/

---

## 10. Change to BUILD_PLAN.md

`BUILD_PLAN.md` says "do not add a payment rail to a portfolio". This build is a deliberate,
test-mode-only exception. When Phase 1 starts, amend that line to point here, so the two documents
don't contradict each other.
