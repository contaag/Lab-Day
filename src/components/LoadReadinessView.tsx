import React, { useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ReferenceArea,
  Legend,
} from 'recharts';
import { Activity, HeartPulse, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { DailyMetricPoint, ReadinessSummary, WeeklyDisciplineRow } from '../types/intervals';
import { classifyRelForm } from '../services/analytics';

interface Props {
  daily: DailyMetricPoint[];
  readiness: ReadinessSummary;
  weeklySplit: WeeklyDisciplineRow[];
}

export const LoadReadinessView: React.FC<Props> = ({ daily, readiness, weeklySplit }) => {
  const [range, setRange] = useState<30 | 60 | 90>(60);
  const [pmcMode, setPmcMode] = useState<'rel' | 'abs'>('rel');

  const latest = daily[daily.length - 1];
  const prev7 = daily[Math.max(0, daily.length - 8)];
  const ctlDelta7d = latest && prev7 ? Number((latest.ctl - prev7.ctl).toFixed(1)) : 0;
  const relClass = classifyRelForm(latest?.relFormPct ?? 0);
  const visible = daily.slice(-range);
  const lastWeek = weeklySplit[weeklySplit.length - 1];

  const bannerTone =
    readiness.level === 'danger' ? 'danger' : readiness.level === 'warn' ? 'warn' : 'ok';

  return (
    <div>
      <div className="grid-4">
        <div className="card">
          <div className="kpi-label">CTL (Fitness)</div>
          <div className="kpi-value" style={{ color: 'var(--accent)' }}>
            {latest?.ctl ?? '–'}
          </div>
          <div className="kpi-meta">
            7T-Trend: {ctlDelta7d >= 0 ? `+${ctlDelta7d}` : ctlDelta7d} CTL
          </div>
        </div>

        <div className="card">
          <div className="kpi-label">ATL (Ermüdung)</div>
          <div className="kpi-value">{latest?.atl ?? '–'}</div>
          <div className="kpi-meta">Tages-TSS zuletzt: {latest?.tss ?? 0}</div>
        </div>

        <div className="card">
          <div className="kpi-label">Relative Form (% von CTL)</div>
          <div
            className="kpi-value"
            style={{
              color:
                relClass.tone === 'danger'
                  ? 'var(--danger)'
                  : relClass.tone === 'warn'
                    ? 'var(--warn)'
                    : 'var(--accent)',
            }}
          >
            {latest ? `${latest.relFormPct > 0 ? '+' : ''}${latest.relFormPct} %` : '–'}
          </div>
          <div className="kpi-meta">
            {relClass.label} · TSB: {latest?.tsb ?? '–'}
          </div>
        </div>

        <div className="card">
          <div className="kpi-label">ACWR (ATL / CTL)</div>
          <div
            className="kpi-value"
            style={{
              color:
                (latest?.acwr ?? 1) > 1.35
                  ? 'var(--danger)'
                  : (latest?.acwr ?? 1) > 1.25
                    ? 'var(--warn)'
                    : 'var(--text)',
            }}
          >
            {latest?.acwr ?? '–'}
          </div>
          <div className="kpi-meta">Zielkorridor Aufbau: 0.80 – 1.30</div>
        </div>
      </div>

      <div className={`alert-banner ${bannerTone}`}>
        {bannerTone === 'ok' ? (
          <CheckCircle2 size={20} style={{ flexShrink: 0, marginTop: 2 }} />
        ) : (
          <AlertTriangle size={20} style={{ flexShrink: 0, marginTop: 2 }} />
        )}
        <div>
          <strong>{readiness.headline}</strong>
          <div style={{ fontSize: '0.86rem', marginTop: 2 }}>{readiness.detail}</div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 18 }}>
        <div className="card-header">
          <div>
            <h3 className="card-title">
              <Activity size={18} color="var(--accent)" />
              Load-Verlauf & CTL-gekoppeltes Zielband
            </h3>
            <p className="card-sub">
              {pmcMode === 'rel'
                ? 'Relative Form (%) skaliert TSB an deine aktuelle CTL (optimaler Aufbau: -30 % bis -10 %)'
                : 'Klassisches PMC: CTL (Fitness), ATL (Ermüdung) und TSB (Form)'}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <div className="pill-group">
              <button
                className={`pill ${pmcMode === 'rel' ? 'active' : ''}`}
                onClick={() => setPmcMode('rel')}
              >
                Rel. Form %
              </button>
              <button
                className={`pill ${pmcMode === 'abs' ? 'active' : ''}`}
                onClick={() => setPmcMode('abs')}
              >
                CTL / ATL / TSB
              </button>
            </div>
            <div className="pill-group">
              {([30, 60, 90] as const).map((r) => (
                <button
                  key={r}
                  className={`pill ${range === r ? 'active' : ''}`}
                  onClick={() => setRange(r)}
                >
                  {r}T
                </button>
              ))}
            </div>
          </div>
        </div>

        <div style={{ width: '100%', height: 300 }}>
          <ResponsiveContainer>
            {pmcMode === 'rel' ? (
              <ComposedChart data={visible}>
                <CartesianGrid stroke="#2E3833" strokeDasharray="3 3" />
                <XAxis dataKey="label" stroke="#A7B0A9" fontSize={12} />
                <YAxis yAxisId="left" stroke="#C9F64A" fontSize={12} />
                <YAxis yAxisId="right" orientation="right" stroke="#56CCF2" fontSize={12} domain={[-45, 30]} unit="%" />
                <Tooltip contentStyle={{ background: '#171C1A', border: '1px solid #333F3A' }} />
                <Legend />
                <ReferenceArea yAxisId="right" y1={-30} y2={-10} fill="#C9F64A" fillOpacity={0.08} />
                <ReferenceLine yAxisId="right" y={-30} stroke="#FF6B6B" strokeDasharray="4 4" />
                <ReferenceLine yAxisId="right" y={0} stroke="#A7B0A9" strokeDasharray="2 2" />
                <Line yAxisId="left" type="monotone" dataKey="ctl" name="CTL" stroke="#C9F64A" strokeWidth={2.5} dot={false} />
                <Area yAxisId="right" type="monotone" dataKey="relFormPct" name="Rel. Form (%)" stroke="#56CCF2" fill="#56CCF2" fillOpacity={0.14} strokeWidth={2} />
              </ComposedChart>
            ) : (
              <ComposedChart data={visible}>
                <CartesianGrid stroke="#2E3833" strokeDasharray="3 3" />
                <XAxis dataKey="label" stroke="#A7B0A9" fontSize={12} />
                <YAxis stroke="#A7B0A9" fontSize={12} />
                <Tooltip contentStyle={{ background: '#171C1A', border: '1px solid #333F3A' }} />
                <Legend />
                <ReferenceLine y={0} stroke="#A7B0A9" strokeDasharray="3 3" />
                <Line type="monotone" dataKey="ctl" name="CTL (Fitness)" stroke="#C9F64A" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="atl" name="ATL (Ermüdung)" stroke="#FF8A5B" strokeWidth={2} dot={false} />
                <Area type="monotone" dataKey="tsb" name="TSB (Form)" stroke="#56CCF2" fill="#56CCF2" fillOpacity={0.14} />
              </ComposedChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">
                <HeartPulse size={18} color="var(--accent)" />
                Baseline-Abweichungen (7T vs. 60T)
              </h3>
              <p className="card-sub">Warnung erst ab 2 gleichzeitig abweichenden Markern</p>
            </div>
          </div>

          <div className="grid-3" style={{ marginBottom: 14 }}>
            {readiness.markers.map((m) => (
              <div
                key={m.key}
                style={{
                  background: 'var(--bg)',
                  border: `1px solid ${m.isDeviating ? 'var(--warn)' : 'var(--border)'}`,
                  borderRadius: 10,
                  padding: 12,
                }}
              >
                <div className="kpi-label">{m.label}</div>
                <div style={{ fontSize: '1.35rem', fontWeight: 800, margin: '4px 0' }}>
                  {m.recent7d !== null ? `${m.recent7d} ${m.unit}` : '–'}
                </div>
                <div style={{ fontSize: '0.78rem', color: m.isDeviating ? 'var(--warn)' : 'var(--text-muted)' }}>
                  {m.directionText}
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: 2 }}>
                  60T-Ø: {m.baseline60d ?? '–'} ± {m.sd60d ?? '–'}
                </div>
              </div>
            ))}
          </div>

          <div style={{ width: '100%', height: 220 }}>
            <ResponsiveContainer>
              <ComposedChart data={visible}>
                <CartesianGrid stroke="#2E3833" strokeDasharray="3 3" />
                <XAxis dataKey="label" stroke="#A7B0A9" fontSize={11} />
                <YAxis yAxisId="hrv" stroke="#C9F64A" fontSize={11} domain={['auto', 'auto']} />
                <YAxis yAxisId="rhr" orientation="right" stroke="#FF8A5B" fontSize={11} domain={['auto', 'auto']} />
                <Tooltip contentStyle={{ background: '#171C1A', border: '1px solid #333F3A' }} />
                <Legend />
                <Line yAxisId="hrv" type="monotone" dataKey="hrv" name="HRV (ms)" stroke="#C9F64A" strokeWidth={2} dot={false} connectNulls />
                <Line yAxisId="rhr" type="monotone" dataKey="rhr" name="Ruhe-HF (bpm)" stroke="#FF8A5B" strokeWidth={2} dot={false} connectNulls />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Wöchentlicher Disziplin-Split (TSS)</h3>
              <p className="card-sub">
                {lastWeek?.runSpikePct !== null && (lastWeek?.runSpikePct ?? 0) > 25
                  ? `Achtung: Lauf-TSS letzte Woche +${lastWeek?.runSpikePct} % gegenüber Vorwoche`
                  : 'Verteilung Rad / Lauf / Schwimmen / Kraft der letzten Wochen'}
              </p>
            </div>
          </div>

          <div style={{ width: '100%', height: 325 }}>
            <ResponsiveContainer>
              <BarChart data={weeklySplit}>
                <CartesianGrid stroke="#2E3833" strokeDasharray="3 3" />
                <XAxis dataKey="weekLabel" stroke="#A7B0A9" fontSize={11} />
                <YAxis stroke="#A7B0A9" fontSize={11} />
                <Tooltip contentStyle={{ background: '#171C1A', border: '1px solid #333F3A' }} />
                <Legend />
                <Bar dataKey="Bike" name="Rad" stackId="a" fill="#C9F64A" />
                <Bar dataKey="Run" name="Lauf" stackId="a" fill="#FF8A5B" />
                <Bar dataKey="Swim" name="Schwimmen" stackId="a" fill="#56CCF2" />
                <Bar dataKey="Strength" name="Kraft" stackId="a" fill="#B388FF" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
