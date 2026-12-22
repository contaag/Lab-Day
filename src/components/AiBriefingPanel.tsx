import React, { useMemo, useState } from 'react';
import { Sparkles, Cpu, AlertTriangle, CheckCircle2 } from 'lucide-react';
import {
  AppSettings,
  BriefingResult,
  DailyMetricPoint,
  IntervalsActivity,
  ReadinessSummary,
  WeeklyDisciplineRow,
} from '../types/intervals';
import { buildDurabilityPoints } from '../services/analytics';
import {
  BriefingContext,
  generateGeminiBriefing,
  generateOfflineBriefing,
} from '../services/geminiBriefing';

interface Props {
  daily: DailyMetricPoint[];
  activities: IntervalsActivity[];
  readiness: ReadinessSummary;
  weeklySplit: WeeklyDisciplineRow[];
  settings: AppSettings;
  onOpenSettings: () => void;
}

export const AiBriefingPanel: React.FC<Props> = ({
  daily,
  activities,
  readiness,
  weeklySplit,
  settings,
  onOpenSettings,
}) => {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const latest = daily[daily.length - 1];
  const prev7 = daily[Math.max(0, daily.length - 8)];
  const ctlDelta7d = latest && prev7 ? latest.ctl - prev7.ctl : 0;

  const ctx: BriefingContext = useMemo(
    () => ({
      latest,
      ctlDelta7d,
      readiness,
      weeklySplit,
      bikeDurability: buildDurabilityPoints(activities, 'Bike', 60),
      runDurability: buildDurabilityPoints(activities, 'Run', 45),
      activities,
      userQuestion: question,
    }),
    [latest, ctlDelta7d, readiness, weeklySplit, activities, question]
  );

  const offlineDefault = useMemo(() => generateOfflineBriefing(ctx), [ctx]);
  const [result, setResult] = useState<BriefingResult | null>(null);
  const active = result ?? offlineDefault;

  const handleGeminiRun = async () => {
    if (!settings.geminiApiKey.trim()) {
      onOpenSettings();
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await generateGeminiBriefing(ctx, settings.geminiApiKey, settings.geminiModel);
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gemini-Anfrage fehlgeschlagen.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="card" style={{ marginBottom: 18 }}>
        <div className="card-header">
          <div>
            <h3 className="card-title">
              <Sparkles size={18} color="var(--accent)" />
              KI-Briefing & Widerspruchs-Check
            </h3>
            <p className="card-sub">
              Vergleicht CTL/TSB gegen HRV, Ruhe-HF, EF, Decoupling und sRPE – ohne GPS-Daten zu senden
            </p>
          </div>
          <span className={`badge ${active.mode === 'gemini' ? 'live' : ''}`}>
            {active.mode === 'gemini' ? 'Gemini Live-Analyse' : 'Offline-Regel-Engine'}
          </span>
        </div>

        <div className="field">
          <label>Optionale Rückfrage an deinen aktuellen Datenstand</label>
          <textarea
            className="textarea"
            rows={2}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="z. B. Kann ich morgen 3,5h Rad mit 2x20 min Tempo fahren oder besser Z2?"
          />
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn btn-primary" onClick={handleGeminiRun} disabled={loading}>
            <Sparkles size={15} />
            {loading
              ? 'Analysiere mit Gemini...'
              : settings.geminiApiKey.trim()
                ? 'Gemini KI-Briefing starten'
                : 'Gemini-Key in Einstellungen eintragen'}
          </button>
          <button
            className="btn"
            onClick={() => {
              setError(null);
              setResult(generateOfflineBriefing(ctx));
            }}
          >
            <Cpu size={15} />
            Offline-Check aktualisieren
          </button>
        </div>

        {error && (
          <div className="alert-banner danger" style={{ marginTop: 14, marginBottom: 0 }}>
            {error}
          </div>
        )}
      </div>

      <div className={`alert-banner ${active.status}`}>
        {active.status === 'ok' ? (
          <CheckCircle2 size={22} style={{ flexShrink: 0, marginTop: 2 }} />
        ) : (
          <AlertTriangle size={22} style={{ flexShrink: 0, marginTop: 2 }} />
        )}
        <div>
          <strong style={{ fontSize: '1.05rem' }}>{active.headline}</strong>
          <div style={{ fontSize: '0.8rem', opacity: 0.85, marginTop: 2 }}>
            Stand: {active.generatedAt} ({active.mode === 'gemini' ? settings.geminiModel : 'Lokal'})
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h4 className="card-title">Auffälligkeiten & Widersprüche</h4>
          <ul className="briefing-list">
            {active.contradictions.map((c, idx) => (
              <li key={idx}>{c}</li>
            ))}
          </ul>
        </div>

        <div className="card">
          <h4 className="card-title">Konkrete Empfehlungen (nächste 48h)</h4>
          <ul className="briefing-list">
            {active.recommendations48h.map((r, idx) => (
              <li key={idx}>{r}</li>
            ))}
          </ul>
        </div>
      </div>

      <details className="code-details">
        <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
          Transparenz: Verdichteter Daten-Snapshot (genau diese Zahlen gehen an die KI)
        </summary>
        <pre>{active.rawSummary}</pre>
      </details>
    </div>
  );
};
