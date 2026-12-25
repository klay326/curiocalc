#!/usr/bin/env python3
"""Fill missing facts (year, display type, country) from each calculator's linked Datamath page.

Only fills EMPTY fields and only when the page title matches the model. Copies no text or images.
Dry run by default; --apply writes, and saves a JSON backup in /app/backups.
Run in the backend container: python fill_datamath_facts.py [--apply]
"""
import asyncio
import collections
import datetime
import json
import os
import re
import sys

import httpx
from sqlalchemy import select

from app.cache import cache_del, cache_incr
from app.db.session import AsyncSessionLocal
from app.models.calculator import Calculator

COUNTRIES = {"USA", "Taiwan", "China", "Japan", "Italy", "Brazil", "Malaysia", "Thailand", "Philippines", "Mexico",
             "Spain", "France", "Germany", "Korea", "Hong Kong", "Singapore", "Indonesia", "El Salvador", "Argentina"}
LABELS = ["Date of introduction:", "Available:", "Display technology:", "New price:", "Origin of manufacture:", "Precision:"]


def norm(s: str) -> str:
    return re.sub(r"[^a-z0-9+]", "", s.lower())


def field(text: str, label: str) -> str:
    """Text between `label` and whichever known label comes next."""
    i = text.find(label)
    if i < 0:
        return ""
    rest = text[i + len(label):]
    ends = [p for p in (rest.find(x) for x in LABELS) if p >= 0]
    return rest[: min(ends)].strip() if ends else ""


def parse(html: str) -> dict:
    text = re.sub(r"\s+", " ", re.sub(r"(?s)<[^>]+>|&nbsp;", " ", html))
    title = re.search(r"CALCULATOR MUSEUM\s+(.{1,120}?)\s+Date of introduction:", text)
    out: dict = {"title": title.group(1) if title else ""}
    if m := re.search(r"\b(19[5-9]\d|20[0-2]\d)\b", field(text, "Date of introduction:")):
        out["year_introduced"] = int(m.group(1))
    if m := re.match(r"(LCD|LED|VFD)\b", field(text, "Display technology:")):
        out["display_type"] = m.group(1)
    country = field(text, "Origin of manufacture:").split("(")[0].strip()
    if country in COUNTRIES:
        out["country_of_origin"] = country
    return out


async def main(apply: bool) -> None:
    fields = ("year_introduced", "display_type", "country_of_origin")
    changes, skipped, filled = [], [], collections.Counter()
    async with AsyncSessionLocal() as db, httpx.AsyncClient(timeout=20, follow_redirects=True) as http:
        calcs = (await db.execute(select(Calculator).where(Calculator.status != "rejected").order_by(Calculator.model))).scalars().all()
        for c in calcs:
            if all(getattr(c, f) for f in fields):
                continue
            url = re.search(r'https?://(?:www\.)?datamath\.org/[^"\s]+', json.dumps(c.external_refs or []))
            if not url:
                continue
            try:
                r = await http.get(url.group(0))
                r.raise_for_status()
            except httpx.HTTPError as e:
                skipped.append(f"{c.model} ({type(e).__name__})")
                continue
            facts = parse(r.text)
            await asyncio.sleep(0.4)  # be polite to a hobbyist's server
            if norm(c.model) not in norm(facts["title"]):
                skipped.append(f"{c.model} (page is '{facts['title'][:50]}')")
                continue
            new = {f: facts[f] for f in fields if facts.get(f) and not getattr(c, f)}
            if not new:
                continue
            changes.append({"id": str(c.id), "model": c.model, "status": c.status, "filled": new})
            filled.update(new.keys())
            print("FILL", c.model, new)
            if apply:
                for f, v in new.items():
                    setattr(c, f, v)
        for s in skipped:
            print("SKIP", s)
        if apply and changes:
            await db.commit()
            await cache_incr("calcs:v")
            await cache_del("stats:global", "stats:trending")
            os.makedirs("/app/backups", exist_ok=True)
            path = f"/app/backups/datamath_facts_{datetime.datetime.now():%Y%m%d_%H%M%S}.json"
            with open(path, "w") as fh:
                json.dump(changes, fh, indent=1)
            print("BACKUP", path)
        print(f"RESULT {len(changes)} calcs {'updated' if apply else 'to update'} {dict(filled)}, {len(skipped)} skipped")


if __name__ == "__main__":
    asyncio.run(main("--apply" in sys.argv))
