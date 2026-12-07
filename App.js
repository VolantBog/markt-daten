// Markt-Briefing – private Expo-App (läuft in Expo Go / Expo Snack)
// Liest jeden Morgen die Datei data.json. Solange DATA_URL leer ist,
// werden die eingebauten Startdaten unten verwendet.

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  Linking,
  RefreshControl,
  StatusBar,
  StyleSheet,
} from 'react-native';

// Hier später die Adresse der täglichen Datei eintragen, z. B.
// 'https://raw.githubusercontent.com/DEIN-NAME/markt-daten/main/data.json'
const DATA_URL = 'https://raw.githubusercontent.com/VolantBog/markt-daten/main/data.json';

// Dein Depot – bleibt nur in der App, landet nicht in der öffentlichen Datei.
// Neue Position: einfach eine Zeile kopieren und anpassen. "id" verknüpft mit den Tagesdaten.
const MY_DEPOT = [
  { group: 'ETF', name: 'Vanguard FTSE All-World (Acc)', isin: 'IE00BK5BQT80', id: 'FTSEAW' },
  { group: 'ETF', name: 'iShares Core MSCI World (Acc)', isin: 'IE00B4L5Y983', id: 'MSCIWORLD' },
  { group: 'ETF', name: 'iShares Core S&P 500 (Acc)', isin: 'IE00B5BMR087', id: 'SP500' },
  { group: 'ETF', name: 'Vanguard FTSE Global All Cap (Acc)', isin: 'IE000VAHT5T0', id: 'FTSEGAC' },
  { group: 'ETF', name: 'iShares Nasdaq 100 (Acc)', isin: 'IE00B53SZB19', id: 'NDX' },
  { group: 'Aktie', name: 'Nvidia', ticker: 'NVDA', id: 'NVDA' },
  { group: 'Aktie', name: 'Fit Group AG', isin: 'DE000A426PD9', id: 'FITGROUP' },
  { group: 'Aktie', name: 'Rheinmetall', ticker: 'RHM', id: 'RHM' },
  { group: 'Aktie', name: 'Apple', ticker: 'AAPL', id: 'AAPL' },
  { group: 'Aktie', name: 'Palantir Technologies', ticker: 'PLTR', id: 'PLTR' },
  { group: 'Aktie', name: 'DroneShield', ticker: 'DRO', id: 'DRO' },
  { group: 'Aktie', name: 'SpaceX', isin: 'US84615Q1031', id: 'SPACEX' },
  { group: 'Aktie', name: 'Super Micro Computer', ticker: 'SMCI', id: 'SMCI' },
  { group: 'Rohstoff', name: 'WisdomTree Physical Silver', isin: 'JE00B1VS3333', id: 'SILVER' },
  { group: 'Krypto', name: 'Bitcoin', ticker: 'BTC', id: 'BTC' },
  { group: 'Krypto', name: 'XRP', ticker: 'XRP', id: 'XRP' },
  { group: 'Krypto', name: 'Solana', ticker: 'SOL', id: 'SOL' },
];

const C = {
  bg: '#0A0E16',
  card: '#121927',
  cardAlt: '#0F1522',
  border: '#1E2738',
  text: '#E8EDF6',
  sub: '#8C97AB',
  faint: '#5C677B',
  up: '#34D399',
  upBg: 'rgba(52,211,153,0.12)',
  down: '#F87171',
  downBg: 'rgba(248,113,113,0.12)',
  stock: '#A78BFA',
  etf: '#60A5FA',
  crypto: '#FB923C',
  index: '#2DD4BF',
  gold: '#FACC15',
  pink: '#F472B6',
};

const TOPIC_COLOR = {
  Quanten: '#22D3EE',
  Halbleiter: C.gold,
  KI: C.stock,
  Makro: '#94A3B8',
  Krypto: C.crypto,
  Energie: '#4ADE80',
  Geopolitik: C.pink,
};

const REGION_FLAG = { DE: '🇩🇪', EU: '🇪🇺', US: '🇺🇸', UK: '🇬🇧', JP: '🇯🇵', CN: '🇨🇳', FR: '🇫🇷', NL: '🇳🇱' };

const KIND_COLOR = {
  index: C.etf,
  etf: C.etf,
  msci: C.index,
  ftse: C.pink,
  crypto: C.crypto,
  stock: C.stock,
};

const TABS = [
  { key: 'home', label: 'Überblick', icon: '◉' },
  { key: 'depot', label: 'Depot', icon: '◈' },
  { key: 'movers', label: 'Mover', icon: '⇅' },
  { key: 'markets', label: 'Märkte', icon: '▤' },
  { key: 'earnings', label: 'Zahlen', icon: '◧' },
  { key: 'charts', label: 'Charts', icon: '⟋' },
  { key: 'forecast', label: 'Prognose', icon: '✦' },
  { key: 'news', label: 'News', icon: '☰' },
];

// ---------- Hilfsfunktionen ----------

function fmtNum(n, dec = 2) {
  if (n === null || n === undefined || isNaN(n)) return '–';
  const neg = n < 0;
  const fixed = Math.abs(n).toFixed(dec);
  const [int, frac] = fixed.split('.');
  const withDots = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (neg ? '−' : '') + withDots + (frac ? ',' + frac : '');
}

function fmtPct(p) {
  if (p === null || p === undefined || isNaN(p)) return '–';
  const sign = p > 0 ? '+' : p < 0 ? '−' : '±';
  return sign + fmtNum(Math.abs(p), 2) + ' %';
}

function fmtPrice(v, cur) {
  if (v === null || v === undefined) return null;
  const sym = cur === 'USD' ? ' $' : cur === 'EUR' ? ' €' : cur ? ' ' + cur : '';
  return fmtNum(v, v >= 1000 ? 0 : 2) + sym;
}

function fmtDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}.${m}.${y}`;
}

function openUrl(url) {
  if (url) Linking.openURL(url).catch(() => {});
}

// ---------- Bausteine ----------

function Pct({ value, big }) {
  const up = value > 0;
  const down = value < 0;
  return (
    <View
      style={[
        s.pct,
        big && s.pctBig,
        { backgroundColor: up ? C.upBg : down ? C.downBg : 'rgba(140,151,171,0.12)' },
      ]}
    >
      <Text style={[s.pctText, big && s.pctTextBig, { color: up ? C.up : down ? C.down : C.sub }]}>
        {fmtPct(value)}
      </Text>
    </View>
  );
}

function Card({ children, accent, style }) {
  return (
    <View style={[s.card, style]}>
      {accent ? <View style={[s.cardAccent, { backgroundColor: accent }]} /> : null}
      {children}
    </View>
  );
}

function Section({ title, color, right }) {
  return (
    <View style={s.sectionRow}>
      <View style={[s.sectionDot, { backgroundColor: color || C.sub }]} />
      <Text style={s.sectionTitle}>{title}</Text>
      {right ? <Text style={s.sectionRight}>{right}</Text> : null}
    </View>
  );
}

function Source({ source }) {
  if (!source) return null;
  return (
    <TouchableOpacity onPress={() => openUrl(source.url)} hitSlop={8}>
      <Text style={s.source}>Quelle: {source.name} ↗</Text>
    </TouchableOpacity>
  );
}

function Chip({ label, color }) {
  return (
    <View style={[s.chip, { borderColor: color, backgroundColor: color + '1A' }]}>
      <Text style={[s.chipText, { color }]}>{label}</Text>
    </View>
  );
}

function Empty({ text }) {
  return (
    <Card>
      <Text style={s.emptyText}>{text}</Text>
    </Card>
  );
}

function MoverRow({ m, color }) {
  const price = fmtPrice(m.price, m.currency);
  return (
    <Card accent={color}>
      <View style={s.rowBetween}>
        <View style={{ flex: 1, paddingRight: 10 }}>
          <Text style={s.itemTitle}>
            {REGION_FLAG[m.region] || ''} {m.name}
          </Text>
          <Text style={s.itemSub}>
            {m.ticker}
            {price ? '  ·  ' + price : ''}
            {m.tradeRepublic === true ? '  ·  Trade Republic ✓' : ''}
          </Text>
        </View>
        <Pct value={m.changePct} />
      </View>
      {m.reason ? <Text style={s.body}>{m.reason}</Text> : null}
      <Source source={m.source} />
    </Card>
  );
}

// ---------- Seiten ----------

function Tile({ t }) {
  const col = KIND_COLOR[t.kind] || C.sub;
  const val = t.currency ? fmtPrice(t.value, t.currency) : fmtNum(t.value, t.value >= 1000 ? 0 : 2);
  return (
    <View style={[s.tile, { borderColor: col + '55' }]}>
      <View style={s.rowBetween}>
        <Text style={s.tileLabel} numberOfLines={1}>
          {REGION_FLAG[t.region] ? REGION_FLAG[t.region] + ' ' : ''}
          {t.label}
        </Text>
        <View style={[s.kindDot, { backgroundColor: col }]} />
      </View>
      <Text style={s.tileValue} numberOfLines={1} adjustsFontSizeToFit>
        {val}
      </Text>
      <Pct value={t.changePct} />
      {t.period ? <Text style={s.tileHint}>{t.period}</Text> : null}
    </View>
  );
}

function CalendarCard({ items }) {
  const [open, setOpen] = useState(null);
  return (
    <Card>
      {items.map((c, i) => {
        const isOpen = open === i;
        return (
          <TouchableOpacity key={i} onPress={() => setOpen(isOpen ? null : i)} activeOpacity={0.7}>
            <View style={[s.calRow, i > 0 && s.calBorder]}>
              <View style={s.rowBetween}>
                <View style={{ width: 92 }}>
                  <Text style={s.calDate}>{fmtDate(c.date)}</Text>
                  {c.time ? <Text style={s.calTime}>{c.time} Uhr</Text> : null}
                </View>
                <Text style={s.calEvent}>{c.event}</Text>
                <Text style={s.calChevron}>{isOpen ? '−' : '+'}</Text>
              </View>
              {isOpen ? (
                <View style={s.calDetail}>
                  {c.detail ? <Text style={s.body}>{c.detail}</Text> : null}
                  {c.why ? (
                    <View style={s.impact}>
                      <Text style={s.impactLabel}>Warum wichtig</Text>
                      <Text style={s.impactText}>{c.why}</Text>
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>
          </TouchableOpacity>
        );
      })}
    </Card>
  );
}

function HomeTab({ data }) {
  const all = [...(data.movers?.gainers || []), ...(data.movers?.losers || [])];
  const top = all.sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct)).slice(0, 5);
  const tiles =
    data.tiles ||
    (data.indices || []).map((i) => ({ label: i.name, kind: 'index', region: i.region, value: i.value, changePct: i.changePct }));

  return (
    <>
      <Card style={s.hero}>
        <Text style={s.heroKicker}>MORGENBRIEFING</Text>
        <Text style={s.heroTitle}>{data.summary?.headline}</Text>
        {(data.summary?.bullets || []).map((b, i) => (
          <View key={i} style={s.bulletRow}>
            <Text style={s.bulletDot}>•</Text>
            <Text style={s.bulletText}>{b}</Text>
          </View>
        ))}
      </Card>

      <Section title="Märkte auf einen Blick" color={C.index} right={data.marketDateLabel} />
      <View style={s.grid}>
        {tiles.map((t) => (
          <Tile key={t.label} t={t} />
        ))}
      </View>
      <View style={s.legend}>
        {[
          ['Index', C.etf],
          ['MSCI', C.index],
          ['FTSE', C.pink],
          ['Krypto', C.crypto],
        ].map(([l, c]) => (
          <View key={l} style={s.legendItem}>
            <View style={[s.kindDot, { backgroundColor: c }]} />
            <Text style={s.legendText}>{l}</Text>
          </View>
        ))}
      </View>

      <Section title="Top 5 Bewegungen" color={C.stock} />
      {top.length ? (
        top.map((m) => <MoverRow key={m.ticker} m={m} color={m.changePct >= 0 ? C.up : C.down} />)
      ) : (
        <Empty text="Keine Daten." />
      )}

      {data.calendar?.length ? (
        <>
          <Section title="Termine" color={C.gold} right="Antippen für Details" />
          <CalendarCard items={data.calendar} />
        </>
      ) : null}
    </>
  );
}

function MoversTab({ data }) {
  const [region, setRegion] = useState('Alle');
  const filt = (arr) =>
    (arr || [])
      .filter((m) => region === 'Alle' || (region === 'Europa' ? m.region !== 'US' : m.region === 'US'))
      .sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct));
  const gainers = filt(data.movers?.gainers);
  const losers = filt(data.movers?.losers);
  return (
    <>
      <View style={s.segment}>
        {['Alle', 'Europa', 'USA'].map((r) => (
          <TouchableOpacity key={r} onPress={() => setRegion(r)} style={[s.segBtn, region === r && s.segBtnOn]}>
            <Text style={[s.segText, region === r && s.segTextOn]}>{r}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Section title="Gewinner" color={C.up} right={data.marketDateLabel} />
      {gainers.length ? gainers.map((m) => <MoverRow key={m.ticker} m={m} color={C.up} />) : <Empty text="Keine Gewinner in dieser Auswahl." />}
      <Section title="Verlierer" color={C.down} />
      {losers.length ? losers.map((m) => <MoverRow key={m.ticker} m={m} color={C.down} />) : <Empty text="Keine Verlierer in dieser Auswahl." />}
    </>
  );
}

function MarketsTab({ data }) {
  return (
    <>
      <Section title="Indizes" color={C.index} right={data.marketDateLabel} />
      {(data.indices || []).map((i) => (
        <Card key={i.name} accent={C.index}>
          <View style={s.rowBetween}>
            <View>
              <Text style={s.itemTitle}>
                {REGION_FLAG[i.region] || ''} {i.name}
              </Text>
              <Text style={s.itemSub}>{fmtNum(i.value, 2)} Pkt.</Text>
            </View>
            <Pct value={i.changePct} />
          </View>
        </Card>
      ))}
      <Section title="ETFs" color={C.etf} />
      {(data.etfs || []).length ? (
        data.etfs.map((e) => (
          <Card key={e.ticker || e.name} accent={e.color || C.etf}>
            <View style={s.rowBetween}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={s.itemTitle}>{e.name}</Text>
                <Text style={s.itemSub}>
                  {e.ticker}
                  {e.category ? '  ·  ' + e.category : ''}
                  {e.price ? '  ·  ' + fmtPrice(e.price, e.currency) : ''}
                </Text>
              </View>
              <Pct value={e.changePct} />
            </View>
            {e.note ? <Text style={s.body}>{e.note}</Text> : null}
            <Source source={e.source} />
          </Card>
        ))
      ) : (
        <Empty text="ETF-Kurse kommen mit dem ersten täglichen Agentenlauf." />
      )}
      <CryptoTab data={data} />
    </>
  );
}

// ---------- Mein Depot ----------

const GROUP_COLOR = { ETF: C.etf, Aktie: C.stock, Krypto: C.crypto, Rohstoff: '#CBD5E1' };
const GROUP_TITLE = { ETF: 'ETFs', Aktie: 'Einzelaktien', Rohstoff: 'Rohstoffe', Krypto: 'Krypto' };

function depotExtras(p, data) {
  const out = [];
  const t = p.ticker;
  if (t) {
    const e = (data.earnings || []).find((x) => x.ticker === t);
    if (e) out.push('Zahlen ' + e.quarter + ': ' + (e.chips || []).map((c) => c.label).join(', ') + ' · nächster Bericht ' + e.nextReport);
    const f = (data.forecasts || []).find((x) => x.ticker === t);
    if (f && f.target?.avg) out.push('Ø-Kursziel der Analysten: ' + fmtPrice(f.target.avg, f.currency));
  }
  return out;
}

function DepotRow({ p, data }) {
  const info = ((data.quotes || data.depotInfo) || {})[p.id] || {};
  const col = GROUP_COLOR[p.group] || C.sub;
  const extras = depotExtras(p, data);
  const price = fmtPrice(info.price, info.currency);
  const hasData = info.changePct != null || price || info.note;
  return (
    <Card accent={col}>
      <View style={s.rowBetween}>
        <View style={{ flex: 1, paddingRight: 10 }}>
          <Text style={s.itemTitle}>{p.name}</Text>
          <Text style={s.itemSub}>
            {p.ticker || p.isin || p.group}
            {price ? '  ·  ' + price : ''}
            {info.period ? '  ·  ' + info.period : ''}
          </Text>
        </View>
        {info.changePct != null ? <Pct value={info.changePct} /> : null}
      </View>
      {p.isin && p.ticker ? <Text style={s.tileHint}>ISIN {p.isin}</Text> : null}
      {info.note ? <Text style={s.body}>{info.note}</Text> : null}
      {extras.map((x, i) => (
        <Text key={i} style={s.depotExtra}>
          ◦ {x}
        </Text>
      ))}
      {!hasData ? <Text style={s.depotEmpty}>Noch keine Tagesdaten – kommen mit dem Agenten.</Text> : null}
      <Source source={info.source} />
    </Card>
  );
}

function DepotTab({ data }) {
  const infos = (data.quotes || data.depotInfo) || {};
  const withChange = MY_DEPOT.filter((p) => infos[p.id]?.changePct != null);
  const up = withChange.filter((p) => infos[p.id].changePct > 0).length;
  const down = withChange.filter((p) => infos[p.id].changePct < 0).length;
  const groups = ['ETF', 'Aktie', 'Rohstoff', 'Krypto'];
  return (
    <>
      <Card style={s.hero}>
        <Text style={s.heroKicker}>MEIN DEPOT</Text>
        <Text style={s.heroTitle}>{MY_DEPOT.length} Positionen</Text>
        <View style={s.depotStats}>
          {groups.map((g) => (
            <View key={g} style={s.depotStat}>
              <Text style={[s.depotStatNum, { color: GROUP_COLOR[g] }]}>{MY_DEPOT.filter((p) => p.group === g).length}</Text>
              <Text style={s.depotStatLabel}>{GROUP_TITLE[g]}</Text>
            </View>
          ))}
        </View>
        <Text style={s.bulletText}>
          Mit Tagesdaten: {withChange.length} · im Plus <Text style={{ color: C.up }}>{up}</Text> · im Minus{' '}
          <Text style={{ color: C.down }}>{down}</Text>
        </Text>
      </Card>
      {groups.map((g) => {
        const list = MY_DEPOT.filter((p) => p.group === g);
        if (!list.length) return null;
        return (
          <View key={g}>
            <Section title={GROUP_TITLE[g]} color={GROUP_COLOR[g]} right={list.length + ''} />
            {list.map((p) => (
              <DepotRow key={p.id} p={p} data={data} />
            ))}
          </View>
        );
      })}
      <Text style={s.note}>Nur Namen, keine Stückzahlen oder Beträge. Prozentwerte gelten für den genannten Zeitraum.</Text>
    </>
  );
}

// ---------- Finanzzahlen ----------

const TONE = {
  up: { fg: C.up, bg: 'rgba(52,211,153,0.12)', border: 'rgba(52,211,153,0.45)' },
  down: { fg: C.down, bg: 'rgba(248,113,113,0.12)', border: 'rgba(248,113,113,0.45)' },
  neutral: { fg: '#C9D2E3', bg: 'rgba(140,151,171,0.12)', border: 'rgba(140,151,171,0.35)' },
};

const VERDICT = {
  beat: { label: 'Übertroffen', tone: 'up' },
  miss: { label: 'Verfehlt', tone: 'down' },
  inline: { label: 'Im Rahmen', tone: 'neutral' },
  growth: { label: 'Wachstum', tone: 'up' },
};

function Pill({ label, tone }) {
  const t = TONE[tone] || TONE.neutral;
  return (
    <View style={[s.pill, { backgroundColor: t.bg, borderColor: t.border }]}>
      <Text style={[s.pillText, { color: t.fg }]}>{label}</Text>
    </View>
  );
}

function MetricBox({ m, outlook }) {
  if (!m) return <View style={s.metricBox} />;
  const v = VERDICT[m.verdict];
  return (
    <View style={s.metricBox}>
      <Text style={s.metricLabel}>{m.label}</Text>
      <Text style={s.metricValue}>{m.value}</Text>
      <Text style={s.metricCompare}>{outlook ? m.consensus : m.compare}</Text>
      {v ? (
        <View style={{ marginTop: 8 }}>
          <Pill label={v.label} tone={v.tone} />
        </View>
      ) : null}
    </View>
  );
}

function SubHead({ children }) {
  return <Text style={s.subHead}>{children}</Text>;
}

function QuarterBars({ history, unit }) {
  const max = Math.max(...history.map((h) => h.revenue || 0)) || 1;
  return (
    <View style={s.barsRow}>
      {history.map((h, i) => {
        const last = i === history.length - 1;
        return (
          <View key={h.q} style={s.barCol}>
            <Text style={s.barValue}>{fmtNum(h.revenue, h.revenue >= 100 ? 0 : h.revenue >= 10 ? 1 : 2)}</Text>
            <View style={s.barTrack}>
              <View
                style={[
                  s.barFill,
                  { height: Math.max(6, (h.revenue / max) * 100) + '%', backgroundColor: last ? C.etf : '#2B3A57' },
                ]}
              />
            </View>
            <Text style={s.barLabel}>{h.q}</Text>
            {h.eps != null ? <Text style={s.barEps}>EPS {fmtNum(h.eps, 2)}</Text> : <Text style={s.barEps}> </Text>}
          </View>
        );
      })}
    </View>
  );
}

function EarningsCard({ e, open, onToggle }) {
  return (
    <View style={s.earnCard}>
      <TouchableOpacity onPress={onToggle} activeOpacity={0.8} style={s.earnHead}>
        <View style={[s.logo, { backgroundColor: e.logo?.color || C.stock }]}>
          <Text style={s.logoText}>{e.logo?.text || e.ticker.slice(0, 2)}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.earnName}>{e.name}</Text>
          <Text style={s.earnMeta}>
            {e.ticker} · {e.quarter} vom {fmtDate(e.reportDate)}
          </Text>
          <View style={s.pillRow}>
            {(e.chips || []).map((c) => (
              <Pill key={c.label} label={c.label} tone={c.tone} />
            ))}
          </View>
        </View>
        <Text style={s.earnToggle}>{open ? '−' : '+'}</Text>
      </TouchableOpacity>

      {open ? (
        <View style={{ paddingTop: 6 }}>
          <SubHead>Letzte Zahlen</SubHead>
          <View style={s.metricRow}>
            <MetricBox m={e.last?.revenue} />
            <MetricBox m={e.last?.eps} />
          </View>
          {e.reaction ? (
            <Text style={s.reaction}>
              Reaktion der Aktie:{' '}
              <Text style={{ color: e.reaction.pct >= 0 ? C.up : C.down, fontWeight: '700' }}>
                {fmtPct(e.reaction.pct)} {e.reaction.label}
              </Text>
            </Text>
          ) : null}

          <SubHead>Ausblick für die nächsten Zahlen</SubHead>
          <View style={s.metricRow}>
            <MetricBox m={e.outlook?.revenue} outlook />
            <MetricBox m={e.outlook?.eps} outlook />
          </View>
          <Text style={s.reaction}>
            Nächster Bericht: <Text style={{ color: C.text, fontWeight: '700' }}>{e.nextReport}</Text>
          </Text>

          {(e.history || []).length ? (
            <>
              <SubHead>Umsatz der letzten Quartale ({e.historyUnit})</SubHead>
              <QuarterBars history={e.history} unit={e.historyUnit} />
              {e.historyNote ? <Text style={s.tileHint}>{e.historyNote}</Text> : null}
            </>
          ) : null}

          {e.performance ? (
            <>
              <SubHead>Wertentwicklung</SubHead>
              <View style={s.perfRow}>
                <View style={{ flex: 1 }}>
                  <Text style={s.metricLabel}>Seit Jahresbeginn 2026</Text>
                  <Text style={s.tileHint}>{e.performance.ytdNote}</Text>
                </View>
                <Pct value={e.performance.ytd} big />
              </View>
              {e.performance.consensus ? <Text style={s.reaction}>Analysten: {e.performance.consensus}</Text> : null}
            </>
          ) : null}

          <SubHead>Über die Aktie</SubHead>
          <Text style={s.bodyTight}>{e.about}</Text>
          <Text style={s.tileHint}>
            {e.sector} · {e.exchange}
          </Text>

          {(e.pros || []).length ? (
            <>
              <Text style={[s.proHead, { color: C.up }]}>Spricht dafür</Text>
              {e.pros.map((p, i) => (
                <View key={i} style={s.bulletRow}>
                  <Text style={s.bulletDotPlain}>•</Text>
                  <Text style={s.bulletText}>{p}</Text>
                </View>
              ))}
            </>
          ) : null}
          {(e.cons || []).length ? (
            <>
              <Text style={[s.proHead, { color: C.down }]}>Risiken</Text>
              {e.cons.map((p, i) => (
                <View key={i} style={s.bulletRow}>
                  <Text style={s.bulletDotPlain}>•</Text>
                  <Text style={s.bulletText}>{p}</Text>
                </View>
              ))}
            </>
          ) : null}

          <View style={{ marginTop: 6 }}>
            {(e.sources || []).map((src) => (
              <Source key={src.url} source={src} />
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

function EarningsTab({ data }) {
  const list = data.earnings || [];
  const [open, setOpen] = useState(list[0]?.ticker || null);
  return (
    <>
      <View style={s.disclaimer}>
        <Text style={s.disclaimerTitle}>Keine Anlageberatung</Text>
        <Text style={s.disclaimerText}>
          Quartalszahlen aus Unternehmensmitteilungen, Erwartungen und Einschätzungen von Analysten mit Quelle. Keine
          Empfehlung zum Kauf oder Verkauf.
        </Text>
      </View>
      <Section title="Finanzzahlen" color={C.etf} right={list.length + ' Aktien'} />
      {list.length ? (
        list.map((e) => (
          <EarningsCard key={e.ticker} e={e} open={open === e.ticker} onToggle={() => setOpen(open === e.ticker ? null : e.ticker)} />
        ))
      ) : (
        <Empty text="Finanzzahlen kommen mit dem täglichen Agenten." />
      )}
    </>
  );
}

function CryptoTab({ data }) {
  return (
    <>
      <Section title="Kryptowährungen" color={C.crypto} />
      {(data.crypto || []).map((c) => (
        <Card key={c.symbol} accent={C.crypto}>
          <View style={s.rowBetween}>
            <View>
              <Text style={s.itemTitle}>{c.name}</Text>
              <Text style={s.itemSub}>
                {c.symbol}  ·  {fmtPrice(c.price, c.currency)}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Pct value={c.changePct} />
              {c.period ? <Text style={s.tileHint}>{c.period}</Text> : null}
            </View>
          </View>
          {c.note ? <Text style={s.body}>{c.note}</Text> : null}
          <Source source={c.source} />
        </Card>
      ))}
    </>
  );
}

function ExpertsList({ data }) {
  const stanceInfo = {
    bullish: { label: 'positiv', color: C.up },
    bearish: { label: 'negativ', color: C.down },
    neutral: { label: 'neutral', color: C.sub },
  };
  return (
    <>
      {(data.experts || []).map((e, i) => {
        const st = stanceInfo[e.stance] || stanceInfo.neutral;
        return (
          <Card key={i} accent={st.color}>
            <View style={s.rowBetween}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={s.itemTitle}>{e.name}</Text>
                <Text style={s.itemSub}>
                  {e.firm}  ·  {fmtDate(e.date)}
                </Text>
              </View>
              <Chip label={st.label} color={st.color} />
            </View>
            <Text style={s.expertTopic}>{e.topic}</Text>
            <Text style={s.body}>{e.view}</Text>
            <Source source={e.source} />
          </Card>
        );
      })}
    </>
  );
}

// ---------- Charts ----------

function LineChart({ points, color, height = 130, unit }) {
  const [w, setW] = useState(0);
  const vals = points.map((p) => p[1]);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const pad = 10;
  const h = height;
  const span = max - min || 1;
  const xy = points.map((p, i) => ({
    x: points.length > 1 ? pad + (i * (w - 2 * pad)) / (points.length - 1) : w / 2,
    y: pad + (1 - (p[1] - min) / span) * (h - 2 * pad),
  }));
  return (
    <View>
      <View style={{ height: h }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {[0, 0.5, 1].map((g) => (
          <View key={g} style={[s.gridLine, { top: pad + g * (h - 2 * pad) }]} />
        ))}
        {w > 0 &&
          xy.slice(1).map((b, i) => {
            const a = xy[i];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const len = Math.sqrt(dx * dx + dy * dy);
            const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
            return (
              <View
                key={i}
                style={{
                  position: 'absolute',
                  left: (a.x + b.x) / 2 - len / 2,
                  top: (a.y + b.y) / 2 - 1.25,
                  width: len,
                  height: 2.5,
                  borderRadius: 2,
                  backgroundColor: color,
                  transform: [{ rotate: ang + 'deg' }],
                }}
              />
            );
          })}
        {w > 0 &&
          xy.map((p, i) => (
            <View
              key={'d' + i}
              style={[
                s.chartDot,
                { left: p.x - 4, top: p.y - 4, borderColor: color },
                i === xy.length - 1 && { backgroundColor: color },
              ]}
            />
          ))}
      </View>
      <View style={[s.rowBetween, { marginTop: 6 }]}>
        <Text style={s.axis}>{fmtDate(points[0][0]).slice(0, 6)}</Text>
        <Text style={s.axis}>
          Spanne {fmtNum(min, min >= 1000 ? 0 : 2)} – {fmtNum(max, max >= 1000 ? 0 : 2)} {unit}
        </Text>
        <Text style={s.axis}>{fmtDate(points[points.length - 1][0]).slice(0, 6)}</Text>
      </View>
    </View>
  );
}

function ChartsTab({ data }) {
  const charts = data.charts || [];
  if (!charts.length) return <Empty text="Kursverläufe kommen mit dem täglichen Agenten." />;
  return (
    <>
      <Section title="Kursverläufe" color={C.etf} right="Schlusskurse" />
      {charts.map((c) => {
        const pts = c.points || [];
        const first = pts[0]?.[1];
        const last = pts[pts.length - 1]?.[1];
        const chg = first ? ((last - first) / first) * 100 : null;
        const col = chg >= 0 ? C.up : C.down;
        return (
          <Card key={c.name} accent={KIND_COLOR[c.kind] || C.sub}>
            <View style={[s.rowBetween, { marginBottom: 10 }]}>
              <View>
                <Text style={s.itemTitle}>{c.name}</Text>
                <Text style={s.itemSub}>
                  {fmtNum(last, last >= 1000 ? 0 : 2)} {c.unit}  ·  {pts.length} Handelstage
                </Text>
              </View>
              <Pct value={chg} />
            </View>
            {pts.length > 1 ? <LineChart points={pts} color={col} unit={c.unit} /> : <Text style={s.emptyText}>Zu wenig Daten.</Text>}
            <Source source={c.source} />
          </Card>
        );
      })}
      <Text style={s.note}>Die Verläufe werden jeden Morgen um einen Tag länger.</Text>
    </>
  );
}

// ---------- Prognosen ----------

function RangeBar({ target, price, currency }) {
  const { low, avg, high } = target || {};
  const lo = Math.min(...[low, avg, high, price].filter((v) => v != null));
  const hi = Math.max(...[low, avg, high, price].filter((v) => v != null));
  const pos = (v) => (hi === lo ? 50 : ((v - lo) / (hi - lo)) * 100);
  return (
    <View style={{ marginTop: 14 }}>
      <View style={s.rangeTrack}>
        {low != null && high != null ? (
          <View style={[s.rangeFill, { left: pos(low) + '%', width: pos(high) - pos(low) + '%' }]} />
        ) : null}
        {avg != null ? <View style={[s.rangeMark, { left: pos(avg) + '%', backgroundColor: C.etf }]} /> : null}
        {price != null ? <View style={[s.rangeMark, s.rangePrice, { left: pos(price) + '%' }]} /> : null}
      </View>
      <View style={[s.rowBetween, { marginTop: 8 }]}>
        <Text style={s.axis}>Tief {low != null ? fmtPrice(low, currency) : '–'}</Text>
        <Text style={[s.axis, { color: C.etf }]}>Ø {avg != null ? fmtPrice(avg, currency) : '–'}</Text>
        <Text style={s.axis}>Hoch {high != null ? fmtPrice(high, currency) : '–'}</Text>
      </View>
      <View style={[s.legend, { marginTop: 6, justifyContent: 'flex-start' }]}>
        <View style={s.legendItem}>
          <View style={[s.kindDot, { backgroundColor: C.text }]} />
          <Text style={s.legendText}>Aktueller Kurs</Text>
        </View>
        <View style={s.legendItem}>
          <View style={[s.kindDot, { backgroundColor: C.etf }]} />
          <Text style={s.legendText}>Ø Kursziel</Text>
        </View>
      </View>
    </View>
  );
}

function ForecastTab({ data }) {
  return (
    <>
      <View style={s.disclaimer}>
        <Text style={s.disclaimerTitle}>Keine Anlageberatung</Text>
        <Text style={s.disclaimerText}>
          Kursziele und Einschätzungen stammen von Analysten und Research-Häusern und sind mit Quelle angegeben. Sie
          sind keine Empfehlung zum Kauf oder Verkauf und können falsch sein.
        </Text>
      </View>

      <Section title="Aktien im Fokus" color={C.stock} right="12-Monats-Kursziele" />
      {(data.forecasts || []).map((f) => {
        const up = f.price && f.target?.avg ? ((f.target.avg - f.price) / f.price) * 100 : null;
        return (
          <Card key={f.ticker} accent={C.stock}>
            <View style={s.rowBetween}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={s.itemTitle}>{f.name}</Text>
                <Text style={s.itemSub}>
                  {f.ticker}
                  {f.price ? '  ·  ' + fmtPrice(f.price, f.currency) + ' (' + fmtDate(f.priceDate).slice(0, 6) + ')' : ''}
                </Text>
              </View>
              {up != null ? (
                <View style={{ alignItems: 'flex-end' }}>
                  <Pct value={up} />
                  <Text style={s.tileHint}>bis Ø-Ziel</Text>
                </View>
              ) : null}
            </View>
            <Text style={s.expertTopic}>
              {f.rating}
              {f.analysts ? '  ·  ' + f.analysts + ' Analysten' : ''}
            </Text>
            <RangeBar target={f.target} price={f.price} currency={f.currency} />

            {(f.chances || []).length ? (
              <View style={[s.impact, { borderLeftWidth: 3, borderLeftColor: C.up }]}>
                <Text style={[s.impactLabel, { color: C.up }]}>Chancen</Text>
                {f.chances.map((c, i) => (
                  <Text key={i} style={s.impactText}>
                    • {c}
                  </Text>
                ))}
              </View>
            ) : null}
            {(f.risks || []).length ? (
              <View style={[s.impact, { borderLeftWidth: 3, borderLeftColor: C.down }]}>
                <Text style={[s.impactLabel, { color: C.down }]}>Risiken – was den Kurs drücken kann</Text>
                {f.risks.map((c, i) => (
                  <Text key={i} style={s.impactText}>
                    • {c}
                  </Text>
                ))}
              </View>
            ) : null}

            {(f.voices || []).length ? (
              <View style={{ marginTop: 10 }}>
                {f.voices.map((v, i) => (
                  <View key={i} style={[s.rowBetween, s.voiceRow]}>
                    <Text style={s.voiceFirm} numberOfLines={1}>
                      {v.firm}
                      {v.analyst ? ' · ' + v.analyst : ''}
                    </Text>
                    <Text style={s.voiceTarget}>
                      {v.rating ? v.rating + '  ' : ''}
                      {v.target ? fmtPrice(v.target, f.currency) : ''}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
            {f.note ? <Text style={s.tileHint}>{f.note}</Text> : null}
            <Source source={f.source} />
          </Card>
        );
      })}

      <Section title="Stimmen zum Markt" color={C.gold} />
      <ExpertsList data={data} />
    </>
  );
}

function NewsTab({ data }) {
  const topics = useMemo(() => ['Alle', ...new Set((data.news || []).map((n) => n.topic))], [data]);
  const [topic, setTopic] = useState('Alle');
  const list = (data.news || []).filter((n) => topic === 'Alle' || n.topic === topic);
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 6 }}>
        {topics.map((t) => {
          const col = TOPIC_COLOR[t] || C.sub;
          const on = topic === t;
          return (
            <TouchableOpacity
              key={t}
              onPress={() => setTopic(t)}
              style={[s.filter, on && { backgroundColor: col + '26', borderColor: col }]}
            >
              <Text style={[s.filterText, on && { color: col }]}>{t}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
      {list.map((n, i) => {
        const col = TOPIC_COLOR[n.topic] || C.sub;
        return (
          <Card key={i} accent={col}>
            <View style={s.rowBetween}>
              <Chip label={n.topic} color={col} />
              <Text style={s.itemSub}>{fmtDate(n.date)}</Text>
            </View>
            <Text style={[s.itemTitle, { marginTop: 8 }]}>{n.title}</Text>
            <Text style={s.body}>{n.summary}</Text>
            {n.impact ? (
              <View style={s.impact}>
                <Text style={s.impactLabel}>Mögliche Auswirkung</Text>
                <Text style={s.impactText}>{n.impact}</Text>
              </View>
            ) : null}
            <Source source={n.source} />
          </Card>
        );
      })}
    </>
  );
}

// ---------- App ----------

export default function App() {
  const [data, setData] = useState(FALLBACK);
  const [tab, setTab] = useState('home');
  const [refreshing, setRefreshing] = useState(false);
  const [live, setLive] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    if (!DATA_URL) return;
    try {
      const res = await fetch(DATA_URL + '?t=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const json = await res.json();
      if (!json || !json.summary) throw new Error('Unerwartetes Format');
      setData(json);
      setLive(true);
      setError(null);
    } catch (e) {
      setError('Konnte neue Daten nicht laden – zeige letzten Stand.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const Page = {
    home: HomeTab,
    depot: DepotTab,
    movers: MoversTab,
    markets: MarketsTab,
    earnings: EarningsTab,
    charts: ChartsTab,
    forecast: ForecastTab,
    news: NewsTab,
  }[tab];

  return (
    <SafeAreaView style={s.root}>
      <StatusBar barStyle="light-content" />
      <View style={s.header}>
        <View>
          <Text style={s.brand}>Markt-Briefing</Text>
          <Text style={s.headerSub}>
            Handelstag {data.marketDateLabel || fmtDate(data.marketDate)}
          </Text>
          <Text style={s.headerSub}>
            {live ? 'Aktualisiert ' : 'Eingebaute Daten vom '}
            {fmtDate(data.generatedAt)} {(data.generatedAt || '').slice(11, 16)} Uhr
          </Text>
        </View>
        <View style={[s.liveDot, { backgroundColor: live ? C.up : C.faint }]} />
      </View>
      {error ? <Text style={s.error}>{error}</Text> : null}

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={s.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.sub} />}
      >
        <Page data={data} />
        {(data.notes || []).map((n, i) => (
          <Text key={i} style={s.note}>
            {n}
          </Text>
        ))}
        <Text style={s.note}>Keine Anlageberatung. Alle Angaben ohne Gewähr.</Text>
      </ScrollView>

      <View style={s.tabBar}>
        {TABS.map((t) => {
          const on = tab === t.key;
          return (
            <TouchableOpacity key={t.key} style={s.tabBtn} onPress={() => setTab(t.key)}>
              <Text style={[s.tabIcon, on && s.tabOn]}>{t.icon}</Text>
              <Text style={[s.tabLabel, on && s.tabOn]}>{t.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { color: C.text, fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },
  headerSub: { color: C.sub, fontSize: 13, marginTop: 2 },
  liveDot: { width: 10, height: 10, borderRadius: 5 },
  error: { color: C.down, fontSize: 12, paddingHorizontal: 20, marginBottom: 4 },
  content: { paddingHorizontal: 16, paddingBottom: 30 },

  card: { backgroundColor: C.card, borderRadius: 16, padding: 16, marginBottom: 10, borderWidth: 1, borderColor: C.border, overflow: 'hidden' },
  cardAccent: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 3 },
  hero: { backgroundColor: '#141D30', borderColor: '#24304A', paddingVertical: 20 },
  heroKicker: { color: C.etf, fontSize: 11, fontWeight: '700', letterSpacing: 1.5, marginBottom: 6 },
  heroTitle: { color: C.text, fontSize: 21, fontWeight: '700', lineHeight: 27, marginBottom: 10 },
  bulletRow: { flexDirection: 'row', marginTop: 6 },
  bulletDot: { color: C.etf, marginRight: 8, fontSize: 15, lineHeight: 21 },
  bulletText: { color: '#C9D2E3', fontSize: 15, lineHeight: 21, flex: 1 },

  sectionRow: { flexDirection: 'row', alignItems: 'center', marginTop: 18, marginBottom: 10, paddingHorizontal: 4 },
  sectionDot: { width: 8, height: 8, borderRadius: 4, marginRight: 8 },
  sectionTitle: { color: C.text, fontSize: 17, fontWeight: '700', flex: 1 },
  sectionRight: { color: C.faint, fontSize: 12 },

  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  tile: { width: '48.5%', backgroundColor: C.card, borderRadius: 16, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: C.border },
  tileLabel: { color: C.sub, fontSize: 13, marginBottom: 6 },
  tileValue: { color: C.text, fontSize: 20, fontWeight: '700', marginBottom: 8, fontVariant: ['tabular-nums'] },
  tileHint: { color: C.faint, fontSize: 11, marginTop: 4 },

  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  itemTitle: { color: C.text, fontSize: 16, fontWeight: '600' },
  itemSub: { color: C.sub, fontSize: 13, marginTop: 3 },
  body: { color: '#BCC6D8', fontSize: 14, lineHeight: 20, marginTop: 10 },
  source: { color: C.etf, fontSize: 12, marginTop: 10 },

  pct: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, alignSelf: 'flex-start' },
  pctBig: { paddingHorizontal: 12, paddingVertical: 7 },
  pctText: { fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  pctTextBig: { fontSize: 17 },

  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  chipText: { fontSize: 12, fontWeight: '600' },

  segment: { flexDirection: 'row', backgroundColor: C.cardAlt, borderRadius: 12, padding: 4, marginTop: 4, borderWidth: 1, borderColor: C.border },
  segBtn: { flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: 'center' },
  segBtnOn: { backgroundColor: '#1F2A40' },
  segText: { color: C.sub, fontSize: 14, fontWeight: '600' },
  segTextOn: { color: C.text },

  filter: { borderWidth: 1, borderColor: C.border, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7, marginRight: 8, marginTop: 4 },
  filterText: { color: C.sub, fontSize: 13, fontWeight: '600' },

  impact: { backgroundColor: C.cardAlt, borderRadius: 10, padding: 10, marginTop: 10 },
  impactLabel: { color: C.faint, fontSize: 11, fontWeight: '700', letterSpacing: 0.8, marginBottom: 4, textTransform: 'uppercase' },
  impactText: { color: '#C9D2E3', fontSize: 13, lineHeight: 19 },

  disclaimer: { backgroundColor: 'rgba(250,204,21,0.08)', borderColor: 'rgba(250,204,21,0.4)', borderWidth: 1, borderRadius: 14, padding: 14, marginTop: 4, marginBottom: 12 },
  disclaimerTitle: { color: C.gold, fontSize: 14, fontWeight: '700', marginBottom: 4 },
  disclaimerText: { color: '#D8D2B0', fontSize: 13, lineHeight: 19 },
  expertTopic: { color: C.faint, fontSize: 12, fontWeight: '700', marginTop: 10, textTransform: 'uppercase', letterSpacing: 0.8 },

  calRow: { paddingVertical: 10 },
  calBorder: { borderTopWidth: 1, borderTopColor: C.border },
  calDate: { color: C.gold, fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  calTime: { color: C.faint, fontSize: 12, marginTop: 2 },
  calEvent: { color: C.text, fontSize: 14, fontWeight: '600', flex: 1 },
  calChevron: { color: C.sub, fontSize: 18, width: 20, textAlign: 'right' },
  calDetail: { marginTop: 2, paddingLeft: 92 },

  earnCard: { backgroundColor: C.card, borderRadius: 20, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: C.border },
  earnHead: { flexDirection: 'row', alignItems: 'flex-start' },
  logo: { width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginRight: 12, marginTop: 2 },
  logoText: { color: '#fff', fontSize: 17, fontWeight: '800' },
  earnName: { color: C.text, fontSize: 19, fontWeight: '700' },
  earnMeta: { color: C.sub, fontSize: 13, marginTop: 2 },
  earnToggle: { color: C.sub, fontSize: 26, fontWeight: '300', marginLeft: 8, marginTop: -2 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 },
  pill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 4, marginRight: 6, marginBottom: 6, alignSelf: 'flex-start' },
  pillText: { fontSize: 13, fontWeight: '600' },
  subHead: { color: C.sub, fontSize: 13, fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase', marginTop: 18, marginBottom: 10 },
  metricRow: { flexDirection: 'row', justifyContent: 'space-between' },
  metricBox: { width: '48.5%', backgroundColor: '#161F30', borderRadius: 14, padding: 12, borderWidth: 1, borderColor: C.border },
  metricLabel: { color: C.sub, fontSize: 12 },
  metricValue: { color: C.text, fontSize: 19, fontWeight: '700', marginTop: 4, fontVariant: ['tabular-nums'] },
  metricCompare: { color: C.sub, fontSize: 12, marginTop: 4, lineHeight: 17 },
  reaction: { color: C.sub, fontSize: 14, marginTop: 12, lineHeight: 20 },
  barsRow: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-end' },
  barCol: { alignItems: 'center', flex: 1 },
  barValue: { color: C.text, fontSize: 12, fontWeight: '700', marginBottom: 4, fontVariant: ['tabular-nums'] },
  barTrack: { width: 34, height: 90, justifyContent: 'flex-end', backgroundColor: C.cardAlt, borderRadius: 8, overflow: 'hidden' },
  barFill: { width: '100%', borderRadius: 8 },
  barLabel: { color: C.sub, fontSize: 11, marginTop: 6 },
  barEps: { color: C.faint, fontSize: 10, marginTop: 2 },
  perfRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#161F30', borderRadius: 14, padding: 12, borderWidth: 1, borderColor: C.border },
  bodyTight: { color: '#BCC6D8', fontSize: 14, lineHeight: 20 },
  proHead: { fontSize: 16, fontWeight: '700', marginTop: 18, marginBottom: 2 },
  bulletDotPlain: { color: C.text, marginRight: 10, fontSize: 15, lineHeight: 21 },

  depotStats: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  depotStat: { alignItems: 'center', flex: 1 },
  depotStatNum: { fontSize: 22, fontWeight: '800' },
  depotStatLabel: { color: C.sub, fontSize: 11, marginTop: 2 },
  depotExtra: { color: '#C9D2E3', fontSize: 13, lineHeight: 19, marginTop: 6 },
  depotEmpty: { color: C.faint, fontSize: 13, marginTop: 8, fontStyle: 'italic' },

  kindDot: { width: 7, height: 7, borderRadius: 4 },
  legend: { flexDirection: 'row', justifyContent: 'center', marginTop: 2 },
  legendItem: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 8 },
  legendText: { color: C.faint, fontSize: 11, marginLeft: 5 },

  gridLine: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: C.border },
  chartDot: { position: 'absolute', width: 8, height: 8, borderRadius: 4, borderWidth: 2, backgroundColor: C.card },
  axis: { color: C.faint, fontSize: 11, fontVariant: ['tabular-nums'] },

  rangeTrack: { height: 8, borderRadius: 4, backgroundColor: C.cardAlt, borderWidth: 1, borderColor: C.border },
  rangeFill: { position: 'absolute', top: 0, bottom: 0, borderRadius: 4, backgroundColor: 'rgba(96,165,250,0.25)' },
  rangeMark: { position: 'absolute', top: -5, width: 4, height: 16, marginLeft: -2, borderRadius: 2 },
  rangePrice: { backgroundColor: C.text, width: 12, height: 12, top: -3, marginLeft: -6, borderRadius: 6, borderWidth: 2, borderColor: C.bg },
  voiceRow: { paddingVertical: 6, borderTopWidth: 1, borderTopColor: C.border },
  voiceFirm: { color: C.sub, fontSize: 13, flex: 1, paddingRight: 8 },
  voiceTarget: { color: C.text, fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },

  emptyText: { color: C.sub, fontSize: 14 },
  note: { color: C.faint, fontSize: 11, textAlign: 'center', marginTop: 10, lineHeight: 16 },

  tabBar: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: C.border, backgroundColor: '#0C111B', paddingTop: 8, paddingBottom: 4 },
  tabBtn: { flex: 1, alignItems: 'center', paddingVertical: 2 },
  tabIcon: { color: C.faint, fontSize: 18, marginBottom: 2 },
  tabLabel: { color: C.faint, fontSize: 9, fontWeight: '600' },
  tabOn: { color: C.text },
});

// ---------- Eingebaute Startdaten (werden durch DATA_URL ersetzt) ----------
const FALLBACK = {
  "version": 4,
  "generatedAt": "2026-12-06T00:20:00+01:00",
  "marketDate": "2026-12-04",
  "marketDateLabel": "Freitag, 4. Dezember 2026",
  "summary": {
    "headline": "DAX hält sich, US-Tech und Bitcoin unter Druck",
    "bullets": [
      "DAX +0,40 % auf 25.917 Punkte, zweite Gewinnwoche in Folge (knapp +2 %).",
      "Nasdaq −2,37 %: KI-Sorgen nach WSJ-Bericht zu OpenAI-Umsätzen, Nvidia −7,8 %.",
      "US-Arbeitsmarkt: −6.000 Jobs im November statt erwarteter Zuwächse.",
      "Bitcoin rund 52.000 $, Wochenminus etwa 13,5 % nach Quanten-Warnung der US-Behörden."
    ]
  },
  "indices": [
    {
      "name": "DAX",
      "region": "DE",
      "value": 25917.05,
      "changePct": 0.4,
      "source": {
        "name": "dpa-AFX / ARIVA",
        "url": "https://www.ariva.de/news/roundup-aktien-frankfurt-schluss-dax-trotzt-ki-sorgen-12231192"
      }
    },
    {
      "name": "MDAX",
      "region": "DE",
      "value": 30545.04,
      "changePct": 0.36,
      "source": {
        "name": "dpa-AFX / ARIVA",
        "url": "https://www.ariva.de/news/roundup-aktien-frankfurt-schluss-dax-trotzt-ki-sorgen-12231192"
      }
    },
    {
      "name": "Euro Stoxx 50",
      "region": "EU",
      "value": 6201.54,
      "changePct": -0.31,
      "source": {
        "name": "ms-aktuell",
        "url": "https://ms-aktuell.de/welt/dax-wochenschluss-04-12-2026/"
      }
    },
    {
      "name": "FTSE 100",
      "region": "UK",
      "value": null,
      "changePct": 0.46,
      "source": {
        "name": "Severint Börsenmorgen",
        "url": "https://www.severint.net/2026/12/05/boersenmorgen-5-dezember-2026-ipos-wochenvorschau-quartalszahlen/"
      }
    },
    {
      "name": "S&P 500",
      "region": "US",
      "value": 7297.07,
      "changePct": -1.47,
      "source": {
        "name": "Yahoo Finance",
        "url": "https://finance.yahoo.com/markets/live/stock-market-today-friday-december-4-dow-sp-500-nasdaq-openai-november-jobs-report-140951828.html"
      }
    },
    {
      "name": "Nasdaq Composite",
      "region": "US",
      "value": 24186.78,
      "changePct": -2.37,
      "source": {
        "name": "Yahoo Finance",
        "url": "https://finance.yahoo.com/markets/live/stock-market-today-friday-december-4-dow-sp-500-nasdaq-openai-november-jobs-report-140951828.html"
      }
    },
    {
      "name": "Dow Jones",
      "region": "US",
      "value": 50760.79,
      "changePct": -0.77,
      "source": {
        "name": "Yahoo Finance",
        "url": "https://finance.yahoo.com/markets/live/stock-market-today-friday-december-4-dow-sp-500-nasdaq-openai-november-jobs-report-140951828.html"
      }
    },
    {
      "name": "Nikkei 225",
      "region": "JP",
      "value": null,
      "changePct": -2.7,
      "source": {
        "name": "Severint Börsenmorgen",
        "url": "https://www.severint.net/2026/12/05/boersenmorgen-5-dezember-2026-ipos-wochenvorschau-quartalszahlen/"
      }
    }
  ],
  "movers": {
    "gainers": [
      {
        "name": "Rheinmetall",
        "ticker": "RHM",
        "region": "DE",
        "changePct": 4.6,
        "price": null,
        "currency": "EUR",
        "reason": "Spitze im DAX nach einem neuen Auftrag.",
        "tradeRepublic": null,
        "source": {
          "name": "dpa-AFX / ARIVA",
          "url": "https://www.ariva.de/news/roundup-aktien-frankfurt-schluss-dax-trotzt-ki-sorgen-12231192"
        }
      }
    ],
    "losers": [
      {
        "name": "IonQ",
        "ticker": "IONQ",
        "region": "US",
        "changePct": -10.54,
        "price": 30.99,
        "currency": "USD",
        "reason": "Gewinnmitnahmen nach +20 % am Donnerstag (Quanten-Rally auf NSA-Warnung).",
        "tradeRepublic": null,
        "source": {
          "name": "JournalArta",
          "url": "https://journalarta.com/en/2026/12/05/ionqs-10-54-drop-puts-the-quantum-security-rally-to-the-test/"
        }
      },
      {
        "name": "Nvidia",
        "ticker": "NVDA",
        "region": "US",
        "changePct": -7.81,
        "price": 138.81,
        "currency": "USD",
        "reason": "KI-Ausverkauf, Umschichtung aus Tech; Bericht über erneut verzögerten 10-Q-Quartalsbericht.",
        "tradeRepublic": null,
        "source": {
          "name": "Yahoo Finance",
          "url": "https://finance.yahoo.com/markets/live/stock-market-today-friday-december-4-dow-sp-500-nasdaq-openai-november-jobs-report-140951828.html"
        }
      },
      {
        "name": "AMD",
        "ticker": "AMD",
        "region": "US",
        "changePct": -7.0,
        "price": null,
        "currency": "USD",
        "reason": "Mit dem KI- und Chip-Sektor über 7 % im Minus.",
        "tradeRepublic": null,
        "source": {
          "name": "Yahoo Finance",
          "url": "https://finance.yahoo.com/markets/live/stock-market-today-friday-december-4-dow-sp-500-nasdaq-openai-november-jobs-report-140951828.html"
        }
      },
      {
        "name": "Hochtief",
        "ticker": "HOT",
        "region": "DE",
        "changePct": -3.3,
        "price": null,
        "currency": "EUR",
        "reason": "Schlusslicht im DAX.",
        "tradeRepublic": null,
        "source": {
          "name": "dpa-AFX / ARIVA",
          "url": "https://www.ariva.de/news/roundup-aktien-frankfurt-schluss-dax-trotzt-ki-sorgen-12231192"
        }
      }
    ]
  },
  "etfs": [
    {
      "name": "iShares Core MSCI World",
      "ticker": "IWDA / EUNL",
      "category": "MSCI",
      "color": "#2DD4BF",
      "price": 129.65,
      "currency": "EUR",
      "changePct": -0.98,
      "note": "Rund 1.300 Unternehmen aus 23 Industrieländern. Schlusskurs 4.12. in Amsterdam.",
      "source": {
        "name": "Yahoo Finance",
        "url": "https://finance.yahoo.com/quote/IWDA.AS/"
      }
    },
    {
      "name": "Vanguard FTSE All-World (thesaurierend)",
      "ticker": "VWCE",
      "category": "FTSE",
      "color": "#F472B6",
      "price": 168.96,
      "currency": "EUR",
      "changePct": -1.07,
      "note": "Über 3.500 Aktien aus Industrie- und Schwellenländern. Marktpreis 4.12.",
      "source": {
        "name": "Vanguard",
        "url": "https://global.vanguard.com/de-de/investment-products/etf/equities/9679/ftse-all-world-ucits-etf-usd-accumulating"
      }
    }
  ],
  "crypto": [
    {
      "name": "Bitcoin",
      "symbol": "BTC",
      "price": 51915,
      "currency": "USD",
      "changePct": -13.5,
      "period": "Woche",
      "note": "Tief am 4.12. bei etwa 50.100 $ (laut Yahoo kurz bis 48.000 $). Durchschnittlicher Halter erstmals seit März 2023 im Minus.",
      "source": {
        "name": "Ted Pillows Market Report",
        "url": "https://tedpillows.substack.com/p/crypto-and-finance-market-report-466"
      }
    },
    {
      "name": "Ethereum",
      "symbol": "ETH",
      "price": 1528,
      "currency": "USD",
      "changePct": null,
      "period": "Stand 3.12.",
      "note": "Fiel am 3.12. auf 1.528 $; rund 330 Mio. $ ETH-Positionen liquidiert.",
      "source": {
        "name": "Blockonomi",
        "url": "https://blockonomi.com/bitcoin-price-falls-below-53000-as-crypto-liquidations-exceed-1-7-billion/"
      }
    },
    {
      "name": "Solana",
      "symbol": "SOL",
      "price": 62.94,
      "currency": "USD",
      "changePct": -13.5,
      "period": "24 h, Stand 3.12.",
      "note": "Solana Foundation sieht Guthaben aktuell als sicher und plant das erste Post-Quanten-Upgrade für März 2027.",
      "source": {
        "name": "The Crypto Times",
        "url": "https://www.cryptotimes.io/2026/12/03/why-solana-crashed-13-today-sell-off-liquidations-and-the-nsas-quantum-warning/"
      }
    },
    {
      "name": "XRP",
      "symbol": "XRP",
      "price": 0.86,
      "currency": "USD",
      "changePct": -8.5,
      "period": "24 h, Stand 3.12.",
      "note": "Tiefster Stand seit November 2024. Ripple zieht das Quanten-Sicherheitsziel auf 2027 vor; ein geplanter Lending-Start wurde abgesagt.",
      "source": {
        "name": "Crypto Briefing",
        "url": "https://cryptobriefing.com/xrp-falls-below-085-first-time-since-2024/"
      }
    }
  ],
  "experts": [
    {
      "name": "Joe Brusuelas",
      "firm": "RSM (Chefökonom)",
      "topic": "US-Zinsen",
      "stance": "neutral",
      "view": "Eine Zinserhöhung der Fed ist eingepreist; der schwache Jobbericht ändert daran nichts.",
      "date": "2026-12-04",
      "source": {
        "name": "Yahoo Finance",
        "url": "https://finance.yahoo.com/markets/live/stock-market-today-friday-december-4-dow-sp-500-nasdaq-openai-november-jobs-report-140951828.html"
      }
    },
    {
      "name": "Gus Galá",
      "firm": "Monness, Crespi & Hardt",
      "topic": "Bitcoin",
      "stance": "bearish",
      "view": "Vergleicht den Ausverkauf mit FTX 2022 – diesmal betreffe der Zweifel die Basis-Technologie selbst, nicht einen Handelspartner.",
      "date": "2026-12-04",
      "source": {
        "name": "Yahoo Finance",
        "url": "https://finance.yahoo.com/markets/live/stock-market-today-friday-december-4-dow-sp-500-nasdaq-openai-november-jobs-report-140951828.html"
      }
    },
    {
      "name": "Jim Ferraioli",
      "firm": "Charles Schwab",
      "topic": "Bitcoin",
      "stance": "bullish",
      "view": "Widerspricht Galá und verweist auf starke Käufe großer Bitcoin-Halter.",
      "date": "2026-12-04",
      "source": {
        "name": "Yahoo Finance",
        "url": "https://finance.yahoo.com/markets/live/stock-market-today-friday-december-4-dow-sp-500-nasdaq-openai-november-jobs-report-140951828.html"
      }
    },
    {
      "name": "TD Cowen",
      "firm": "Research",
      "topic": "Bitcoin / Quanten",
      "stance": "neutral",
      "view": "Das Quantenrisiko sei real, Bitcoin sei aber nicht gebrochen.",
      "date": "2026-12-04",
      "source": {
        "name": "Bitcoin Magazine",
        "url": "https://bitcoinmagazine.com/markets/bitcoin-price-50000-test-jobs-report"
      }
    },
    {
      "name": "Glassnode",
      "firm": "On-Chain-Analyse",
      "topic": "Bitcoin",
      "stance": "bearish",
      "view": "Ein Wochenschluss unter 54.000 $ rückt den Realized Price um 53.000 $ in den Fokus.",
      "date": "2026-12-03",
      "source": {
        "name": "Babypips",
        "url": "https://www.babypips.com/news/headline-bitcoin-price-drop-december-2026-quantum-encryption-liquidations"
      }
    }
  ],
  "news": [
    {
      "topic": "Quanten",
      "title": "US-Behörden drängen auf Post-Quanten-Verschlüsselung",
      "summary": "NSA, CISA und das Büro des Nationalen Cyber-Direktors empfehlen am 2.12. den schnellen Umstieg; acht Tech-Konzerne unterstützen das. Laut Behörden keine unmittelbare Bedrohung.",
      "impact": "Belastet Bitcoin und Krypto-Aktien, stützt Quanten- und Cybersecurity-Werte (IonQ, D-Wave, Rigetti, CrowdStrike, Palo Alto).",
      "date": "2026-12-02",
      "source": {
        "name": "Babypips",
        "url": "https://www.babypips.com/news/headline-bitcoin-price-drop-december-2026-quantum-encryption-liquidations"
      }
    },
    {
      "topic": "Quanten",
      "title": "Quantenaktien springen, dann Gewinnmitnahmen",
      "summary": "IonQ +20 %, Rigetti +16 %, D-Wave +13 % am 3.12.; IonQ gibt am 4.12. wieder 10,5 % ab.",
      "impact": "Stimmungsgetriebene Rally ohne neue technische Meilensteine – hohe Schwankungen.",
      "date": "2026-12-03",
      "source": {
        "name": "Yahoo Finance",
        "url": "https://finance.yahoo.com/markets/stocks/articles/stock-market-today-dec-3-222937651.html"
      }
    },
    {
      "topic": "KI",
      "title": "Zweifel an OpenAI-Umsätzen belasten KI-Werte",
      "summary": "Laut WSJ lag OpenAI Ende November bei rund 50 Mrd. $ Jahresumsatz – etwa 20 % unter dem internen Q4-Ziel.",
      "impact": "Druck auf Nvidia, AMD und KI-Infrastruktur; Umschichtung aus Tech.",
      "date": "2026-12-04",
      "source": {
        "name": "Yahoo Finance",
        "url": "https://finance.yahoo.com/markets/live/stock-market-today-friday-december-4-dow-sp-500-nasdaq-openai-november-jobs-report-140951828.html"
      }
    },
    {
      "topic": "Halbleiter",
      "title": "Lieferengpässe: Gartner-Index im kritischen Bereich",
      "summary": "Gartners Halbleiter-Engpass-Index steht bei 8,6 von 10 – getrieben von KI-Nachfrage, Speicherpreisen und geopolitischer Zersplitterung.",
      "impact": "Steigende Chip- und Speicherpreise; Vorteil für Speicher- und Ausrüsterhersteller, Kostendruck für Gerätehersteller.",
      "date": "2026-10-28",
      "source": {
        "name": "Gartner",
        "url": "https://www.gartner.com/en/documents/8564173"
      }
    },
    {
      "topic": "Halbleiter",
      "title": "AMD/Xilinx erhöht FPGA-Preise um rund 20 %",
      "summary": "Preiserhöhung zum 27.12.2026 für Bestand und Neuaufträge; Eilaufträge bis Q1 2027 nicht verfügbar. TSMC verlagert 28-nm-Kapazität zur CoWoS-Packaging-Fertigung.",
      "impact": "Zeigt, wie KI-Nachfrage ältere Chipklassen verknappt.",
      "date": "2026-10-01",
      "source": {
        "name": "Fusion Worldwide Greensheet",
        "url": "https://info.fusionww.com/blog/the-greensheet-october-2026"
      }
    },
    {
      "topic": "Halbleiter",
      "title": "onsemi-Lieferzeiten bis zu zwei Jahre",
      "summary": "Vishay-Präzisionsbauteile bleiben knapp, einige onsemi-Produkte haben Lieferzeiten von bis zu zwei Jahren.",
      "impact": "Risiko für Auto- und Industriekunden, u. a. in Europa.",
      "date": "2026-11-15",
      "source": {
        "name": "Fusion Worldwide Greensheet",
        "url": "https://info.fusionww.com/blog/the-greensheet-november-2026"
      }
    },
    {
      "topic": "Makro",
      "title": "US-Arbeitsmarkt schrumpft im November",
      "summary": "−6.000 Stellen statt erwarteter rund +86.000; Arbeitslosenquote sinkt auf 4,0 %.",
      "impact": "Dämpft Zinsängste etwas; laut RSM bleibt eine Fed-Erhöhung dennoch eingepreist.",
      "date": "2026-12-04",
      "source": {
        "name": "FinanceFeeds",
        "url": "https://financefeeds.com/bitcoin-price-52274-friday-rebounds-from-2024-low-after-quantum-sell-off-bull-58868-bear-50000/"
      }
    }
  ],
  "calendar": [
    {
      "date": "2026-12-09",
      "time": "20:00",
      "event": "Fed-Zinsentscheid",
      "detail": "Letzte Sitzung der US-Notenbank 2026, anschließend Pressekonferenz.",
      "why": "Laut RSM ist eine Zinserhöhung eingepreist. Entscheidend ist der Ausblick für 2027 – betrifft Tech, Krypto und den Dollar."
    },
    {
      "date": "2026-12-10",
      "time": "14:30",
      "event": "US-Inflation (CPI) November",
      "detail": "Verbraucherpreise der USA.",
      "why": "Höhere Inflation stützt weitere Zinserhöhungen und belastet zinssensible Werte wie Tech und Bitcoin."
    },
    {
      "date": "2026-12-17",
      "time": "14:15",
      "event": "EZB-Zinsentscheid",
      "detail": "Ratssitzung der Europäischen Zentralbank.",
      "why": "Markt preist eine Erhöhung um 0,25 Prozentpunkte fast sicher ein (99 %). Wichtig für DAX, Euro und Anleihen."
    },
    {
      "date": "2026-12-23",
      "time": "14:30",
      "event": "US-PCE-Inflation",
      "detail": "Bevorzugtes Inflationsmaß der Fed.",
      "why": "Bestätigt oder widerlegt den Inflationstrend vor dem Jahreswechsel."
    },
    {
      "date": "2026-12-25",
      "time": null,
      "event": "Quartalsverfall Krypto-Optionen (Deribit)",
      "detail": "Großer Verfallstermin für Bitcoin- und Ether-Optionen.",
      "why": "Kann rund um den Termin für stärkere Kursschwankungen sorgen."
    }
  ],
  "notes": [
    "Startdatensatz, von Hand recherchiert – Kurse und Verläufe werden mit dem täglichen Agenten vollständiger.",
    "Trade-Republic-Handelbarkeit ist noch nicht geprüft.",
    "Uhrzeiten der Termine in MEZ, Richtwerte."
  ],
  "tiles": [
    {
      "label": "DAX",
      "kind": "index",
      "region": "DE",
      "value": 25917.05,
      "unit": "Pkt.",
      "changePct": 0.4,
      "period": "Tag"
    },
    {
      "label": "Euro Stoxx 50",
      "kind": "index",
      "region": "EU",
      "value": 6201.54,
      "unit": "Pkt.",
      "changePct": -0.31,
      "period": "Tag"
    },
    {
      "label": "S&P 500",
      "kind": "index",
      "region": "US",
      "value": 7297.07,
      "unit": "Pkt.",
      "changePct": -1.47,
      "period": "Tag"
    },
    {
      "label": "Nasdaq",
      "kind": "index",
      "region": "US",
      "value": 24186.78,
      "unit": "Pkt.",
      "changePct": -2.37,
      "period": "Tag"
    },
    {
      "label": "MSCI World",
      "kind": "msci",
      "value": 129.65,
      "currency": "EUR",
      "changePct": -0.98,
      "period": "ETF IWDA, Tag"
    },
    {
      "label": "FTSE All-World",
      "kind": "ftse",
      "value": 168.96,
      "currency": "EUR",
      "changePct": -1.07,
      "period": "ETF VWCE, Tag"
    },
    {
      "label": "Bitcoin",
      "kind": "crypto",
      "value": 51915,
      "currency": "USD",
      "changePct": -13.5,
      "period": "Woche"
    },
    {
      "label": "Solana",
      "kind": "crypto",
      "value": 62.94,
      "currency": "USD",
      "changePct": -13.5,
      "period": "24 h, Stand 3.12."
    },
    {
      "label": "XRP",
      "kind": "crypto",
      "value": 0.86,
      "currency": "USD",
      "changePct": -8.5,
      "period": "24 h, Stand 3.12."
    }
  ],
  "charts": [
    {
      "name": "DAX",
      "kind": "index",
      "unit": "Pkt.",
      "source": {
        "name": "dpa-AFX / ms-aktuell",
        "url": "https://ms-aktuell.de/welt/dax-wochenschluss-04-12-2026/"
      },
      "points": [
        [
          "2026-11-27",
          25441.24
        ],
        [
          "2026-12-01",
          25558.8
        ],
        [
          "2026-12-02",
          25801.24
        ],
        [
          "2026-12-03",
          25812.68
        ],
        [
          "2026-12-04",
          25917.05
        ]
      ]
    },
    {
      "name": "Nasdaq Composite",
      "kind": "index",
      "unit": "Pkt.",
      "source": {
        "name": "investinglive / Yahoo",
        "url": "https://finance.yahoo.com/markets/live/stock-market-today-friday-december-4-dow-sp-500-nasdaq-openai-november-jobs-report-140951828.html"
      },
      "points": [
        [
          "2026-12-01",
          24800.05
        ],
        [
          "2026-12-02",
          24689.01
        ],
        [
          "2026-12-03",
          24773.02
        ],
        [
          "2026-12-04",
          24186.78
        ]
      ]
    },
    {
      "name": "S&P 500",
      "kind": "index",
      "unit": "Pkt.",
      "source": {
        "name": "investinglive / Yahoo",
        "url": "https://finance.yahoo.com/markets/live/stock-market-today-friday-december-4-dow-sp-500-nasdaq-openai-november-jobs-report-140951828.html"
      },
      "points": [
        [
          "2026-12-01",
          7404.2
        ],
        [
          "2026-12-02",
          7401.26
        ],
        [
          "2026-12-03",
          7405.98
        ],
        [
          "2026-12-04",
          7297.07
        ]
      ]
    },
    {
      "name": "Bitcoin",
      "kind": "crypto",
      "unit": "$",
      "source": {
        "name": "Tokenpost / Ted Pillows",
        "url": "https://tedpillows.substack.com/p/crypto-and-finance-market-report-466"
      },
      "points": [
        [
          "2026-11-30",
          59610
        ],
        [
          "2026-12-02",
          58900
        ],
        [
          "2026-12-03",
          52373
        ],
        [
          "2026-12-04",
          51915
        ]
      ]
    },
    {
      "name": "Nvidia",
      "kind": "stock",
      "unit": "$",
      "source": {
        "name": "StockAnalysis / Yahoo",
        "url": "https://finance.yahoo.com/markets/live/stock-market-today-friday-december-4-dow-sp-500-nasdaq-openai-november-jobs-report-140951828.html"
      },
      "points": [
        [
          "2026-12-03",
          150.57
        ],
        [
          "2026-12-04",
          138.81
        ]
      ]
    },
    {
      "name": "IonQ",
      "kind": "stock",
      "unit": "$",
      "source": {
        "name": "Motley Fool / JournalArta",
        "url": "https://journalarta.com/en/2026/12/05/ionqs-10-54-drop-puts-the-quantum-security-rally-to-the-test/"
      },
      "points": [
        [
          "2026-12-02",
          28.79
        ],
        [
          "2026-12-03",
          34.65
        ],
        [
          "2026-12-04",
          30.99
        ]
      ]
    }
  ],
  "forecasts": [
    {
      "name": "Nvidia",
      "ticker": "NVDA",
      "currency": "USD",
      "price": 138.81,
      "priceDate": "2026-12-04",
      "rating": "Kaufen (Konsens)",
      "analysts": 63,
      "target": {
        "low": 130,
        "avg": 239.11,
        "high": 369
      },
      "chances": [
        "Umsatz soll laut Analysten von 216 auf 424 Mrd. $ steigen, im Folgejahr auf 725 Mrd. $.",
        "Weiterhin führend bei KI-Rechenzentren."
      ],
      "risks": [
        "KI-Sorgen nach WSJ-Bericht zu OpenAI-Umsätzen.",
        "Bericht über erneut verzögerten 10-Q-Quartalsbericht.",
        "Niedrigstes Kursziel (130 $) liegt nur rund 6 % unter dem Kurs."
      ],
      "voices": [
        {
          "firm": "Bank of America",
          "analyst": null,
          "rating": "Buy",
          "target": 280,
          "date": "2026-11-24"
        },
        {
          "firm": "Wedbush",
          "analyst": "Dan Ives",
          "rating": "Outperform",
          "target": 250,
          "date": "2026-12-01"
        }
      ],
      "source": {
        "name": "StockAnalysis (S&P Global)",
        "url": "https://stockanalysis.com/stocks/nvda/forecast/?date=2026-12-02"
      }
    },
    {
      "name": "Meta Platforms",
      "ticker": "META",
      "currency": "USD",
      "price": 633.47,
      "priceDate": "2026-12-01",
      "rating": "überwiegend Kaufen",
      "analysts": 63,
      "target": {
        "low": null,
        "avg": 842.54,
        "high": 1000
      },
      "chances": [
        "Rund 33 % Abstand zum durchschnittlichen Kursziel.",
        "Höchstes Ziel 1.000 $; Citizens (Ken Gawrelski) sieht 995 $."
      ],
      "risks": [
        "Sehr hohe KI-Investitionen: 135–145 Mrd. $ Capex für 2026.",
        "Rechtliche Risiken werden als Unsicherheit genannt."
      ],
      "voices": [
        {
          "firm": "Citizens",
          "analyst": "Ken Gawrelski",
          "rating": null,
          "target": 995,
          "date": "2026-12-01"
        }
      ],
      "source": {
        "name": "24/7 Wall St.",
        "url": "https://247wallst.com/investing/2026/12/01/meta-has-shed-4-year-to-date-multiple-analysts-predict-50-gains-within-12-months/"
      }
    },
    {
      "name": "Rheinmetall",
      "ticker": "RHM",
      "currency": "EUR",
      "price": 766.2,
      "priceDate": "2026-12-01",
      "rating": "6 von 8 Häusern Kaufen",
      "analysts": 8,
      "target": {
        "low": 1300,
        "avg": 1635,
        "high": 2000
      },
      "chances": [
        "Volle Auftragsbücher, europäischer Aufrüstungszyklus.",
        "Goldman Sachs führt die Aktie mit 2.300 € auf der European Conviction List."
      ],
      "risks": [
        "Charttechnik eingetrübt: Schulter-Kopf-Schulter-Formation und Death Cross.",
        "KGV von 43,7 für 2026, deutlich über dem Branchenschnitt.",
        "Mehrere Häuser haben Ziele nach gekappten Mittelfristzielen gesenkt (JPMorgan 930 €, Neutral)."
      ],
      "voices": [
        {
          "firm": "Goldman Sachs",
          "analyst": null,
          "rating": "Buy",
          "target": 2300,
          "date": null
        },
        {
          "firm": "Deutsche Bank",
          "analyst": "Christoph Laskawi",
          "rating": "Buy",
          "target": 1350,
          "date": null
        },
        {
          "firm": "UBS",
          "analyst": null,
          "rating": "Buy",
          "target": 1050,
          "date": null
        },
        {
          "firm": "JPMorgan",
          "analyst": "David Perry",
          "rating": "Neutral",
          "target": 930,
          "date": null
        }
      ],
      "note": "Zeitpunkt der einzelnen Zieländerungen in den Quellen nicht genau datiert; Kurs folgt mit dem Agenten.",
      "source": {
        "name": "Börse Express",
        "url": "https://www.boerse-express.com/analyse/rheinmetall-aktie-kaufen-oder-verkaufen"
      }
    }
  ],
  "earnings": [
    {
      "name": "Nvidia",
      "ticker": "NVDA",
      "logo": {
        "text": "NV",
        "color": "#76B900"
      },
      "exchange": "Nasdaq",
      "sector": "Halbleiter / KI-Chips",
      "about": "Weltweit führender Hersteller von KI-Beschleunigern für Rechenzentren (Blackwell, Vera Rubin), dazu Grafikkarten und Netzwerktechnik.",
      "quarter": "Q3 Geschäftsjahr 2027",
      "reportDate": "2026-11-17",
      "chips": [
        {
          "label": "Übertroffen",
          "tone": "up"
        },
        {
          "label": "Ausblick über Konsens",
          "tone": "neutral"
        }
      ],
      "last": {
        "revenue": {
          "label": "Umsatz",
          "value": "115,8 Mrd. $",
          "compare": "Konsens ca. 109,0 Mrd. $",
          "verdict": "beat"
        },
        "eps": {
          "label": "Gewinn je Aktie (bereinigt)",
          "value": "2,68 $",
          "compare": "Konsens ca. 2,49 $",
          "verdict": "beat"
        }
      },
      "reaction": {
        "pct": 3.6,
        "label": "nachbörslich am Berichtstag (bis 161,06 $)"
      },
      "outlook": {
        "revenue": {
          "label": "Umsatz Q4",
          "value": "130 Mrd. $ ± 3 %",
          "consensus": "inkl. einer Extra-Woche, ohne China"
        },
        "eps": {
          "label": "Bruttomarge Q4",
          "value": "71–72 %",
          "consensus": "zuvor 74,9 %"
        }
      },
      "nextReport": "voraussichtlich Ende Februar 2027 (noch nicht bestätigt)",
      "history": [
        {
          "q": "Q3 GJ26",
          "revenue": 57.0,
          "eps": 1.27
        },
        {
          "q": "Q2 GJ27",
          "revenue": 96.2,
          "eps": 2.22
        },
        {
          "q": "Q3 GJ27",
          "revenue": 115.8,
          "eps": 2.68
        }
      ],
      "historyUnit": "Mrd. $",
      "historyNote": "Bereinigter Gewinn je Aktie. Q1 GJ27 fehlt noch.",
      "performance": {
        "ytd": -25.6,
        "ytdNote": "31.12.2025: 186,50 $ → 4.12.2026: 138,81 $ (selbst berechnet)",
        "consensus": "Ø-Kursziel 239 $ (63 Analysten)"
      },
      "pros": [
        "Sechstes Quartal in Folge über den Erwartungen bei Umsatz und Gewinn.",
        "Umsatz +103 % zum Vorjahr, Rechenzentren +110 %.",
        "Vera Rubin läuft laut Firma so schnell an wie kein Produkt zuvor."
      ],
      "cons": [
        "Führungsfrage: Interims-CEO Colette Kress, Untersuchung des Aufsichtsrats läuft noch.",
        "Bruttomarge soll im Q4 auf 71–72 % sinken.",
        "Lieferverpflichtungen auf 390 Mrd. $ gestiegen, vor allem teurer Speicher."
      ],
      "sources": [
        {
          "name": "NVIDIA Investor Relations",
          "url": "https://investor.nvidia.com/news/press-release-details/2026/NVIDIA-Announces-Financial-Results-for-Third-Quarter-Fiscal-2027/"
        },
        {
          "name": "24/7 Wall St.",
          "url": "https://247wallst.com/cards/nvidia-q3-2027-earnings-nvda-01m7nph36m2fmpwcfatxg16f2z"
        },
        {
          "name": "Shacknews",
          "url": "https://www.shacknews.com/article/151384/nvidia-nvda-q3-2027-earnings-results"
        }
      ]
    },
    {
      "name": "Meta Platforms",
      "ticker": "META",
      "logo": {
        "text": "M",
        "color": "#0866FF"
      },
      "exchange": "Nasdaq",
      "sector": "Internet / Werbung / KI",
      "about": "Betreibt Facebook, Instagram, WhatsApp und Messenger (3,64 Mrd. tägliche Nutzer) und investiert massiv in KI, u. a. den Assistenten Muse.",
      "quarter": "Q3 2026",
      "reportDate": "2026-10-21",
      "chips": [
        {
          "label": "Übertroffen",
          "tone": "up"
        },
        {
          "label": "Ausblick im Rahmen",
          "tone": "neutral"
        }
      ],
      "last": {
        "revenue": {
          "label": "Umsatz",
          "value": "64,60 Mrd. $",
          "compare": "Konsens ca. 63,38 Mrd. $",
          "verdict": "beat"
        },
        "eps": {
          "label": "Gewinn je Aktie (ohne Sondereffekt)",
          "value": "7,40 $",
          "compare": "Konsens ca. 6,52 $ · inkl. Vergleich: 3,83 $",
          "verdict": "beat"
        }
      },
      "reaction": null,
      "outlook": {
        "revenue": {
          "label": "Umsatz Q4",
          "value": "73–76 Mrd. $",
          "consensus": "Konsens ca. 73,7 Mrd. $"
        },
        "eps": {
          "label": "Capex 2026",
          "value": "135–145 Mrd. $",
          "consensus": "zuvor 130–145 Mrd. $"
        }
      },
      "nextReport": "voraussichtlich Ende Januar 2027 (noch nicht bestätigt)",
      "history": [
        {
          "q": "Q3 2025",
          "revenue": 51.24,
          "eps": 1.05
        },
        {
          "q": "Q3 2026",
          "revenue": 64.6,
          "eps": 3.83
        }
      ],
      "historyUnit": "Mrd. $",
      "historyNote": "Gewinn je Aktie laut Bilanz (GAAP). Q1/Q2 2026 folgen mit dem Agenten.",
      "performance": {
        "ytd": -4.0,
        "ytdNote": "Stand 1.12.2026 bei 633,47 $",
        "consensus": "Ø-Kursziel 842,54 $ (63 Analysten)"
      },
      "pros": [
        "Umsatz +26 % zum Vorjahr, Werbepreise +14 %.",
        "Gewinn ohne Sondereffekt deutlich über den Erwartungen.",
        "Neue stimmrechtslose Class-C-Aktie ab Januar 2027 als Dividende je Aktie."
      ],
      "cons": [
        "Belastung von 9,89 Mrd. $ durch Vergleich mit 52 US-Generalstaatsanwälten.",
        "Gericht verurteilte Meta zu 25 Mrd. $ an New Mexico.",
        "Freier Cashflow im Quartal negativ (−2,12 Mrd. $) wegen hoher KI-Investitionen."
      ],
      "sources": [
        {
          "name": "Meta Investor Relations",
          "url": "https://investor.atmeta.com/investor-news/press-release-details/2026/Meta-Reports-Third-Quarter-2026-Results/"
        },
        {
          "name": "Earnings Whispers",
          "url": "https://www.earningswhispers.com/epsdetails/META/202609"
        },
        {
          "name": "AP / KSAT",
          "url": "https://www.ksat.com/business/2026/10/21/meta-q3-revenue-tops-estimates-and-zuckerberg-says-muse-accounts-have-topped-10-million/"
        }
      ]
    },
    {
      "name": "Rheinmetall",
      "ticker": "RHM",
      "logo": {
        "text": "Rh",
        "color": "#C8102E"
      },
      "exchange": "Xetra",
      "sector": "Rüstung / Verteidigung",
      "about": "Größter deutscher Rüstungskonzern: Munition, Rad- und Kettenfahrzeuge (Boxer, Lynx, Schakal), Flugabwehr und Elektronik.",
      "quarter": "Q3 2026",
      "reportDate": "2026-11-05",
      "chips": [
        {
          "label": "Prognose gesenkt",
          "tone": "down"
        },
        {
          "label": "Rekord-Auftragsbestand",
          "tone": "neutral"
        }
      ],
      "last": {
        "revenue": {
          "label": "Umsatz Q3",
          "value": "3,15 Mrd. €",
          "compare": "Vorjahr 2,31 Mrd. €",
          "verdict": "growth"
        },
        "eps": {
          "label": "Operatives Ergebnis Q3",
          "value": "553 Mio. €",
          "compare": "+62 % · Marge 17,5 %",
          "verdict": "growth"
        }
      },
      "reaction": {
        "pct": -5.7,
        "label": "nach der gesenkten Jahresprognose"
      },
      "outlook": {
        "revenue": {
          "label": "Umsatz 2026",
          "value": "ca. 13,2 Mrd. €",
          "consensus": "zuvor 13,7–14,2 Mrd. €"
        },
        "eps": {
          "label": "Auftragsbestand",
          "value": "78,0 Mrd. €",
          "consensus": "Vorjahr 56,7 Mrd. €"
        }
      },
      "nextReport": "Geschäftsbericht 2026 voraussichtlich im März 2027",
      "history": [
        {
          "q": "Q3 2025",
          "revenue": 2.31,
          "eps": null
        },
        {
          "q": "Q2 2026",
          "revenue": 3.0,
          "eps": 2.66
        },
        {
          "q": "Q3 2026",
          "revenue": 3.15,
          "eps": null
        }
      ],
      "historyUnit": "Mrd. €",
      "historyNote": "Q2 2026 gerundet (rund 3 Mrd. €). Gewinn je Aktie nur für Q2 verfügbar.",
      "performance": {
        "ytd": -49.0,
        "ytdNote": "Xetra-Schluss 1.12.2026: 766,20 € · 52-Wochen-Hoch 1.925,50 €",
        "consensus": "Median-Kursziel 1.635 € (8 Häuser)"
      },
      "pros": [
        "Umsatz nach neun Monaten +38 %, operatives Ergebnis +69 %.",
        "Auftragsbestand mit 78 Mrd. € auf Rekordniveau.",
        "Europäischer Aufrüstungszyklus bleibt intakt."
      ],
      "cons": [
        "Schwächster DAX-Wert 2026, Kurs etwa halbiert.",
        "Zwei Prognosesenkungen und gekappte Ziele für 2030.",
        "Boxer-Großauftrag (rund 12,4 Mrd. € für Rheinmetall) erst 2027 erwartet."
      ],
      "sources": [
        {
          "name": "Rheinmetall Pressemitteilung",
          "url": "https://www.rheinmetall.com/de/media/news-watch/news/2026/2026-11-05-rheinmetall-pressemitteilung-quartalsmitteilung-q3"
        },
        {
          "name": "Börsen-Zeitung",
          "url": "https://www.boersen-zeitung.de/unternehmen-branchen/rheinmetall-senkt-erneut-die-prognose"
        },
        {
          "name": "aktiencheck.de",
          "url": "https://aktiencheck.de/artikel/rheinmetall-aktie-halbiert-in-2026-kommt-jetzt-die-wende"
        }
      ]
    },
    {
      "name": "IonQ",
      "ticker": "IONQ",
      "logo": {
        "text": "Q",
        "color": "#7C3AED"
      },
      "exchange": "NYSE",
      "sector": "Quantencomputing",
      "about": "Baut Quantencomputer mit gefangenen Ionen (Tempo, Superion 256) und betreibt seit der Übernahme von SkyWater eine eigene Chip-Fertigung.",
      "quarter": "Q3 2026",
      "reportDate": "2026-11-05",
      "chips": [
        {
          "label": "Übertroffen",
          "tone": "up"
        },
        {
          "label": "Prognose angehoben",
          "tone": "up"
        }
      ],
      "last": {
        "revenue": {
          "label": "Umsatz",
          "value": "173,8 Mio. $",
          "compare": "Konsens ca. 141,6 Mio. $",
          "verdict": "beat"
        },
        "eps": {
          "label": "Verlust je Aktie (bereinigt)",
          "value": "−0,29 $",
          "compare": "Konsens ca. −0,38 $",
          "verdict": "beat"
        }
      },
      "reaction": {
        "pct": -10.0,
        "label": "etwa, trotz Rekordquartal"
      },
      "outlook": {
        "revenue": {
          "label": "Umsatz 2026",
          "value": "505–515 Mio. $",
          "consensus": "zuvor 450–460 Mio. $"
        },
        "eps": {
          "label": "Umsatz Q4 (Konsens)",
          "value": "ca. 191,9 Mio. $",
          "consensus": "Verlust je Aktie ca. −0,83 $"
        }
      },
      "nextReport": "24. Februar 2027 (geschätzt)",
      "history": [
        {
          "q": "Q3 2025",
          "revenue": 39.87,
          "eps": null
        },
        {
          "q": "Q2 2026",
          "revenue": 80.1,
          "eps": null
        },
        {
          "q": "Q3 2026",
          "revenue": 173.8,
          "eps": -0.29
        }
      ],
      "historyUnit": "Mio. $",
      "historyNote": "Q3 2026 inklusive SkyWater-Fertigung (83,5 Mio. $).",
      "performance": {
        "ytd": -30.9,
        "ytdNote": "31.12.2025: 44,87 $ → 4.12.2026: 30,99 $ (selbst berechnet)",
        "consensus": null
      },
      "pros": [
        "Sechstes Rekordquartal in Folge, Umsatz +336 %.",
        "Auftragsbestand (RPO) auf 1,2 Mrd. $ verdoppelt.",
        "Nvidia nutzt Superion 256 als ersten Quantencomputer in seinem Forschungszentrum."
      ],
      "cons": [
        "Operativer Verlust von 433 Mio. $ im Quartal.",
        "Kapitalerhöhung über 2 Mrd. $ im Oktober verwässert bestehende Aktionäre.",
        "Sehr hohe Kursschwankungen, stark stimmungsgetrieben."
      ],
      "sources": [
        {
          "name": "IonQ Investor Relations",
          "url": "https://investors.ionq.com/news/news-details/2026/IonQ-Announces-Record-3Q26-Revenues-and-Raises-FY2026-Guidance-to-505---515-Million-as-Backlog-Grows-to-1-2-Billion/"
        },
        {
          "name": "Benzinga",
          "url": "https://www.benzinga.com/node/62952831"
        },
        {
          "name": "Quantum Computing Report",
          "url": "https://quantumcomputingreport.com/ionq-announces-record-q3-2026-revenues-of-173-8m-and-raises-fy-2026-guidance-to-over-505m-as-backlog-reaches-1-2b/"
        }
      ]
    }
  ],
  "quotes": {
    "MSCIWORLD": {
      "price": 129.65,
      "currency": "EUR",
      "changePct": -0.98,
      "period": "4.12.",
      "note": "iShares Core MSCI World (IWDA/EUNL), Schlusskurs Amsterdam vom 4.12.",
      "source": {
        "name": "Yahoo Finance",
        "url": "https://finance.yahoo.com/quote/IWDA.AS/"
      }
    },
    "FTSEAW": {
      "price": 168.96,
      "currency": "EUR",
      "changePct": -1.07,
      "period": "4.12.",
      "note": "Vanguard FTSE All-World (VWCE), Marktpreis vom 4.12.",
      "source": {
        "name": "Vanguard",
        "url": "https://global.vanguard.com/de-de/investment-products/etf/equities/9679/ftse-all-world-ucits-etf-usd-accumulating"
      }
    },
    "SP500": {
      "price": null,
      "changePct": -1.47,
      "period": "Index 4.12.",
      "note": "S&P 500 schloss bei 7.297 Punkten.",
      "source": {
        "name": "Yahoo Finance",
        "url": "https://finance.yahoo.com/markets/live/stock-market-today-friday-december-4-dow-sp-500-nasdaq-openai-november-jobs-report-140951828.html"
      }
    },
    "NDX": {
      "price": null,
      "changePct": null,
      "period": null,
      "note": "Nasdaq Composite −2,37 % am 4.12. (KI-Ausverkauf); Nasdaq-100-Wert folgt mit dem Agenten.",
      "source": {
        "name": "Yahoo Finance",
        "url": "https://finance.yahoo.com/markets/live/stock-market-today-friday-december-4-dow-sp-500-nasdaq-openai-november-jobs-report-140951828.html"
      }
    },
    "NVDA": {
      "price": 138.81,
      "currency": "USD",
      "changePct": -7.81,
      "period": "4.12.",
      "note": "KI-Ausverkauf nach Bericht zu OpenAI-Umsätzen; Quartalszahlen im Reiter Zahlen.",
      "source": {
        "name": "Yahoo Finance",
        "url": "https://finance.yahoo.com/markets/live/stock-market-today-friday-december-4-dow-sp-500-nasdaq-openai-november-jobs-report-140951828.html"
      }
    },
    "RHM": {
      "price": 766.2,
      "currency": "EUR",
      "changePct": 4.6,
      "period": "Kurs 1.12., Plus am 4.12.",
      "note": "DAX-Spitze am Freitag nach einem Auftrag; seit Jahresbeginn etwa −49 %.",
      "source": {
        "name": "dpa-AFX / ARIVA",
        "url": "https://www.ariva.de/news/roundup-aktien-frankfurt-schluss-dax-trotzt-ki-sorgen-12231192"
      }
    },
    "BTC": {
      "price": 51915,
      "currency": "USD",
      "changePct": -13.5,
      "period": "Woche",
      "note": "Quanten-Warnung der US-Behörden und Liquidationen drückten den Kurs auf ein Zwei-Jahres-Tief.",
      "source": {
        "name": "Ted Pillows Market Report",
        "url": "https://tedpillows.substack.com/p/crypto-and-finance-market-report-466"
      }
    },
    "XRP": {
      "price": 0.86,
      "currency": "USD",
      "changePct": -8.5,
      "period": "24 h, 3.12.",
      "note": "Tiefster Stand seit November 2024; Ripple will XRP bis 2027 quantensicher machen.",
      "source": {
        "name": "Crypto Briefing",
        "url": "https://cryptobriefing.com/xrp-falls-below-085-first-time-since-2024/"
      }
    },
    "SOL": {
      "price": 62.94,
      "currency": "USD",
      "changePct": -13.5,
      "period": "24 h, 3.12.",
      "note": "Post-Quanten-Upgrade für März 2027 geplant.",
      "source": {
        "name": "The Crypto Times",
        "url": "https://www.cryptotimes.io/2026/12/03/why-solana-crashed-13-today-sell-off-liquidations-and-the-nsas-quantum-warning/"
      }
    }
  }
};
