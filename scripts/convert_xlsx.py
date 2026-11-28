"""Convert the supplied Challenge B workbook (Sponsor Dataset.xlsx) to data/historical.json.

Original rows and field names are preserved exactly, duplicates included (the engine
deduplicates by stable source ID at query time, as the workbook's Read me instructs).
Usage: python scripts/convert_xlsx.py "path/to/Sponsor Dataset.xlsx"
"""
import datetime
import json
import pathlib
import sys

import openpyxl

SHEETS = {
    "Event": "event",
    "Targets": "targets",
    "Brands": "brands",
    "Sponsor contacts": "contacts",
    "Sponsor campaigns": "campaigns",
    "Sponsor interactions": "interactions",
    "Brand qualification": "qualification",
    "Partner opportunities": "opportunities",
    "Opportunity history": "opportunity_history",
    "Sponsor activations": "activations",
}


def rows_of(ws):
    rows = [r for r in ws.iter_rows(values_only=True) if r and any(c is not None for c in r)]
    if not rows:
        return []
    hdr = [h for h in rows[0] if h is not None]
    out = []
    for r in rows[1:]:
        rec = {}
        for i, h in enumerate(hdr):
            v = r[i] if i < len(r) else None
            if isinstance(v, datetime.datetime):
                v = v.strftime("%Y-%m-%dT%H:%M:%S+05:30")  # workbook times are IST
            rec[h] = v
        out.append(rec)
    return out


def main(src):
    wb = openpyxl.load_workbook(src, data_only=True, read_only=True)
    out = {"source": pathlib.Path(src).name, "readme": [], "field_guide": [], "tables": {}}
    for ws in wb.worksheets:
        recs = rows_of(ws)
        if ws.title == "Read me":
            out["readme"] = [r["description"] for r in recs]
        elif ws.title == "Field guide":
            out["field_guide"] = recs
        elif ws.title in SHEETS:
            out["tables"][SHEETS[ws.title]] = recs
    dest = pathlib.Path(__file__).resolve().parent.parent / "data" / "historical.json"
    dest.parent.mkdir(exist_ok=True)
    with open(dest, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    for k, v in out["tables"].items():
        print(f"{k:22s} {len(v):5d} rows")
    print("wrote", dest, dest.stat().st_size, "bytes")


if __name__ == "__main__":
    main(sys.argv[1])
