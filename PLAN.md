# Riffle plan

Riffle is an installable web app that answers "which of my cards should I use for this?", tracks card credits before they expire, and sends push reminders.

Stack: React, Vite, TypeScript, Supabase (auth and Postgres), Vercel (hosting and one server function).

This file contains no card terms. They live only in `cards.json`. The terms in `reference.html` are leads to verify, not a source to copy. Its look and layout aren't a guide either.

## Scope of v1

**In:** choosing cards from a catalogue, best card by purchase type, credit, enrollment and activation tracking, push reminders, offline use of the Pick screen.

**Out:** bank connections, transaction import, spend tracking, card numbers, card recommendations, native apps.

## Key decisions

| Decision | Choice | Why |
|---|---|---|
| Card terms | `cards.json` in the repo, bundled into the app | Every change is reviewed in a pull request. The database stores only IDs that point to it. |
| Best card | Calculated from the terms | The mockup hand-writes each answer for one fixed set of five cards. That can't work when users pick their own. |
| Sign-in | Emailed 6-digit code | On iPhone, a magic link opens in the browser, which doesn't share its session with the installed app. |
| Reminder sender | Vercel function, called hourly by Supabase `pg_cron` | The function reuses the app's TypeScript and `cards.json`. Hourly runs respect time zones; Vercel's free plan limits its own cron to daily. |
| Native app | Wrap with Capacitor after launch | One codebase. v1 respects iPhone safe areas and keeps push behind one interface, so native push can replace web push. |
| Free text | No free-text fields for cards | Nobody can paste in a card number. |

## Data model

### `cards.json` (catalogue, in git)

```
card
  id              stable slug, never reused
  issuer, name, shortName, network
  fees[]          id, kind (annual | foreign), value, source
  conditions[]    id, label, question, source
  rewards[]       id, categories[], rate, currency, channel (any | direct | portal),
                  exclusions[], cap { amount, period, group }?,
                  activation { opensOn?, deadline }?, when { conditionId: true | false }?,
                  usOnly?, validFrom?, validUntil?, source
  credits[]       id, title, amount?, cadence, requiresEnrollment, howTo, categories[],
                  usOnly?, validFrom?, validUntil?, source
  benefits[]      id, kind (e.g. rental coverage), categories[], summary, source

source            { url, checkedOn }   required on every term
cadence           monthly | quarterly | semiannual | annual | anniversary | once
```

- Rotating categories are ordinary rewards with dates and an `activation` window. The window can open before the reward starts.
- `conditions` are yes/no facts about the user that change a card's rates. The first is Prime membership for Prime Visa. Each rate that depends on one is its own reward with a `when`, so both the member and non-member rates are listed and sourced.
- `usOnly` marks rates and credits that don't work abroad. A missing `opensOn` means activation opens when the reward starts.
- A term we can't confirm is left out. If a card has no confirmed foreign fee, it ranks last when the user is abroad, with a hint saying why.
- Expired terms get a `validUntil` date and stay in the file, so old ticks still make sense.
- `source.url` must be on the issuer's official site. A test checks the domain against an allowlist.

`categories.json` holds things that aren't card terms: purchase types, labels, order, and which card networks a merchant accepts (with a source).

### Supabase tables (user data)

| Table | Columns | Notes |
|---|---|---|
| `profiles` | `user_id`, `timezone`, `reminder_hour`, `reminders_on` | One row per user. |
| `user_cards` | `id`, `user_id`, `card_id`, `anniversary_month?`, `conditions` | Unique on `user_id, card_id`. The month is needed only for anniversary credits. `conditions` is JSON mapping condition IDs to true or false, e.g. `{ "prime_member": true }`. |
| `completions` | `user_id`, `user_card_id`, `item_id`, `kind`, `period_key`, `amount_used?`, `done_at` | One row per tick; unticking deletes it. `kind` is `used`, `enrolled`, `activated` or `cap_reached`. Unique on card, item, kind and period. `amount_used` is in cents and set only for `used`. |
| `muted_items` | `user_id`, `user_card_id`, `item_id` | Credits the user doesn't care about. |
| `push_devices` | `id`, `user_id`, `platform`, `address`, `keys?`, `last_success_at` | One row per device. `platform` is `web` in v1, later `ios` or `android`. `address` is the web push endpoint or the native token, and is unique. `keys` holds the web push keys. |
| `reminder_log` | `user_id`, `user_card_id`, `item_id`, `period_key`, `reminder_key`, `sent_at` | Unique on everything but `sent_at`, so a retry can't send twice. `reminder_key` names the step, e.g. `opens` or `1d`. Server access only. |

- Row-level security is on for every table: users reach only their own rows, and `reminder_log` has no client access.
- `completions` and `muted_items` reference `user_cards` by both card ID and user ID, so a row can't point to someone else's card.
- In v1 a credit has a used/not used checkbox. Ticking it stores the credit's full amount in `amount_used`. Partial amounts can be added later without a migration.
- Removing a card deletes its ticks, after a confirmation. Deleting an account deletes everything.

### Periods

A `period_key` such as `2026-12`, `2026-Q4`, `2026-H2`, `2026`, `anniv-2026` or `once` identifies each credit window. Ticks "reset" because a new period has a new key; no job clears them. An activation uses the period its reward covers, even when the user activates early.

Dates use the user's time zone. We store only the anniversary month, so we treat the 1st of that month as the reset. That makes reminders slightly early, never late.

## Core logic

Pure TypeScript functions, shared by the app and the reminder function, with the date passed in for testing.

**`rankCards(category, cards, completions, date, { abroad, pointValues })`**

`pointValues` maps each points currency to cents per point. Any currency not given counts as 1¢. v1 passes nothing and has no settings screen for it. Cash back always counts at face value.

1. Drop cards on networks the merchant doesn't accept.
2. For each card, take its best reward valid on that date whose `when` matches the user's answers. An unanswered condition counts as "no", so the app never promises a rate the user may not get. If it isn't activated yet or has reached its cap, use the next best reward.
3. Score it as rate × cents per point, minus any foreign transaction fee when abroad.
4. Break ties by relevant benefit, then by no cap, then by catalogue order.
5. Return the ranking with reasons, plus hints: "activate this to earn more", "different rate through the portal", "you have an unused credit here", "tell us if you have Prime".

The results will sometimes differ from the mockup. For example, the mockup keeps a fixed-rate card first for Q4 restaurants even when it lists a higher activated rotating rate. It also favours some travel cards for their protections. The app ranks by value and shows protections as a hint.

**`listItems(cards, completions, date)`** returns open credits, enrollments and activations with their deadlines, soonest first. An activation is listed from the day it opens.

**`dueReminders(items, log, date)`** returns what to send. It includes anything whose reminder date has passed and isn't logged, so a missed run catches up. If several steps for one item are overdue, it sends one reminder and logs them all.

## Screens

Three tabs, plus onboarding and settings. The list below says what each screen does. The chosen design direction decides how it looks.

1. **Onboarding.** Enter email, enter code, choose cards, then answer only what those cards need: an anniversary month, or a condition such as Prime membership. Ends on Pick. No notification prompt here.
2. **Pick** (home). Choose a purchase type and see the best card, its rate, a backup and the most useful hint. A button opens every card ranked. The best card must be readable at a glance while standing at checkout. Has an "I'm abroad" switch. Remembers the last choice and works offline.
3. **Credits.** Items grouped as ending soon, open and done. Tick, mute, or mark as enrolled or activated. Offers to turn on reminders after the first tick.
4. **Cards.** The user's cards, with add, remove, and editing of the anniversary month and conditions. Card detail shows every term with its source link and checked date. General tips are left out of v1.
5. **Settings.** Reminders on or off, time, time zone, devices, test notification, sign out, delete account.

States to design: no cards, no open credits, offline, notifications blocked, app not installed, update available.

## Design

The UI is a new design. It doesn't reuse the mockup's colours, layout or styling.

**Chosen direction: Flood.** Each card has its own colour. The answer fills the top of the screen with that colour and the card's name in very large condensed type. Controls and lists sit below on a plain background. Tapping a purchase type floods the new colour out from the finger.

**App icon:** fanned cards with one pulled up.

**Across the app:**
- **Pick:** the best card, one backup and one useful line. "All 5 ranked" opens a panel from the bottom with every card, its rate and notes, plus cards the store doesn't take.
- **Credits:** the top shows how much is about to expire, in the colour of the card with the most to lose. Ticked rows stay in place until the user leaves, so nothing moves under a finger.
- **Cards:** one colour band per card. Card detail uses the card's colour.

**Every screen must have:**
- the best card readable at a glance, at arm's length
- light and dark modes
- tap targets of at least 44 × 44 px, and visible focus
- a live region that announces the answer once the user settles on a purchase type
- reduced motion: fades instead of movement
- text that scales with the user's text size
- layouts that respect iPhone safe areas on all sides
- all card data from `cards.json`, with no bank logos or card art. Colours that identify a card are our own.
- motion only where it explains a change, under 300 ms and interruptible

## Push reminders

- **Kept separate:** screens use one small interface in `src/notifications/` (status, turn on, turn off). Web push is its only implementation in v1, and its service worker code stays in its own file. A Capacitor version can replace it without changing any screen.
- **Same on the server:** the reminder function decides what to send, then passes it to a sender chosen by the device's `platform`.

- **iPhone and iPad:** web push works only after the app is added to the Home Screen (iOS 16.4 or later). There, Settings shows install steps before the permission button.
- **Permission:** requested only when the user taps "Turn on reminders".
- **Credits and enrollments:** the first reminder comes before the deadline: monthly 7 days, quarterly 14, semiannual 21, annual and anniversary 60, one-off 7. A final one goes out one day before.
- **Activations:** the first reminder goes out the day activation opens. While the reward isn't activated, follow-ups come 14 days later, 14 days before the deadline, and one day before it.
- **Stopping:** ticking an item as used, enrolled or activated, or muting it, stops its remaining reminders.
- **Volume:** at most one notification per user per day, combining everything due. Tapping it opens Credits.
- **Sending:** the hourly job calls the function with a shared secret. It finds users whose local hour matches, claims rows in `reminder_log`, then sends. If every device fails, it releases the claim so a later run can retry.
- **Cleanup:** devices the push service reports as gone (404 or 410) are deleted.
- **Fallback:** Google Calendar links, as in the mockup, for anyone who can't or won't allow push.

## Phases

Each phase is one or more pull requests, tested before opening and merged by you.

### Phase 1: Foundation and catalogue
- Vite, React, TypeScript, tests, linting, CI and Vercel previews.
- `cards.json` schema and validation, with each mockup card confirmed on its issuer's official pages.
- `rankCards`, `listItems` and period functions.

**Done when** every term has an official source and checked date, and tests cover quarter ends, leap years, time zones, caps, activation windows, conditions (yes, no and unanswered), point values and foreign fees.

### Phase 2: Accounts and Pick
- Done early: the design, app icon, and the Pick, Credits, Cards, setup and Settings screens. They save to the device through `src/store/`.
- Custom domain on Vercel, and an email provider sending from it with SPF, DKIM and DMARC set up. You choose the domain and provider and create the accounts.
- Supabase migrations, row-level security, email-code sign-in.
- Move `src/store/` to Supabase, and copy anything already saved on the device into the new account.

**Done when** sign-in codes arrive from our domain in Gmail and iCloud inboxes, a new user can sign in, choose cards and get an answer, and tests prove one user can't read or change another's rows.

### Phase 3: Credits and install
- Service worker, offline Pick, update prompt. The manifest and icons are already in place.

**Done when** ticks sync across two devices, a new period shows as open without a job, and the app installs on iPhone and Android.

### Phase 4: Push
- Notification interface with its web version, device registration, reminder function, hourly job, Settings screen, calendar fallback.

**Done when** real iPhone and Android devices each get one correct reminder at the chosen hour, tests show activation follow-ups stop once activated, and running the job twice sends nothing extra.

### Phase 5: Launch
- Accessibility pass, error monitoring without personal data, privacy page, account deletion check.

**Done when** a few real users have gone a full month-end with correct reminders.

### After launch: native app
- Wrap the app with Capacitor and add native push for iOS and Android. This needs Apple and Google developer accounts.

## Keeping terms current

- CI fails if a term lacks a source or date, and warns if it was checked more than 90 days ago.
- Quarterly: add the next rotating categories once the issuer publishes them.
- A term that can't be confirmed on the issuer's page isn't added or changed. If the page blocks automated reading, a person checks it.
- The app shows checked dates and tells users to confirm in the issuer's app.

## Secrets

- Browser: Supabase URL, Supabase publishable key and VAPID public key only.
- Vercel, server side: Supabase secret key, VAPID private key and cron secret.
- Supabase Vault: cron secret, for the hourly call.
- `.env*` is ignored by git, except an `.env.example` with empty values.

## Risks

| Risk | Response |
|---|---|
| Wrong or stale terms | Sources, checked dates, CI warnings, effective dates |
| Few iPhone users install, so few get push | Explain the benefit at the first tick; calendar fallback |
| A store codes differently than expected | Show a backup card and known exclusions |
| Sign-in emails don't arrive | Domain and email provider set up in Phase 2; Supabase's built-in one is for testing |
| Hosting limits change | Confirm Vercel and Supabase plan limits before Phase 4 |

## Settled for v1

1. Launch with the five cards in the mockup.
2. Friends first, then the public after Phase 5.
3. Sign-in is required to use Pick.
4. Points count as 1¢ each. The ranking functions accept other values, but there is no settings screen.
5. Credits are used or not used. The amount is stored so partial use can come later.
