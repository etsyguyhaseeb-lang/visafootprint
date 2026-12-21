"""
Restore paid orders and leads from CSV backups after moving to a durable database.
Usage (inside the backend container, AFTER the volume/Postgres is attached):
    python3 tools/restore_backup.py paid_orders.csv   (submissions.csv is optional)
Safe to run twice: rows already present are skipped. Does not delete anything.
CSV columns:
  paid_orders: stripe_session_id,email,tier,paid,created_at
  submissions: email,name,country,reason,timeline,tier,created_at
"""
import asyncio, csv, sys
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from sqlalchemy import select
from backend.database import AsyncSessionLocal, init_db
from backend.models import PaidOrder, Submission


def _dt(v):
    try:
        return datetime.fromisoformat(v.strip().replace("Z", ""))
    except Exception:
        return datetime.utcnow()


async def main(orders_csv: str, subs_csv: str | None = None):
    await init_db()
    added_o = added_s = 0
    async with AsyncSessionLocal() as db:
        for r in csv.DictReader(open(orders_csv, encoding="utf-8")):
            sid = r["stripe_session_id"].strip()
            if not sid or (await db.execute(select(PaidOrder).where(PaidOrder.stripe_session_id == sid))).scalar_one_or_none():
                continue
            db.add(PaidOrder(stripe_session_id=sid, email=r["email"].strip().lower(), tier=r["tier"].strip(),
                             paid=r["paid"].strip() in ("1", "True", "true"), created_at=_dt(r["created_at"])))
            added_o += 1
        for r in (csv.DictReader(open(subs_csv, encoding="utf-8")) if subs_csv else []):
            em = r["email"].strip().lower()
            if not em or (await db.execute(select(Submission).where(Submission.email == em))).first():
                continue
            db.add(Submission(email=em, name=r["name"], country=r["country"], accounts=[], reason=r["reason"],
                              timeline=r["timeline"], tier=r["tier"] or "free", lead_status="restored",
                              created_at=_dt(r["created_at"])))
            added_s += 1
        await db.commit()
    print(f"restored: {added_o} paid orders, {added_s} submissions")


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None))
