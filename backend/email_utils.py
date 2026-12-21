"""
Transactional email via Resend (https://resend.com).
Set RESEND_API_KEY on the server. Without it, emails are skipped and logged.
Emails never contain scores or flagged posts: only a link to the report.
"""
import html as _html
import os
import httpx

RESEND_API_KEY   = os.getenv("RESEND_API_KEY", "")
FROM_ADDRESS     = os.getenv("EMAIL_FROM", "VisaFootprint <noreply@visafootprint.com>")
FRONTEND_URL     = os.getenv("FRONTEND_URL", "https://visafootprint.com").rstrip("/")
# Who sends customer emails: "ghl" (default: GoHighLevel workflows send them) or "resend".
# Never enable both, or customers get every email twice.
EMAIL_PROVIDER   = os.getenv("EMAIL_PROVIDER", "ghl").strip().lower()


def _mask(e: str) -> str:
    return f"{e[:1]}***@{e.split('@', 1)[1]}" if e and "@" in e else "?"


async def send_email(to: str, subject: str, html: str) -> bool:
    """Returns True when the provider accepted the message."""
    if EMAIL_PROVIDER != "resend":
        print(f"[EMAIL] Not sent by backend (EMAIL_PROVIDER={EMAIL_PROVIDER}): '{subject}' is sent by GoHighLevel", flush=True)
        return False
    if not RESEND_API_KEY or not to:
        print(f"[EMAIL] Skipped (no RESEND_API_KEY) — would send to {_mask(to)}: {subject}", flush=True)
        return False
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            r = await client.post(
                "https://api.resend.com/emails",
                headers={"Authorization": f"Bearer {RESEND_API_KEY}"},
                json={"from": FROM_ADDRESS, "to": [to], "subject": subject, "html": html},
            )
            if r.status_code not in (200, 201):
                print(f"[EMAIL] Resend error {r.status_code}: {r.text[:200]}", flush=True)
                return False
            print(f"[EMAIL] Sent '{subject}' to {_mask(to)}", flush=True)
            return True
    except Exception as e:
        print(f"[EMAIL] Exception sending to {_mask(to)}: {type(e).__name__}", flush=True)
        return False


def _base(content: str) -> str:
    logo = f"{FRONTEND_URL}/apple-touch-icon.png"
    return f"""<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f5f5f7;font-family:'Plus Jakarta Sans',Helvetica,Arial,sans-serif;color:#1c1c1e;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f7;padding:32px 16px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:24px;">
        <tr><td style="padding:28px 32px 0;">
          <img src="{logo}" width="36" height="36" alt="" style="vertical-align:middle;border-radius:8px;">
          <span style="font-size:17px;font-weight:700;vertical-align:middle;margin-left:8px;">VisaFootprint</span>
        </td></tr>
        <tr><td style="padding:24px 32px 8px;">{content}</td></tr>
        <tr><td style="padding:20px 32px 28px;border-top:1px solid #e6e6ea;">
          <p style="font-size:12px;color:#62626a;margin:0;line-height:1.6;">
            VisaFootprint is an information tool, not legal advice, and does not predict any visa decision.<br>
            Questions? Reply to this email and we'll help.
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>"""


def _button(url: str, label: str) -> str:
    u = _html.escape(url, quote=True)
    return (f'<a href="{u}" style="display:inline-block;background:#006fe0;color:#ffffff;padding:16px 30px;'
            f'border-radius:999px;text-decoration:none;font-weight:700;font-size:15px;">{_html.escape(label)}</a>')


def payment_confirmed_html(tier: str, screen_url: str) -> str:
    tier_names = {
        "standard": "Standard Scan — 3 accounts",
        "attorney": "Attorney-Reviewed — 10 accounts",
        "monitor":  "VisaFootprint Monitor — monthly",
    }
    label = _html.escape(tier_names.get(tier, tier.title()))
    u = _html.escape(screen_url, quote=True)
    return _base(f"""
<h1 style="font-size:28px;line-height:1.2;margin:0 0 14px;letter-spacing:-0.02em;">Payment confirmed.</h1>
<p style="font-size:16px;line-height:1.6;margin:0 0 12px;">Thank you. Your <strong>{label}</strong> plan is active.</p>
<p style="font-size:16px;line-height:1.6;margin:0 0 24px;">Use the button below to start your scan. Bookmark the link: it restores your paid access.</p>
{_button(screen_url, "Start your scan")}
<p style="font-size:12px;color:#62626a;margin:20px 0 0;">Link not working? Paste this into your browser:<br><a href="{u}" style="color:#006fe0;">{u}</a></p>""")


def report_ready_html(name: str, report_url: str) -> str:
    first = _html.escape(name.split()[0]) if name and name.strip() else "there"
    u = _html.escape(report_url, quote=True)
    return _base(f"""
<h1 style="font-size:28px;line-height:1.2;margin:0 0 14px;letter-spacing:-0.02em;">Your report is ready, {first}.</h1>
<p style="font-size:16px;line-height:1.6;margin:0 0 24px;">Your VisaFootprint scan is finished. For your privacy we keep results out of email, so open the secure link to read your report and download the PDF.</p>
{_button(report_url, "Open my report")}
<p style="font-size:12px;color:#62626a;margin:20px 0 0;">The link works for a limited time. Paste this into your browser if the button doesn't work:<br><a href="{u}" style="color:#006fe0;">{u}</a></p>""")


def scan_incomplete_html(name: str, report_url: str, platform: str = "", handle: str = "") -> str:
    first = _html.escape(name.split()[0]) if name and name.strip() else "there"
    which = f" for {_html.escape(platform)} {_html.escape(handle)}" if platform or handle else ""
    return _base(f"""
<h1 style="font-size:28px;line-height:1.2;margin:0 0 14px;letter-spacing:-0.02em;">We couldn't finish your scan, {first}.</h1>
<p style="font-size:16px;line-height:1.6;margin:0 0 12px;">We weren't able to read any posts{which}. This usually means the account is private, the handle has a typo, or the platform blocked the read.</p>
<p style="font-size:16px;line-height:1.6;margin:0 0 12px;"><strong>No result has been given.</strong> Not finding posts does not mean your profile is fine, so please don't treat this as a clearance.</p>
<p style="font-size:16px;line-height:1.6;margin:0 0 24px;">Your free scan has not been used up. Check the handle, make sure the profile is public, and try again.</p>
{_button(report_url, "See what went wrong")}""")
