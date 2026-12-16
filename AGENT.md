# Anleitung für den täglichen Daten-Agenten

Ziel: jeden Werktag `data.json` in diesem Repository mit dem Stand des letzten Handelstags aktualisieren.
Die Datei wird von einer privaten Expo-App gelesen. Format genau beibehalten (siehe aktuelle `data.json`).

## Arbeitsteilung (ab 16.12.2026)
- **Zahlen kommen automatisch:** Die GitHub Action `.github/workflows/live.yml` führt jede Stunde `tools/live_update.py` aus. Sie aktualisiert `quotes` (Kurs, Währung, Veränderung, Zeitraum, Quelle), `indices`, `crypto`, `etfs`, `tiles`, `charts` und `generatedAt`/`liveUpdatedAt` aus Yahoo Finance. Keine Tokens nötig.
- **Neue Werte** werden nur in `tools/watchlist.json` eingetragen (Schlüssel, Name, Yahoo-Kürzel oder ISIN, Thema). Beim nächsten Lauf erscheinen sie automatisch in App und Handy-Seite.
- **Der Agent pflegt nur Texte:** `summary`, `movers` (mit Grund), `news`, `experts`, `forecasts`, `earnings`, `calendar`, `dossiers`, die `note` je Quote (ohne Kurszahlen, die veralten) und `notes`. Kursfelder nicht von Hand überschreiben.
- **Dossiers** (`dossiers`) sichern dauerhaftes Wissen je Thema (aktuell Quanten und humanoide Robotik) und fallen nicht unter die 10-Tage-Regel. Neue Einträge mit `date`, `text`, `source` oben ergänzen, `updated` setzen.
- Schwerpunkte zur Jahreswende: Quantencomputing und Forschung, humanoide Robotik (besonders Schweiz: EPFL/ETH-Spin-offs), Zinsentscheide und Jahresausblicke der Research-Häuser.
- Die Handy-Seite lädt `data.json` direkt von GitHub (raw) und lädt alle 10 Minuten neu; ein erneutes Veröffentlichen ist nur nötig, wenn sich das Layout ändert.

## Regeln
- Nur Zahlen, die in einer Quelle stehen. Nichts schätzen oder erfinden. Fehlt ein Wert: `null`.
- Jede Angabe mit `source: { name, url }`.
- Texte auf Deutsch, kurz (1–2 Sätze), Zahlen im deutschen Format in Texten (z. B. „1.234,5“), in Zahlenfeldern als JSON-Zahl.
- Prognosen und Einschätzungen nur von benannten Analysten/Research-Häusern, mit Firma und Datum. Keine eigenen Kauf-/Verkaufsempfehlungen.
- Sparsam recherchieren: höchstens etwa 15 Websuchen pro Lauf.

## Felder, die jeden Tag aktualisiert werden
- `generatedAt`, `marketDate` (ISO), `marketDateLabel` (z. B. „Montag, 7. Dezember 2026“)
- `summary`: Schlagzeile + 6–8 Kernpunkte (je 1–3 Sätze): Europa, Einzelwerte Europa, USA, Einzelwerte USA, Konjunkturdaten, Zinsen/Dollar/Rohstoffe, Quanten/Robotik, Ausblick auf die nächsten Tage
- Basis-Infos: `about` (und `chart` = Name der passenden Chart-Serie) bei `indices`, `tiles`, `etfs` und `crypto` sind feste Erklärtexte für die antippbaren Infoblätter; nur ergänzen, wenn neue Einträge dazukommen
- `tiles`: DAX, Euro Stoxx 50, S&P 500, Nasdaq, MSCI World (ETF IWDA, ISIN IE00B4L5Y983), FTSE All-World (ETF VWCE, IE00BK5BQT80), Bitcoin, Solana, XRP
- `indices`: DAX, MDAX, Euro Stoxx 50, FTSE 100, S&P 500, Nasdaq Composite, Dow Jones, Nikkei 225
- `movers.gainers` / `movers.losers`: zusammen mindestens 5–8 große Bewegungen aus DAX/Europa und USA, mit Grund
- `crypto`: BTC, ETH, SOL, XRP
- `etfs`, `charts`, `tiles`, `indices`, `crypto`: Zahlen kommen stündlich automatisch (siehe Arbeitsteilung); nur Texte (`note`) pflegen
- `quotes`: nur die `note` (1 Satz, was los ist) pflegen; Kurs, Veränderung, Zeitraum und Quelle setzt das Skript. Neue Werte über `tools/watchlist.json`
- `news`: 12–15 marktrelevante Meldungen der letzten Tage, neueste zuerst; `topic` genau einer von: Quanten, Forschung, Robotik, Halbleiter, KI, Cybersecurity, Rüstung, Makro, Krypto, Energie, Geopolitik. Jedes Thema möglichst mit mindestens einer Meldung, Quanten, Robotik und Cybersecurity immer. Je Meldung `impact` („Mögliche Auswirkung“), gern mit Bezug auf betroffene Aktien/ETFs. Ältere Meldungen (über 10 Tage) entfernen
- `experts`: 3–6 aktuelle Analystenstimmen
- `forecasts`: bestehende Einträge aktualisieren (Kurs, Konsens-Kursziel, neue Stimmen)
- `earnings`: Einträge aktualisieren, wenn neue Quartalszahlen erschienen sind; Werte mit Zahlen in den nächsten 2 Wochen ergänzen. Palo Alto (PANW) und den WisdomTree Cybersecurity ETF (WCBR, IE00BLPK3577) immer behalten. ETF-Einträge haben `type: "etf"` mit `facts`, `holdings`, `holdingsNote` statt Quartalszahlen; diese höchstens monatlich prüfen. `performance.ytd` für alle Einträge aktuell halten
- `calendar`: Termine der nächsten 3 Wochen mit `time`, `detail`, `why`; vergangene entfernen
- `notes`: kurze Hinweise auf Datenlücken

## Abschluss
JSON prüfen (`python3 -m json.tool data.json`), dann committen und auf `main` pushen.
