"""
Decides what a report may claim. Port of modifications/server/report-status.mjs.
A score is allowed only when posts were actually analyzed. Used by the web report,
the PDF and the email so all three always agree.
"""
from typing import Any


def report_status(accounts: list[dict], total_flags: int = 0) -> dict[str, Any]:
    posts = sum(
        int(a.get("posts") or 0) for a in accounts if a.get("status") == "scanned"
    )
    missed = [
        a for a in accounts
        if a.get("status") != "scanned" or not int(a.get("posts") or 0) > 0
    ]
    state = "incomplete" if posts == 0 else ("flagged" if total_flags > 0 else "none")
    return {
        "state": state,
        "posts": posts,
        "flags": total_flags,
        "missed": missed,
        "partial": posts > 0 and len(missed) > 0,
        "show_scores": posts > 0,
    }


def classify_account_posts(platform: str, handle: str, posts: list[dict], manual: bool = False) -> dict:
    """Per-account result: how many real posts were read, and why not if zero."""
    real = [p for p in posts if not (p.get("post_text") or "").startswith("[SCRAPE_ERROR")]
    errs = [p.get("post_text", "") for p in posts if (p.get("post_text") or "").startswith("[SCRAPE_ERROR")]
    if real:
        return {"platform": platform, "handle": handle, "status": "scanned",
                "posts": len(real), "source": "pasted" if manual else "public profile"}
    reason = (errs[0] if errs else "").lower()
    if "private" in reason:
        status = "private"
    elif "not found" in reason or "404" in reason or "does not exist" in reason:
        status = "not_found"
    else:
        status = "blocked"
    return {"platform": platform, "handle": handle, "status": status, "posts": 0, "source": ""}
