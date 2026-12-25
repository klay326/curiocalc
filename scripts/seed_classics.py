#!/usr/bin/env python3
"""Add well-known TI, Casio, Sharp and Canon models that the scrapers missed.

Everything is inserted as `pending`, so an admin reviews it before it is public.
Years are only filled in when a source confirmed them (Wikipedia, Casio/Sharp company
history pages, museum records); otherwise None, which the admin triage shows as "No year".

Dry run by default. Run inside the backend container:
    python seed_classics.py            # show what would be added
    python seed_classics.py --apply    # insert
"""
import asyncio
import collections
import sys

from sqlalchemy import select

from app.db.session import AsyncSessionLocal
from app.models.calculator import Calculator
from app.services.triage import dedupe_key

# (make, model, year, calc_type, display_type)
CLASSICS: list[tuple[str, str, int | None, str, str | None]] = [
    # ── Texas Instruments ──
    ("TI", "SR-52", 1975, "programmable", "LED"),
    ("TI", "TI-57", 1977, "programmable", "LED"),
    ("TI", "TI-58", 1977, "programmable", "LED"),
    ("TI", "TI-59", 1977, "programmable", "LED"),
    ("TI", "TI-83 Plus", 1999, "graphing", "LCD"),
    ("TI", "TI-84 Plus", 2004, "graphing", "LCD"),
    # ── Casio: early and basic ──
    ("Casio", "14-A", 1957, "desktop", None),
    ("Casio", "AL-1000", 1967, "desktop", "Nixie"),
    ("Casio", "Mini", 1972, "basic", None),
    ("Casio", "SL-800", 1983, "basic", "LCD"),
    # ── Casio: scientific ──
    ("Casio", "fx-1", 1972, "scientific", None),
    ("Casio", "fx-10", 1974, "scientific", None),
    ("Casio", "fx-82MS", None, "scientific", "LCD"),
    ("Casio", "fx-82ES", 2004, "scientific", "LCD"),
    ("Casio", "fx-115ES", None, "scientific", "LCD"),
    ("Casio", "fx-260 Solar", None, "scientific", "LCD"),
    ("Casio", "fx-300MS", None, "scientific", "LCD"),
    ("Casio", "fx-991MS", None, "scientific", "LCD"),
    ("Casio", "fx-991ES", None, "scientific", "LCD"),
    ("Casio", "fx-991EX", None, "scientific", "LCD"),
    # ── Casio: programmable and pocket computers ──
    ("Casio", "fx-502P", 1979, "programmable", "LCD"),
    ("Casio", "fx-602P", 1981, "programmable", "LCD"),
    ("Casio", "fx-603P", 1990, "programmable", "LCD"),
    ("Casio", "fx-3600P", None, "programmable", "LCD"),
    ("Casio", "fx-3650P", 2002, "programmable", "LCD"),
    ("Casio", "fx-5800P", None, "programmable", "LCD"),
    ("Casio", "FX-702P", 1981, "pocket", "LCD"),
    ("Casio", "FX-850P", 1987, "pocket", "LCD"),
    # ── Casio: graphing ──
    ("Casio", "fx-7000G", 1985, "graphing", "LCD"),
    ("Casio", "CFX-9850G", 1996, "graphing", "LCD"),
    ("Casio", "fx-9860G", 2005, "graphing", "LCD"),
    ("Casio", "fx-9860GII", 2009, "graphing", "LCD"),
    ("Casio", "fx-9750GII", None, "graphing", "LCD"),
    ("Casio", "fx-CG10 Prizm", 2010, "graphing", "LCD"),
    ("Casio", "fx-CG50", 2017, "graphing", "LCD"),
    ("Casio", "ClassPad 300", 2003, "graphing", "LCD"),
    ("Casio", "fx-CP400 ClassPad II", 2013, "graphing", "LCD"),
    # ── Casio: musical and watch ──
    ("Casio", "VL-1 (VL-Tone)", None, "other", "LCD"),  # sources disagree: 1979 vs 1981
    ("Casio", "CA-53W", None, "watch", "LCD"),
    # ── Sharp ──
    ("Sharp", "CS-10A", 1964, "desktop", "Nixie"),
    ("Sharp", "QT-8D", 1969, "desktop", "VFD"),
    ("Sharp", "EL-8", None, "basic", "VFD"),            # sources disagree: 1970 vs 1971
    ("Sharp", "EL-805", 1973, "basic", "LCD"),
    ("Sharp", "EL-8026", 1976, "basic", "LCD"),
    ("Sharp", "PC-1211", 1980, "pocket", "LCD"),
    ("Sharp", "PC-1500", 1981, "pocket", "LCD"),
    # ── Canon ──
    ("Canon", "Canola 130", 1964, "desktop", None),
    ("Canon", "Pocketronic", 1970, "printing", None),   # no display, prints on thermal tape
]


async def main(apply: bool) -> None:
    async with AsyncSessionLocal() as db:
        rows = (await db.execute(select(Calculator.make, Calculator.model, Calculator.status))).all()
        existing = {dedupe_key(r.make, r.model): r for r in rows}  # any status, so rejections stick

        added: collections.Counter[str] = collections.Counter()
        for make, model, year, calc_type, display in CLASSICS:
            key = dedupe_key(make, model)
            if key in existing:
                print(f"SKIP {make} {model} (already {existing[key].status})")
                continue
            print(f"ADD  {make} {model} [{year or 'no year'}] {calc_type}")
            added[make] += 1
            if apply:
                db.add(Calculator(
                    make=make, model=model, year_introduced=year, calc_type=calc_type,
                    display_type=display, images=[], tags=[], external_refs={},
                    status="pending",  # the model default is "approved"
                ))
        if apply:
            await db.commit()
        print(f"RESULT {sum(added.values())} {'added' if apply else 'to add'} {dict(added)}")


if __name__ == "__main__":
    asyncio.run(main("--apply" in sys.argv))
