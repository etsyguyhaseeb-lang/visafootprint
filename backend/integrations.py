"""
GoHighLevel lead sync. Every lead / scan / payment event is POSTed to a GHL
Inbound Webhook (workflow trigger). Set GHL_WEBHOOK_URL on the server only.
Never raises: a CRM outage must not break scanning or checkout.
"""
import os
from datetime import datetime, timezone

import httpx

GHL_WEBHOOK_URL = os.getenv("GHL_WEBHOOK_URL", "")


def mask_email(e: str) -> str:
    """For logs: never write full customer emails to stdout."""
    if not e or "@" not in e:
        return "?"
    local, domain = e.split("@", 1)
    return f"{local[:1]}***@{domain}"


PAID_TIERS = {"standard", "attorney", "monitor"}
TIER_VALUE = {"standard": 49, "attorney": 199, "monitor": 19}

# What the GHL pipeline stage / contact status should be after each event.
def _lifecycle(event: str, tier: str) -> str:
    paid = tier in PAID_TIERS
    return {
        "scan_submitted": "Paid scan started" if paid else "Free scan started",
        "report_ready": "Paid report delivered" if paid else "Free report delivered",
        "scan_incomplete": "Scan incomplete",
        "scan_failed": "Scan failed",
        "payment_confirmed": f"Paid - {tier}",
        "payment_failed": "Payment failed",
        "refunded": "Refunded",
        "subscription_cancelled": "Monitor cancelled",
    }.get(event, event)


async def send_to_ghl(event: str, *, name: str = "", email: str = "", **extra) -> None:
    """event: scan_submitted | report_ready | scan_incomplete | scan_failed | payment_confirmed | payment_failed | refunded | subscription_cancelled"""
    if not GHL_WEBHOOK_URL:
        print(f"[GHL] Skipped {event} (GHL_WEBHOOK_URL not set)", flush=True)
        return
    parts = (name or "").strip().split(None, 1)
    tier = str(extra.get("tier") or "free").lower()
    payload = {
        "event": event,
        "customer_type": "paid" if tier in PAID_TIERS else "free",
        "lifecycle_stage": _lifecycle(event, tier),
        "deal_value": TIER_VALUE.get(tier, 0) if event == "payment_confirmed" else 0,
        "first_name": parts[0] if parts else "",
        "last_name": parts[1] if len(parts) > 1 else "",
        "email": (email or "").lower().strip(),
        "lead_source": "VisaFootprint scan",
        "submitted_at": datetime.now(timezone.utc).isoformat(),
        **{k: ("" if v is None else v) for k, v in extra.items()},
    }
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            r = await client.post(GHL_WEBHOOK_URL, json=payload)
            if r.status_code >= 300:
                print(f"[GHL] {event} -> HTTP {r.status_code}", flush=True)
            else:
                print(f"[GHL] {event} sent for {mask_email(email)}", flush=True)
    except Exception as exc:
        print(f"[GHL] {event} failed: {type(exc).__name__}", flush=True)
