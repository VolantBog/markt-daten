#!/usr/bin/env python3
"""Stündliches Live-Update der Kurse in data.json (ohne Claude, ohne API-Schlüssel).

Läuft per GitHub Action (.github/workflows/live.yml). Aktualisiert nur Zahlenfelder:
quotes, indices, crypto, etfs, tiles, charts und generatedAt. Texte (summary, news,
experts, notes der Agenten, earnings, forecasts, calendar) bleibt unverändert.
Fällt eine Quelle aus, bleibt der alte Wert stehen.

Aufruf:  python3 tools/live_update.py [--dry-run]
"""
import json, sys, time, urllib.request, urllib.parse
from datetime import datetime, timezone, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data.json"
WATCH = ROOT / "tools" / "watchlist.json"
CACHE = ROOT / "tools" / "symbol_cache.json"
UA = {"User-Agent": "Mozilla/5.0 (markt-daten live updater)"}
TZ_DE = timezone(timedelta(hours=1))  # MEZ; Sommerzeit wird im Text nicht unterschieden
LIVE_NOTE = "Live-Kurse:"


def get_json(url, tries=3):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=20) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:  # noqa: BLE001
            err = e
            time.sleep(1.5 * (i + 1))
    raise err


def resolve_isin(isin, cache):
    if isin in cache:
        return cache[isin]
    url = "https://query2.finance.yahoo.com/v1/finance/search?" + urllib.parse.urlencode({"q": isin, "quotesCount": 10, "newsCount": 0})
    quotes = get_json(url).get("quotes", [])
    syms = [q.get("symbol") for q in quotes if q.get("symbol")]
    pref = [s for s in syms if s.endswith(".DE")] or [s for s in syms if s.endswith(".F")] or syms
    sym = pref[0] if pref else None
    if sym:
        cache[isin] = sym
    return sym


def chart(symbol):
    """Kurs, Vortagesschluss, Währung, Zeit und bis zu 30 Tagesschlüsse."""
    url = f"https://query1.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(symbol)}?range=3mo&interval=1d"
    res = get_json(url)["chart"]["result"][0]
    meta = res["meta"]
    ts = res.get("timestamp") or []
    closes = (res.get("indicators", {}).get("quote") or [{}])[0].get("close") or []
    bars = [(datetime.fromtimestamp(t, timezone.utc).date().isoformat(), c) for t, c in zip(ts, closes) if c is not None]
    price = meta.get("regularMarketPrice")
    mtime = meta.get("regularMarketTime")
    mdate = datetime.fromtimestamp(mtime, timezone.utc).date().isoformat() if mtime else None
    prev = None
    if bars:
        # Letzter Balken = laufender oder heutiger Tag -> Vortag ist der vorletzte
        if mdate and bars[-1][0] == mdate and len(bars) >= 2:
            prev = bars[-2][1]
        elif bars[-1][0] != mdate:
            prev = bars[-1][1]
    if prev is None:
        prev = meta.get("previousClose")
    if price and bars and bars[-1][0] == mdate:
        bars[-1] = (mdate, price)  # laufender Kurs als heutiger Punkt
    elif price and mdate:
        bars.append((mdate, price))
    chg = round((price / prev - 1) * 100, 2) if price and prev else None
    return {
        "symbol": symbol,
        "price": round(price, 4 if price and price < 10 else 2) if price else None,
        "currency": meta.get("currency"),
        "changePct": chg,
        "time": mtime,
        "state": _state(meta),
        "points": [[d, round(v, 4 if v < 10 else 2)] for d, v in bars][-30:],
    }


def _state(meta):
    reg = (meta.get("currentTradingPeriod") or {}).get("regular") or {}
    now = time.time()
    if reg.get("start") and reg.get("end"):
        return "REGULAR" if reg["start"] <= now <= reg["end"] else "CLOSED"
    return meta.get("marketState")


def period_label(info, crypto=False):
    if not info.get("time"):
        return "live"
    t = datetime.fromtimestamp(info["time"], TZ_DE)
    if crypto:
        return f"live {t:%d.%m. %H:%M} Uhr (seit 0 Uhr UTC)"
    age_h = (datetime.now(timezone.utc).timestamp() - info["time"]) / 3600
    is_live = info.get("state") == "REGULAR" if info.get("state") else age_h <= 2
    return f"{'live' if is_live else 'Schluss'} {t:%d.%m. %H:%M} Uhr"


def src(symbol):
    return {"name": "Yahoo Finance (automatisch)", "url": f"https://finance.yahoo.com/quote/{urllib.parse.quote(symbol)}"}


def main(dry=False):
    data = json.loads(DATA.read_text(encoding="utf-8"))
    watch = json.loads(WATCH.read_text(encoding="utf-8"))
    cache = json.loads(CACHE.read_text(encoding="utf-8")) if CACHE.exists() else {}
    got, failed = {}, []

    def fetch(sym, label):
        if sym in got:
            return got[sym]
        try:
            got[sym] = chart(sym)
            return got[sym]
        except Exception as e:  # noqa: BLE001
            failed.append(f"{label} ({sym}): {type(e).__name__}")
            return None

    # Quotes
    quotes = data.setdefault("quotes", {})
    q_info = {}
    for key, cfg in watch["quotes"].items():
        sym = cfg.get("symbol")
        if not sym and cfg.get("isin"):
            try:
                sym = resolve_isin(cfg["isin"], cache)
            except Exception as e:  # noqa: BLE001
                failed.append(f"{key} (ISIN {cfg['isin']}): {type(e).__name__}")
        if not sym:
            failed.append(f"{key}: kein Kürzel")
            continue
        info = fetch(sym, key)
        if (not info or not info["price"]) and cfg.get("isin") and cfg.get("symbol"):
            try:
                alt = resolve_isin(cfg["isin"], cache)
            except Exception:  # noqa: BLE001
                alt = None
            if alt and alt != sym:
                info = fetch(alt, key)
        if not info or not info["price"]:
            continue
        q_info[key] = info
        q = quotes.setdefault(key, {"note": None})
        q.update(price=info["price"], currency=info["currency"], changePct=info["changePct"],
                 period=period_label(info, cfg.get("crypto")), source=src(info["symbol"]))
        q["name"] = cfg.get("name")
        q["theme"] = cfg.get("theme")
        q.setdefault("note", None)

    # Indizes
    for idx in data.get("indices", []):
        sym = watch["indices"].get(idx["name"])
        info = fetch(sym, idx["name"]) if sym else None
        if info and info["price"]:
            idx.update(value=info["price"], changePct=info["changePct"], source=src(sym))
            idx["period"] = period_label(info)

    # Krypto
    for c in data.get("crypto", []):
        sym = watch["crypto"].get(c["symbol"])
        info = fetch(sym, c["symbol"]) if sym else None
        if info and info["price"]:
            c.update(price=info["price"], currency="USD", changePct=info["changePct"],
                     period=period_label(info, True), source=src(sym))

    # ETFs
    for e in data.get("etfs", []):
        key = watch["etfs"].get(e.get("ticker"))
        info = q_info.get(key)
        if info:
            e.update(price=info["price"], currency=info["currency"], changePct=info["changePct"], source=src(info["symbol"]))

    # Kacheln
    idx_by = {i["name"]: i for i in data.get("indices", [])}
    for t in data.get("tiles", []):
        m = watch["tiles"].get(t["label"])
        if not m:
            continue
        if "index" in m and m["index"] in idx_by and idx_by[m["index"]].get("period"):
            i = idx_by[m["index"]]
            t.update(value=i["value"], changePct=i["changePct"], period=i["period"])
        elif "quote" in m and m["quote"] in q_info:
            i = q_info[m["quote"]]
            t.update(value=i["price"], currency=i["currency"], changePct=i["changePct"], period=quotes[m["quote"]]["period"])

    # Charts: Serien aus Tagesschlüssen neu aufbauen (max. 30 Punkte)
    charts = {c["name"]: c for c in data.get("charts", [])}
    for cfg in watch["charts"]:
        info = fetch(cfg["symbol"], cfg["name"])
        if not info or len(info["points"]) < 2:
            continue
        c = charts.get(cfg["name"])
        if not c:
            c = {"name": cfg["name"], "kind": cfg["kind"], "unit": cfg["unit"]}
            data.setdefault("charts", []).append(c)
            charts[cfg["name"]] = c
        c["source"] = src(cfg["symbol"])
        c["points"] = info["points"]

    ok = len(got)
    if ok == 0:
        print("Keine Quelle erreichbar – data.json bleibt unverändert.", file=sys.stderr)
        for f in failed:
            print("  ", f, file=sys.stderr)
        return 1

    now = datetime.now(TZ_DE)
    data["generatedAt"] = now.isoformat(timespec="seconds")
    data["liveUpdatedAt"] = now.isoformat(timespec="seconds")
    note = f"{LIVE_NOTE} automatisch stündlich aus Yahoo Finance, Stand {now:%d.%m.%Y %H:%M} Uhr; {ok} Kurse geladen" + (
        f", ohne Wert: {', '.join(f.split(' (')[0].split(':')[0] for f in failed)}." if failed else ".")
    notes = [n for n in data.get("notes", []) if not n.startswith(LIVE_NOTE)]
    data["notes"] = [note] + notes

    out = json.dumps(data, ensure_ascii=False, indent=2) + "\n"
    json.loads(out)
    if dry:
        print(note)
        return 0
    DATA.write_text(out, encoding="utf-8")
    CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(note)
    for f in failed:
        print("  fehlgeschlagen:", f)
    return 0


if __name__ == "__main__":
    sys.exit(main("--dry-run" in sys.argv))
