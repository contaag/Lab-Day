import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Legend,
} from 'recharts';
import { Flag, Copy, RotateCcw } from 'lucide-react';
import { DailyMetricPoint, PeakEvent } from '../types/intervals';
import { simulateTaper } from '../services/analytics';

interface Props {
  latest: DailyMetricPoint;
}

const PEAKS_KEY = 'utc_peaks_v1';

const DEFAULT_PEAKS: PeakEvent[] = [
  { id: 'ultra', name: '4-Tage-Ultra (Mai)', date: '2027-05-14', targetCtl: 85, targetRelForm: 8 },
  { id: 'ostseeman', name: 'OstseeMan (Langdistanz)', date: '2027-08-01', targetCtl: 95, targetRelForm: 12 },
];

function loadPeaks(): PeakEvent[] {
  try {
    const raw = localStorage.getItem(PEAKS_KEY);
    return raw ? JSON.parse(raw) : DEFAULT_PEAKS;
  } catch {
    return DEFAULT_PEAKS;
  }
}

function daysBetween(fromIso: string, toIso: string): number {
  const a = new Date(fromIso + 'T12:00:00').getTime();
  const b = new Date(toIso + 'T12:00:00').getTime();
  return Math.round((b - a) / 86400000);
}

export const DualPeakSimulator: React.FC<Props> = ({ latest }) => {
  const [peaks, setPeaks] = useState<PeakEvent[]>(loadPeaks);
  const baseWeekly = Math.max(300, Math.round((latest.ctl * 7.2) / 10) * 10);

  const buildDefault12w = (base: number) => [
    base,
    base + 40,
    base + 80,
    Math.round(base * 0.72),
    base + 60,
    base + 100,
    base + 130,
    Math.round(base * 0.75),
    base + 90,
    base + 120,
    Math.round(base * 0.68),
    Math.round(base * 0.45),
  ];

  const [weeks, setWeeks] = useState<number[]>(() => buildDefault12w(baseWeekly));
  const [planA, setPlanA] = useState<number[] | undefined>(undefined);

  const updatePeak = (idx: number, patch: Partial<PeakEvent>) => {
    const next = peaks.map((p, i) => (i === idx ? { ...p, ...patch } : p));
    setPeaks(next);
    localStorage.setItem(PEAKS_KEY, JSON.stringify(next));
  };

  const simData = useMemo(
    () => simulateTaper(latest.date, latest.ctl, latest.atl, weeks, planA),
    [latest.date, latest.ctl, latest.atl, weeks, planA]
  );

  const endPoint = simData[simData.length - 1];
  const maxAcwr = Math.max(...simData.map((d) => d.acwr));

  const applyPreset = (kind: '3to1' | 'camp' | 'sick' | 'taper') => {
    if (kind === '3to1') {
      setWeeks(buildDefault12w(baseWeekly));
    } else if (kind === 'camp') {
      const next = [...weeks];
      next[2] = Math.round(baseWeekly * 1.45);
      next[3] = Math.round(baseWeekly * 1.35);
      next[4] = Math.round(baseWeekly * 0.65);
      setWeeks(next);
    } else if (kind === 'sick') {
      const next = [...weeks];
      next[1] = Math.round(baseWeekly * 0.25);
      next[2] = Math.round(baseWeekly * 0.75);
      setWeeks(next);
    } else if (kind === 'taper') {
      const next = [...weeks];
      next[next.length - 2] = Math.round(baseWeekly * 0.65);
      next[next.length - 1] = Math.round(baseWeekly * 0.4);
      setWeeks(next);
    }
  };

  return (
    <div>
      <div className="grid-2">
        {peaks.map((peak, idx) => {
          const daysLeft = daysBetween(latest.date, peak.date);
          const simMatch = simData.find((d) => d.date === peak.date);
          return (
            <div className="card" key={peak.id}>
              <div className="card-header">
                <h3 className="card-title">
                  <Flag size={17} color="var(--accent)" />
                  Peak {idx === 0 ? 'A' : 'B'}: {peak.name}
                </h3>
                <span className="badge live">
                  {daysLeft > 0 ? `in ${daysLeft} Tagen` : 'Erreicht'}
                </span>
              </div>

              <div className="grid-3" style={{ marginBottom: 10 }}>
                <div>
                  <label className="kpi-label">Name</label>
                  <input
                    className="input"
                    value={peak.name}
                    onChange={(e) => updatePeak(idx, { name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="kpi-label">Renntag</label>
                  <input
                    className="input"
                    type="date"
                    value={peak.date}
                    onChange={(e) => updatePeak(idx, { date: e.target.value })}
                  />
                </div>
                <div>
                  <label className="kpi-label">Ziel-CTL</label>
                  <input
                    className="input"
                    type="number"
                    value={peak.targetCtl}
                    onChange={(e) => updatePeak(idx, { targetCtl: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                {simMatch ? (
                  <>
                    Projektion am Renntag: <strong>CTL {simMatch.ctl}</strong> ·{' '}
                    <strong>
                      Rel. Form {simMatch.relFormPct > 0 ? '+' : ''}
                      {simMatch.relFormPct} %
                    </strong>{' '}
                    · TSB {simMatch.tsb}
                  </>
                ) : (
                  <>
                    Benötigter CTL-Aufbau bis Ziel:{' '}
                    <strong>{(peak.targetCtl - latest.ctl).toFixed(1)} CTL</strong> (
                    {daysLeft > 7
                      ? `${((peak.targetCtl - latest.ctl) / (daysLeft / 7)).toFixed(1)} CTL/Woche`
                      : '–'}
                    )
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="card" style={{ marginBottom: 18 }}>
        <div className="card-header">
          <div>
            <h3 className="card-title">12-Wochen-Projektion & Szenario-Vergleich</h3>
            <p className="card-sub">
              Ende Woche 12: <strong>CTL {endPoint?.ctl}</strong> ·{' '}
              <strong>Rel. Form {endPoint?.relFormPct}%</strong> · Max ACWR:{' '}
              <strong style={{ color: maxAcwr > 1.35 ? 'var(--danger)' : 'var(--accent)' }}>
                {maxAcwr}
              </strong>
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-primary" onClick={() => setPlanA([...weeks])}>
              <Copy size={14} />
              Als Plan A einfrieren
            </button>
            {planA && (
              <button className="btn" onClick={() => setPlanA(undefined)}>
                <RotateCcw size={14} />
                Plan A entfernen
              </button>
            )}
          </div>
        </div>

        <div style={{ width: '100%', height: 300 }}>
          <ResponsiveContainer>
            <ComposedChart data={simData}>
              <CartesianGrid stroke="#2E3833" strokeDasharray="3 3" />
              <XAxis dataKey="label" stroke="#A7B0A9" fontSize={11} interval={6} />
              <YAxis yAxisId="ctl" stroke="#C9F64A" fontSize={12} />
              <YAxis yAxisId="form" orientation="right" stroke="#56CCF2" fontSize={12} domain={[-45, 30]} unit="%" />
              <Tooltip contentStyle={{ background: '#171C1A', border: '1px solid #333F3A' }} />
              <Legend />
              <ReferenceLine yAxisId="form" y={-30} stroke="#FF6B6B" strokeDasharray="4 4" />
              <ReferenceLine yAxisId="form" y={10} stroke="#C9F64A" strokeDasharray="3 3" />
              <Line yAxisId="ctl" type="monotone" dataKey="ctl" name="CTL (Aktuell / Plan B)" stroke="#C9F64A" strokeWidth={2.5} dot={false} />
              {planA && (
                <Line yAxisId="ctl" type="monotone" dataKey="ctlPlanA" name="CTL (Plan A)" stroke="#F3F0E7" strokeDasharray="5 5" strokeWidth={1.8} dot={false} />
              )}
              <Line yAxisId="form" type="monotone" dataKey="relFormPct" name="Rel. Form % (Plan B)" stroke="#56CCF2" strokeWidth={2} dot={false} />
              {planA && (
                <Line yAxisId="form" type="monotone" dataKey="relFormPlanA" name="Rel. Form % (Plan A)" stroke="#FF8A5B" strokeDasharray="4 4" strokeWidth={1.6} dot={false} />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Interaktiver Wochen-TSS-Planer</h3>
            <p className="card-sub">
              Ziehe die Regler oder teste Szenarien (z. B. zuerst „Als Plan A einfrieren“, dann „Krankheitswoche“ klicken)
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn" onClick={() => applyPreset('3to1')}>3:1 Aufbau</button>
            <button className="btn" onClick={() => applyPreset('camp')}>Trainingslager (+45 %)</button>
            <button className="btn" onClick={() => applyPreset('sick')}>Krankheitswoche (-75 %)</button>
            <button className="btn" onClick={() => applyPreset('taper')}>2W-Taper</button>
          </div>
        </div>

        <div className="slider-grid">
          {weeks.map((tss, idx) => (
            <div className="slider-box" key={idx}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                <span style={{ color: 'var(--text-muted)' }}>Woche +{idx + 1}</span>
                <strong style={{ color: 'var(--accent)' }}>{tss} TSS</strong>
              </div>
              <input
                type="range"
                min={100}
                max={1200}
                step={20}
                value={tss}
                onChange={(e) => {
                  const next = [...weeks];
                  next[idx] = Number(e.target.value);
                  setWeeks(next);
                }}
              />
              <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                Ø {Math.round(tss / 7)} TSS/Tag
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
