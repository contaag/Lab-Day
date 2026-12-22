import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Legend,
} from 'recharts';
import { Gauge, Layers } from 'lucide-react';
import { DailyMetricPoint, IntervalsActivity } from '../types/intervals';
import {
  buildDurabilityPoints,
  computeLinearTrendPct,
  detectBackToBackBlocks,
} from '../services/analytics';

interface Props {
  daily: DailyMetricPoint[];
  activities: IntervalsActivity[];
}

export const DurabilityView: React.FC<Props> = ({ daily, activities }) => {
  const [discipline, setDiscipline] = useState<'Bike' | 'Run'>('Bike');
  const [minMinutes, setMinMinutes] = useState<number>(60);

  const points = useMemo(
    () => buildDurabilityPoints(activities, discipline, minMinutes),
    [activities, discipline, minMinutes]
  );

  const efValues = points.map((p) => p.ef).filter((v): v is number => v !== null);
  const efTrendPct = computeLinearTrendPct(efValues);

  const decoupVals = points.map((p) => p.decoupling).filter((v): v is number => v !== null);
  const avgDecoup = decoupVals.length
    ? Number((decoupVals.reduce((a, b) => a + b, 0) / decoupVals.length).toFixed(1))
    : null;

  const blocks = useMemo(() => detectBackToBackBlocks(daily, activities), [daily, activities]);

  return (
    <div>
      <div className="card" style={{ marginBottom: 18 }}>
        <div className="card-header" style={{ marginBottom: 0 }}>
          <div>
            <h3 className="card-title">
              <Gauge size={18} color="var(--accent)" />
              Durabilität: Aerobic Decoupling & Efficiency Factor (EF)
            </h3>
            <p className="card-sub">
              Ziel für Ultra & Langdistanz: Decoupling &lt; 5 % bei steigendem EF über lange Einheiten
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <div className="pill-group">
              <button
                className={`pill ${discipline === 'Bike' ? 'active' : ''}`}
                onClick={() => setDiscipline('Bike')}
              >
                Rad (Pw:Hr)
              </button>
              <button
                className={`pill ${discipline === 'Run' ? 'active' : ''}`}
                onClick={() => setDiscipline('Run')}
              >
                Lauf (Pa:Hr)
              </button>
            </div>
            <div className="pill-group">
              {[45, 60, 90, 120].map((m) => (
                <button
                  key={m}
                  className={`pill ${minMinutes === m ? 'active' : ''}`}
                  onClick={() => setMinMinutes(m)}
                >
                  ≥ {m} min
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="grid-3">
        <div className="card">
          <div className="kpi-label">Gefilterte Einheiten</div>
          <div className="kpi-value">{points.length}</div>
          <div className="kpi-meta">{discipline === 'Bike' ? 'Rad' : 'Lauf'} ≥ {minMinutes} min</div>
        </div>

        <div className="card">
          <div className="kpi-label">EF-Trend (Gesamtzeitraum)</div>
          <div
            className="kpi-value"
            style={{
              color:
                efTrendPct === null
                  ? 'var(--text)'
                  : efTrendPct >= 1
                    ? 'var(--accent)'
                    : efTrendPct <= -2
                      ? 'var(--danger)'
                      : 'var(--warn)',
            }}
          >
            {efTrendPct !== null ? `${efTrendPct > 0 ? '+' : ''}${efTrendPct} %` : '–'}
          </div>
          <div className="kpi-meta">Lineare Regression über gefilterte Einheiten</div>
        </div>

        <div className="card">
          <div className="kpi-label">Ø Aerobic Decoupling</div>
          <div
            className="kpi-value"
            style={{
              color:
                avgDecoup === null
                  ? 'var(--text)'
                  : avgDecoup <= 5
                    ? 'var(--accent)'
                    : 'var(--warn)',
            }}
          >
            {avgDecoup !== null ? `${avgDecoup} %` : '–'}
          </div>
          <div className="kpi-meta">Referenzmarke für solide Grundlagen-Durabilität: ≤ 5.0 %</div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 18 }}>
        <div className="card-header">
          <h3 className="card-title">EF- & Decoupling-Verlauf</h3>
        </div>
        {points.length === 0 ? (
          <p className="card-sub">
            Keine passenden Einheiten für diesen Filter gefunden. Verringere die Mindestdauer.
          </p>
        ) : (
          <div style={{ width: '100%', height: 300 }}>
            <ResponsiveContainer>
              <ComposedChart data={points}>
                <CartesianGrid stroke="#2E3833" strokeDasharray="3 3" />
                <XAxis dataKey="label" stroke="#A7B0A9" fontSize={11} />
                <YAxis yAxisId="ef" stroke="#C9F64A" fontSize={12} domain={['auto', 'auto']} />
                <YAxis yAxisId="dec" orientation="right" stroke="#FF8A5B" fontSize={12} unit="%" />
                <Tooltip contentStyle={{ background: '#171C1A', border: '1px solid #333F3A' }} />
                <Legend />
                <ReferenceLine yAxisId="dec" y={5} stroke="#FF6B6B" strokeDasharray="4 4" label={{ value: '5% Ziel', fill: '#FF6B6B', fontSize: 11 }} />
                <Bar yAxisId="dec" dataKey="decoupling" name="Decoupling (%)" fill="#FF8A5B" fillOpacity={0.45} />
                <Line yAxisId="ef" type="monotone" dataKey="ef" name="Efficiency Factor (EF)" stroke="#C9F64A" strokeWidth={2.5} dot={{ r: 3 }} connectNulls />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">
              <Layers size={18} color="var(--accent)" />
              Back-to-Back-Belastungsblöcke & 48h-Erholung
            </h3>
            <p className="card-sub">
              Erkennt automatisch 2–4 aufeinanderfolgende Belastungstage (≥ 165 TSS gesamt) und prüft HRV/Ruhe-HF danach
            </p>
          </div>
        </div>

        {blocks.length === 0 ? (
          <p className="card-sub">Noch keine mehrtägigen Belastungsblöcke im Zeitraum erkannt.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Zeitraum</th>
                  <th>Tage</th>
                  <th>Gesamt-TSS</th>
                  <th>Einheiten</th>
                  <th>HRV 48h danach</th>
                  <th>Ruhe-HF 48h danach</th>
                </tr>
              </thead>
              <tbody>
                {blocks.map((b) => (
                  <tr key={b.startDate}>
                    <td>
                      {b.startDate} → {b.endDate}
                    </td>
                    <td>{b.days}T</td>
                    <td>
                      <strong style={{ color: 'var(--accent)' }}>{b.totalTss}</strong>
                    </td>
                    <td style={{ color: 'var(--text-muted)', maxWidth: 340 }}>
                      {b.sessions.join(' · ')}
                    </td>
                    <td
                      style={{
                        color:
                          b.hrvDelta48h === null
                            ? 'var(--text-muted)'
                            : b.hrvDelta48h < -5
                              ? 'var(--warn)'
                              : 'var(--accent)',
                      }}
                    >
                      {b.hrvDelta48h !== null ? `${b.hrvDelta48h > 0 ? '+' : ''}${b.hrvDelta48h} ms` : '–'}
                    </td>
                    <td
                      style={{
                        color:
                          b.rhrDelta48h === null
                            ? 'var(--text-muted)'
                            : b.rhrDelta48h > 2.5
                              ? 'var(--warn)'
                              : 'var(--accent)',
                      }}
                    >
                      {b.rhrDelta48h !== null ? `${b.rhrDelta48h > 0 ? '+' : ''}${b.rhrDelta48h} bpm` : '–'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
