# n400.visafootprint.com: setup

A stand-alone site. It doesn't touch the main VisaFootprint site or the scan tool. Please launch before January 19, 2027.

| File | Use |
| --- | --- |
| `index.html` | N-400 page, account search builder, list tool (social media, phone numbers and emails) and contact form |
| `api/lead.js` | Relay that passes contact form leads to GoHighLevel |
| `privacy.html`, `terms.html` | Drafts. Yellow text must be completed and approved by an attorney |
| `share.png` | Preview image for shared links |

## 1. GoHighLevel

1. Create a workflow with the **Inbound Webhook** trigger and copy its URL. HighLevel lists this as a premium trigger, so check for usage fees.
2. Create these contact custom fields: N-400 topic, SMS service consent, SMS marketing consent, Consent version, Consent date, UTM source, UTM medium, UTM campaign, UTM content, UTM term.
3. Publish the site to staging, send a test lead, and load it as the sample request in the trigger.
4. First action: **Create/Update Contact**, mapped from the table below.
5. Add the tag `n400-list`, then one tag by topic.
6. Assign the contact, notify the team, and start the sequence.

| Field sent | Example |
| --- | --- |
| `first_name`, `last_name`, `email` | Maria, Santos, maria@example.com |
| `phone` | +16195550100, or empty |
| `topic` | I have a question or complication |
| `sms_service_consent` | yes / no |
| `sms_marketing_consent` | yes / no |
| `consent_version`, `submitted_at` | n400-2026-12-20, date and time |
| `lead_source` | N-400 list |
| `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term` | instagram, video, n400-launch |

Phone numbers without a country code are treated as U.S. numbers when they have 10 digits. Other numbers may arrive without a `+` and need a person to check them.

### Routing

| Topic | What should happen |
| --- | --- |
| I have a question or complication | Notify the team now. Personal reply the same business day |
| I'm getting ready to file | Consultation invitation, then the N-400 sequence |
| I already filed | Personal reply. Don't send "before you file" emails |
| Just send me N-400 updates | Email updates only. No sales calls |

### Text messages

- Send service texts only when `sms_service_consent` is `yes`, and marketing texts only when `sms_marketing_consent` is `yes`. Put this check before every text step.
- The brand in the checkboxes is Sapochnick Law Firm. It must match the business registered for texting in GHL. If it doesn't, change the wording in `index.html`, `privacy.html` and `terms.html` together.
- Don't pre-check or require the text boxes.

## 2. Hosting

1. Deploy this folder to a host that runs Node 18 or later functions. On Vercel it works as is. On Express, use `express.json()` and `app.post('/api/lead', require('./api/lead.js'))`.
2. Set these on the server:
   - `GHL_WEBHOOK_URL`: the URL from step 1. Never put it in the page
   - `ALLOWED_ORIGINS`: `https://n400.visafootprint.com`. Add the staging address while testing, separated by a comma
3. Point the DNS record for `n400.visafootprint.com` at the host and turn on HTTPS.
4. Forward `visafootprint.com/n400` to the subdomain with a temporary (302) redirect. Keep the `?utm_` text in the link.
5. Turn on rate limiting for `/api/lead`. The form has a hidden bot field, but no CAPTCHA.
6. Alert someone when `/api/lead` returns an error, because that means leads aren't reaching GHL.

## 3. Test before launch

- [ ] One lead for each topic reaches the right GHL path
- [ ] A lead with no text boxes checked gets no texts
- [ ] With a wrong webhook URL, the form shows an error and keeps the answers
- [ ] `?utm_source=instagram` shows up on the GHL contact
- [ ] The "Start here" search builder makes searches and copies them, and its entries are gone after a refresh
- [ ] Links in "More free ways to find old accounts" open in a new tab
- [ ] Adding, removing and refreshing works for accounts, phone numbers and emails
- [ ] On an iPhone, typing 062023 in a date field becomes 06/2023
- [ ] The phone numbers and emails in the list tool never appear in GHL. Only the contact form is sent
- [ ] PDF download or "Copy as text" works from inside Instagram and TikTok
- [ ] Privacy Policy and Terms have no yellow text left
- [ ] An attorney approved the page, worksheet, form wording and "Attorney advertising" line
- [ ] Delete the test contacts

If you add analytics or ad pixels, update the Privacy Policy first. Never send handles, phone numbers, emails or form answers to them.

## Campaign links

- Instagram: `https://n400.visafootprint.com/?utm_source=instagram&utm_medium=bio&utm_campaign=n400-launch`
- TikTok: `https://n400.visafootprint.com/?utm_source=tiktok&utm_medium=bio&utm_campaign=n400-launch`
- YouTube: `https://n400.visafootprint.com/?utm_source=youtube&utm_medium=description&utm_campaign=n400-launch`
