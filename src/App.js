import React, { useState, useEffect, useCallback, useRef } from 'react';

const API = process.env.REACT_APP_API_URL || 'http://localhost:8000';

/* ── colour helpers ─────────────────────────────────────── */
const sig = (s) => s === 'BUY' ? '#22c55e' : s === 'SELL' ? '#ef4444' : '#94a3b8';
const pnl = (v) => v > 0 ? '#22c55e' : v < 0 ? '#ef4444' : '#94a3b8';

/* ── tiny card component ────────────────────────────────── */
const Card = ({ children, style = {} }) => (
  <div style={{ background: '#1e293b', borderRadius: 12, padding: 16,
                border: '1px solid #334155', ...style }}>
    {children}
  </div>
);

/* ── badge ──────────────────────────────────────────────── */
const Badge = ({ label, color }) => (
  <span style={{ background: color + '22', color, border: `1px solid ${color}44`,
                 borderRadius: 6, padding: '2px 8px', fontSize: 12, fontWeight: 700 }}>
    {label}
  </span>
);

/* ═══════════════════════════════════════════════════════════
   MAIN APP
════════════════════════════════════════════════════════════ */
export default function App() {
  const [tab, setTab]           = useState('scanner');
  const [scanData, setScanData] = useState([]);
  const [account, setAccount]   = useState(null);
  const [botStatus, setBotStatus] = useState({ bot_enabled: false, strategy: 'default' });
  const [strategies, setStrategies] = useState({ strategies: {}, current: 'default' });
  const [journal, setJournal]   = useState([]);
  const [backtest, setBacktest] = useState(null);
  const [health, setHealth]     = useState(null);
  const [loading, setLoading]   = useState({});
  const [error, setError]       = useState(null);
  const [btSymbol, setBtSymbol] = useState('AAPL');
  const [newNote, setNewNote]   = useState({ title:'', notes:'', symbol:'', outcome:'' });
  const [interval, setInterval_] = useState('15m');
  const ws = useRef(null);

  /* ── fetch helpers ──────────────────────────────────────── */
  const load = useCallback(async (key, url, setter) => {
    setLoading(l => ({ ...l, [key]: true }));
    try {
      const r = await fetch(API + url);
      if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
      setter(await r.json());
      setError(null);
    } catch (e) {
      setError(`${key}: ${e.message}`);
    } finally {
      setLoading(l => ({ ...l, [key]: false }));
    }
  }, []);

  const post = useCallback(async (url, setter) => {
    try {
      const r = await fetch(API + url, { method: 'POST' });
      setter(await r.json());
    } catch (e) { setError(e.message); }
  }, []);

  /* ── initial loads ──────────────────────────────────────── */
  useEffect(() => {
    load('scan',       `/scan?interval=${interval}`,  setScanData.bind(null, d => d.results || []));
    load('account',    '/account',                    setAccount);
    load('bot',        '/bot/status',                 setBotStatus);
    load('strategies', '/strategies',                 setStrategies);
    load('journal',    '/journal',                    d => setJournal(d.entries || []));
    load('health',     '/health',                     setHealth);
  // eslint-disable-next-line
  }, [interval]);

  /* ── WebSocket ───────────────────────────────────────────── */
  useEffect(() => {
    const url = API.replace('https','wss').replace('http','ws') + '/ws';
    try {
      ws.current = new WebSocket(url);
      ws.current.onmessage = (e) => {
        const msg = JSON.parse(e.data);
        if (msg.type === 'market_update') {
          setScanData(prev => {
            const idx = prev.findIndex(x => x.symbol === msg.data.symbol);
            if (idx >= 0) { const n = [...prev]; n[idx] = msg.data; return n; }
            return [msg.data, ...prev];
          });
        }
      };
    } catch (_) {}
    return () => ws.current?.close();
  }, []);

  /* ── actions ─────────────────────────────────────────────── */
  const toggleBot = () => {
    const url = botStatus.bot_enabled ? '/bot/stop' : '/bot/start';
    post(url, d => { setBotStatus(d); });
  };

  const switchStrategy = (name) => {
    post(`/strategy/${name}`, () => load('strategies','/strategies', setStrategies));
  };

  const runBacktest = () => {
    load('backtest', `/backtest/${btSymbol}?interval=1d`, setBacktest);
  };

  const submitJournal = async () => {
    if (!newNote.title || !newNote.notes) return;
    try {
      await fetch(API + '/journal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newNote),
      });
      setNewNote({ title:'', notes:'', symbol:'', outcome:'' });
      load('journal', '/journal', d => setJournal(d.entries || []));
    } catch (e) { setError(e.message); }
  };

  /* ── styles ──────────────────────────────────────────────── */
  const S = {
    app:  { background: '#0f172a', minHeight: '100vh', color: '#e2e8f0',
             fontFamily: 'system-ui, sans-serif', fontSize: 14 },
    nav:  { background: '#1e293b', borderBottom: '1px solid #334155',
             display: 'flex', alignItems: 'center', padding: '0 20px', gap: 4 },
    logo: { color: '#38bdf8', fontWeight: 800, fontSize: 18, marginRight: 24 },
    tab:  (active) => ({
      padding: '14px 16px', cursor: 'pointer', border: 'none',
      background: 'none', color: active ? '#38bdf8' : '#64748b',
      borderBottom: active ? '2px solid #38bdf8' : '2px solid transparent',
      fontWeight: active ? 700 : 400, fontSize: 13,
    }),
    main: { padding: 20, maxWidth: 1200, margin: '0 auto' },
    grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(260px,1fr))', gap: 12 },
    btn:  (color='#38bdf8') => ({
      background: color, color: '#0f172a', border: 'none', borderRadius: 8,
      padding: '8px 16px', cursor: 'pointer', fontWeight: 700, fontSize: 13,
    }),
    input: { background: '#0f172a', border: '1px solid #334155', borderRadius: 8,
              color: '#e2e8f0', padding: '8px 12px', fontSize: 13 },
    label: { color: '#64748b', fontSize: 12, marginBottom: 4, display: 'block' },
    h2:   { margin: '0 0 16px', fontSize: 16, color: '#f1f5f9' },
    row:  { display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  };

  const TABS = ['scanner','account','bot','strategies','backtest','journal','health'];

  /* ─────────────────────────────────────────────────────────── */
  return (
    <div style={S.app}>

      {/* NAV */}
      <nav style={S.nav}>
        <span style={S.logo}>📈 TradingScan</span>
        {TABS.map(t => (
          <button key={t} style={S.tab(tab===t)} onClick={() => setTab(t)}>
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
        <div style={{ marginLeft:'auto', display:'flex', alignItems:'center', gap: 8 }}>
          <Badge label={botStatus.bot_enabled ? '🤖 BOT ON' : '🤖 BOT OFF'}
                 color={botStatus.bot_enabled ? '#22c55e' : '#64748b'} />
        </div>
      </nav>

      {/* ERROR BANNER */}
      {error && (
        <div style={{ background:'#7f1d1d', padding:'8px 20px', color:'#fca5a5',
                      display:'flex', justifyContent:'space-between' }}>
          ⚠️ {error}
          <button onClick={() => setError(null)}
                  style={{ background:'none', border:'none', color:'#fca5a5', cursor:'pointer' }}>
            ✕
          </button>
        </div>
      )}

      <main style={S.main}>

        {/* ── SCANNER TAB ─────────────────────────────────────── */}
        {tab === 'scanner' && (
          <>
            <div style={{ ...S.row, marginBottom: 16 }}>
              <h2 style={{ ...S.h2, margin: 0 }}>Market Scanner</h2>
              <select value={interval} onChange={e => setInterval_(e.target.value)} style={S.input}>
                {['1m','5m','15m','30m','1h','4h','1d','1wk','1mo'].map(i =>
                  <option key={i} value={i}>{i}</option>)}
              </select>
              <button style={S.btn()} onClick={() =>
                load('scan', `/scan?interval=${interval}`, d => setScanData(d.results || []))}>
                {loading.scan ? '⟳ Scanning...' : '↻ Refresh'}
              </button>
            </div>

            {scanData.length === 0 && !loading.scan && (
              <Card>
                <p style={{ color:'#94a3b8', margin:0 }}>
                  No data yet. Check the <strong>Health</strong> tab if this persists.
                </p>
              </Card>
            )}

            <div style={S.grid}>
              {scanData.map(item => item.error ? (
                <Card key={item.symbol} style={{ borderColor:'#7f1d1d' }}>
                  <div style={{ color:'#f87171', fontWeight:700 }}>{item.symbol}</div>
                  <div style={{ color:'#94a3b8', fontSize:12, marginTop:4 }}>
                    Data unavailable — check Health tab
                  </div>
                </Card>
              ) : (
                <Card key={item.symbol}>
                  <div style={{ display:'flex', justifyContent:'space-between', marginBottom:8 }}>
                    <span style={{ fontWeight:800, fontSize:15 }}>{item.symbol}</span>
                    <Badge label={item.signal} color={sig(item.signal)} />
                  </div>
                  <div style={{ fontSize:22, fontWeight:800, color:'#f1f5f9', marginBottom:8 }}>
                    ${item.price?.toLocaleString()}
                  </div>
                  <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:4, color:'#94a3b8', fontSize:12 }}>
                    <span>RSI: <strong style={{ color:'#e2e8f0' }}>{item.rsi}</strong></span>
                    <span>EMA20: <strong style={{ color:'#e2e8f0' }}>{item.ema20}</strong></span>
                    <span>H: {item.high}</span>
                    <span>L: {item.low}</span>
                    <span>Vol: {item.volume?.toLocaleString?.() ?? item.volume}</span>
                    <span style={{ color:'#475569' }}>{item.source}</span>
                  </div>
                </Card>
              ))}
            </div>
          </>
        )}

        {/* ── ACCOUNT TAB ─────────────────────────────────────── */}
        {tab === 'account' && account && (
          <>
            <h2 style={S.h2}>Demo Account</h2>
            <div style={{ ...S.grid, marginBottom: 20 }}>
              <Card>
                <div style={S.label}>Cash Balance</div>
                <div style={{ fontSize:24, fontWeight:800, color:'#22c55e' }}>
                  ${account.balance?.toLocaleString('en-US',{minimumFractionDigits:2})}
                </div>
              </Card>
              <Card>
                <div style={S.label}>Total Portfolio Value</div>
                <div style={{ fontSize:24, fontWeight:800, color:'#38bdf8' }}>
                  ${account.total_value?.toLocaleString('en-US',{minimumFractionDigits:2})}
                </div>
              </Card>
              <Card>
                <div style={S.label}>Open Positions</div>
                <div style={{ fontSize:24, fontWeight:800 }}>{account.positions?.length ?? 0}</div>
              </Card>
              <Card>
                <div style={S.label}>Total Trades</div>
                <div style={{ fontSize:24, fontWeight:800 }}>{account.trade_history?.length ?? 0}</div>
              </Card>
            </div>

            {account.positions?.length > 0 && (
              <>
                <h2 style={S.h2}>Open Positions</h2>
                <Card>
                  <table style={{ width:'100%', borderCollapse:'collapse' }}>
                    <thead>
                      <tr style={{ color:'#64748b', fontSize:12, textAlign:'left' }}>
                        {['Symbol','Qty','Entry','Current','P&L'].map(h =>
                          <th key={h} style={{ padding:'4px 8px' }}>{h}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {account.positions.map((p,i) => (
                        <tr key={i} style={{ borderTop:'1px solid #334155' }}>
                          <td style={{ padding:'8px' }}><strong>{p.symbol}</strong></td>
                          <td style={{ padding:'8px' }}>{p.qty}</td>
                          <td style={{ padding:'8px' }}>${p.entry_price}</td>
                          <td style={{ padding:'8px' }}>${p.current_price}</td>
                          <td style={{ padding:'8px', color: pnl(p.unrealized_pnl) }}>
                            {p.unrealized_pnl > 0 ? '+' : ''}{p.unrealized_pnl}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Card>
              </>
            )}

            {account.trade_history?.length > 0 && (
              <>
                <h2 style={{ ...S.h2, marginTop:20 }}>Recent Trades</h2>
                <Card>
                  <table style={{ width:'100%', borderCollapse:'collapse' }}>
                    <thead>
                      <tr style={{ color:'#64748b', fontSize:12, textAlign:'left' }}>
                        {['Type','Symbol','Qty','Price','Time'].map(h =>
                          <th key={h} style={{ padding:'4px 8px' }}>{h}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {[...account.trade_history].reverse().slice(0,20).map((t,i) => (
                        <tr key={i} style={{ borderTop:'1px solid #334155' }}>
                          <td style={{ padding:'8px' }}>
                            <Badge label={t.type} color={t.type==='BUY'?'#22c55e':'#ef4444'} />
                          </td>
                          <td style={{ padding:'8px' }}>{t.symbol}</td>
                          <td style={{ padding:'8px' }}>{t.qty}</td>
                          <td style={{ padding:'8px' }}>${t.price}</td>
                          <td style={{ padding:'8px', color:'#64748b', fontSize:12 }}>
                            {new Date(t.time).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Card>
              </>
            )}
          </>
        )}

        {/* ── BOT TAB ─────────────────────────────────────────── */}
        {tab === 'bot' && (
          <>
            <h2 style={S.h2}>Bot Control</h2>
            <Card style={{ maxWidth: 480 }}>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:16 }}>
                <div>
                  <div style={{ fontWeight:700, fontSize:16 }}>Automated Trading Bot</div>
                  <div style={{ color:'#64748b', marginTop:4, fontSize:13 }}>
                    Uses your active strategy to scan and trade automatically every 60 seconds.
                  </div>
                </div>
                <Badge label={botStatus.bot_enabled ? 'RUNNING' : 'STOPPED'}
                       color={botStatus.bot_enabled ? '#22c55e' : '#64748b'} />
              </div>
              <button style={S.btn(botStatus.bot_enabled ? '#ef4444' : '#22c55e')} onClick={toggleBot}>
                {botStatus.bot_enabled ? '⏹ Stop Bot' : '▶ Start Bot'}
              </button>
              <div style={{ marginTop:16, padding:12, background:'#0f172a', borderRadius:8,
                             color:'#64748b', fontSize:12, lineHeight:1.6 }}>
                ⚠️ This uses your <strong style={{ color:'#e2e8f0' }}>demo account only</strong>.
                No real money is involved. The bot buys/sells virtual positions based on RSI + EMA signals.
              </div>
            </Card>
          </>
        )}

        {/* ── STRATEGIES TAB ──────────────────────────────────── */}
        {tab === 'strategies' && (
          <>
            <h2 style={S.h2}>Trading Strategies</h2>
            <div style={S.grid}>
              {Object.entries(strategies.strategies || {}).map(([name, desc]) => (
                <Card key={name} style={{
                  borderColor: strategies.current === name ? '#38bdf8' : '#334155',
                  cursor: 'pointer',
                }} onClick={() => switchStrategy(name)}>
                  <div style={{ display:'flex', justifyContent:'space-between', marginBottom:8 }}>
                    <span style={{ fontWeight:700, textTransform:'capitalize' }}>{name}</span>
                    {strategies.current === name &&
                      <Badge label="Active" color="#38bdf8" />}
                  </div>
                  <div style={{ color:'#94a3b8', fontSize:13 }}>{desc}</div>
                </Card>
              ))}
            </div>
          </>
        )}

        {/* ── BACKTEST TAB ────────────────────────────────────── */}
        {tab === 'backtest' && (
          <>
            <h2 style={S.h2}>Backtesting (1 year of daily data)</h2>
            <Card style={{ maxWidth:500, marginBottom:20 }}>
              <div style={{ ...S.row, marginBottom:12 }}>
                <div>
                  <label style={S.label}>Symbol</label>
                  <input value={btSymbol} onChange={e => setBtSymbol(e.target.value.toUpperCase())}
                         style={{ ...S.input, width:100 }} />
                </div>
                <div style={{ paddingTop:18 }}>
                  <button style={S.btn()} onClick={runBacktest}>
                    {loading.backtest ? 'Running...' : '▶ Run Backtest'}
                  </button>
                </div>
              </div>
            </Card>
            {backtest && (
              <Card>
                <div style={{ ...S.grid, gridTemplateColumns:'repeat(auto-fill,minmax(180px,1fr))', marginBottom:16 }}>
                  {[
                    ['Symbol',          backtest.symbol],
                    ['Initial',         '$' + backtest.initial_balance?.toLocaleString()],
                    ['Final Value',     '$' + backtest.final_value?.toLocaleString()],
                    ['Return',          backtest.return_pct + '%'],
                    ['Total Trades',    backtest.total_trades],
                  ].map(([k,v]) => (
                    <div key={k} style={{ padding:'12px 0' }}>
                      <div style={S.label}>{k}</div>
                      <div style={{ fontSize:18, fontWeight:700,
                                    color: k==='Return' ? pnl(backtest.return_pct) : '#f1f5f9' }}>
                        {v}
                      </div>
                    </div>
                  ))}
                </div>
                {backtest.sample_trades?.length > 0 && (
                  <>
                    <div style={{ color:'#64748b', fontSize:12, marginBottom:8 }}>
                      Last {backtest.sample_trades.length} trades
                    </div>
                    <table style={{ width:'100%', borderCollapse:'collapse' }}>
                      <thead>
                        <tr style={{ color:'#64748b', fontSize:12, textAlign:'left' }}>
                          {['Type','Price','Shares'].map(h =>
                            <th key={h} style={{ padding:'4px 8px' }}>{h}</th>)}
                        </tr>
                      </thead>
                      <tbody>
                        {backtest.sample_trades.map((t,i) => (
                          <tr key={i} style={{ borderTop:'1px solid #334155' }}>
                            <td style={{ padding:'8px' }}>
                              <Badge label={t.type} color={t.type==='BUY'?'#22c55e':'#ef4444'} />
                            </td>
                            <td style={{ padding:'8px' }}>${t.price?.toFixed(2)}</td>
                            <td style={{ padding:'8px' }}>{t.shares}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </>
                )}
              </Card>
            )}
          </>
        )}

        {/* ── JOURNAL TAB ─────────────────────────────────────── */}
        {tab === 'journal' && (
          <>
            <h2 style={S.h2}>Trading Journal</h2>
            <Card style={{ maxWidth:540, marginBottom:20 }}>
              <h3 style={{ margin:'0 0 12px', color:'#94a3b8', fontSize:13, fontWeight:600 }}>
                NEW ENTRY
              </h3>
              {[
                ['Title *',    'title',   'Trade thesis or setup name'],
                ['Symbol',     'symbol',  'AAPL, BTC-USD, …'],
                ['Outcome',    'outcome', 'Win / Loss / Neutral'],
              ].map(([label, key, placeholder]) => (
                <div key={key} style={{ marginBottom:10 }}>
                  <label style={S.label}>{label}</label>
                  <input value={newNote[key]} placeholder={placeholder}
                         onChange={e => setNewNote(n => ({ ...n, [key]: e.target.value }))}
                         style={{ ...S.input, width:'100%', boxSizing:'border-box' }} />
                </div>
              ))}
              <div style={{ marginBottom:12 }}>
                <label style={S.label}>Notes *</label>
                <textarea value={newNote.notes} rows={4}
                  onChange={e => setNewNote(n => ({ ...n, notes: e.target.value }))}
                  placeholder="What happened? What would you do differently?"
                  style={{ ...S.input, width:'100%', boxSizing:'border-box', resize:'vertical' }} />
              </div>
              <button style={S.btn()} onClick={submitJournal}>+ Add Entry</button>
            </Card>

            {journal.map(e => (
              <Card key={e.id} style={{ maxWidth:540, marginBottom:12 }}>
                <div style={{ display:'flex', justifyContent:'space-between', marginBottom:8 }}>
                  <strong>{e.title}</strong>
                  <div style={{ display:'flex', gap:8 }}>
                    {e.symbol  && <Badge label={e.symbol}  color="#38bdf8" />}
                    {e.outcome && <Badge label={e.outcome}
                      color={e.outcome.toLowerCase().includes('win') ? '#22c55e'
                           : e.outcome.toLowerCase().includes('loss') ? '#ef4444' : '#94a3b8'} />}
                  </div>
                </div>
                <div style={{ color:'#94a3b8', lineHeight:1.6 }}>{e.notes}</div>
                <div style={{ color:'#475569', fontSize:11, marginTop:8 }}>
                  {new Date(e.created_at).toLocaleString()}
                </div>
              </Card>
            ))}
          </>
        )}

        {/* ── HEALTH TAB ──────────────────────────────────────── */}
        {tab === 'health' && (
          <>
            <div style={{ ...S.row, marginBottom:16 }}>
              <h2 style={{ ...S.h2, margin:0 }}>System Health</h2>
              <button style={S.btn()} onClick={() => load('health','/health',setHealth)}>
                {loading.health ? '⟳ Checking...' : '↻ Re-check'}
              </button>
            </div>
            {health && (
              <>
                <Card style={{ marginBottom:16 }}>
                  <div style={{ fontSize:20, fontWeight:800 }}>{health.overall}</div>
                  {health.failures?.length > 0 && (
                    <div style={{ color:'#f87171', marginTop:8 }}>
                      Issues: {health.failures.join(', ')}
                    </div>
                  )}
                  <div style={{ color:'#475569', fontSize:12, marginTop:4 }}>
                    Checked at {new Date(health.timestamp).toLocaleString()}
                  </div>
                </Card>
                <div style={S.grid}>
                  {Object.entries(health.checks || {}).map(([key, val]) => (
                    <Card key={key} style={{
                      borderColor: val.status === 'ok' ? '#166534'
                                 : val.status === 'skipped' ? '#334155' : '#7f1d1d'
                    }}>
                      <div style={{ display:'flex', justifyContent:'space-between', marginBottom:8 }}>
                        <span style={{ fontWeight:700, textTransform:'uppercase', fontSize:11,
                                       color:'#94a3b8' }}>{key}</span>
                        <Badge label={val.status}
                               color={val.status==='ok'?'#22c55e':val.status==='skipped'?'#64748b':'#ef4444'} />
                      </div>
                      {Object.entries(val).filter(([k]) => k !== 'status').map(([k,v]) => (
                        <div key={k} style={{ fontSize:12, marginTop:4,
                                              color: k==='fix'?'#fbbf24':'#94a3b8' }}>
                          <strong style={{ color:'#64748b' }}>{k}:</strong>{' '}
                          {typeof v === 'object' ? JSON.stringify(v) : String(v)}
                        </div>
                      ))}
                    </Card>
                  ))}
                </div>
              </>
            )}
          </>
        )}

      </main>
    </div>
  );
}
