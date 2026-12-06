# Anleitung für den täglichen Daten-Agenten

Ziel: jeden Werktag `data.json` in diesem Repository mit dem Stand des letzten Handelstags aktualisieren.
Die Datei wird von einer privaten Expo-App gelesen. Format genau beibehalten (siehe aktuelle `data.json`).

## Regeln
- Nur Zahlen, die in einer Quelle stehen. Nichts schätzen oder erfinden. Fehlt ein Wert: `null`.
- Jede Angabe mit `source: { name, url }`.
- Texte auf Deutsch, kurz (1–2 Sätze), Zahlen im deutschen Format in Texten (z. B. „1.234,5“), in Zahlenfeldern als JSON-Zahl.
- Prognosen und Einschätzungen nur von benannten Analysten/Research-Häusern, mit Firma und Datum. Keine eigenen Kauf-/Verkaufsempfehlungen.
- Sparsam recherchieren: höchstens etwa 15 Websuchen pro Lauf.

## Felder, die jeden Tag aktualisiert werden
- `generatedAt`, `marketDate` (ISO), `marketDateLabel` (z. B. „Montag, 7. Dezember 2026“)
- `summary`: Schlagzeile + 3–4 Kernpunkte
- `tiles`: DAX, Euro Stoxx 50, S&P 500, Nasdaq, MSCI World (ETF IWDA, ISIN IE00B4L5Y983), FTSE All-World (ETF VWCE, IE00BK5BQT80), Bitcoin, Solana, XRP
- `indices`: DAX, MDAX, Euro Stoxx 50, FTSE 100, S&P 500, Nasdaq Composite, Dow Jones, Nikkei 225
- `movers.gainers` / `movers.losers`: zusammen mindestens 5–8 große Bewegungen aus DAX/Europa und USA, mit Grund
- `crypto`: BTC, ETH, SOL, XRP
- `etfs`: wichtige Welt-ETFs mit Kurs und Tagesveränderung
- `charts`: an jede Serie den neuen Schlusskurs `[Datum, Wert]` anhängen, höchstens 30 Punkte behalten (älteste zuerst entfernen)
- `quotes`: Kurs, Währung, Veränderung, Zeitraum, Notiz und Quelle für jede Kennung, die im Auftrag genannt wird (gleiche Schlüssel wie bisher)
- `news`: 12–15 marktrelevante Meldungen der letzten Tage, neueste zuerst; `topic` genau einer von: Quanten, Halbleiter, KI, Cybersecurity, Rüstung, Makro, Krypto, Energie, Geopolitik. Jedes Thema möglichst mit mindestens einer Meldung, Quanten und Cybersecurity immer. Je Meldung `impact` („Mögliche Auswirkung“), gern mit Bezug auf betroffene Aktien/ETFs. Ältere Meldungen (über 10 Tage) entfernen
- `experts`: 3–6 aktuelle Analystenstimmen
- `forecasts`: bestehende Einträge aktualisieren (Kurs, Konsens-Kursziel, neue Stimmen)
- `earnings`: Einträge aktualisieren, wenn neue Quartalszahlen erschienen sind; Werte mit Zahlen in den nächsten 2 Wochen ergänzen. Palo Alto (PANW) und den WisdomTree Cybersecurity ETF (WCBR, IE00BLPK3577) immer behalten. ETF-Einträge haben `type: "etf"` mit `facts`, `holdings`, `holdingsNote` statt Quartalszahlen; diese höchstens monatlich prüfen. `performance.ytd` für alle Einträge aktuell halten
- `calendar`: Termine der nächsten 3 Wochen mit `time`, `detail`, `why`; vergangene entfernen
- `notes`: kurze Hinweise auf Datenlücken

## Abschluss
JSON prüfen (`python3 -m json.tool data.json`), dann committen und auf `main` pushen.
