import React, { useState } from 'react';
import { X, ShieldCheck, Trash2, RefreshCw } from 'lucide-react';
import { AppSettings } from '../types/intervals';

interface Props {
  settings: AppSettings;
  onSaveAndSync: (next: AppSettings) => Promise<void>;
  onUseDemo: () => void;
  onClearKeys: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<Props> = ({
  settings,
  onSaveAndSync,
  onUseDemo,
  onClearKeys,
  onClose,
}) => {
  const [form, setForm] = useState<AppSettings>(settings);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await onSaveAndSync(form);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verbindung fehlgeschlagen.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="card-header">
          <h2 className="card-title">API-Verbindung & Einstellungen</h2>
          <button className="btn" onClick={onClose} type="button" aria-label="Schließen">
            <X size={16} />
          </button>
        </div>

        <div className="alert-banner ok" style={{ fontSize: '0.83rem' }}>
          <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            Deine API-Keys werden <strong>ausschließlich lokal in diesem Browser</strong> gespeichert
            (<code>localStorage</code>) und niemals an GitHub oder fremde Server gesendet.
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label>Intervals.icu Athlete-ID (Standard „0“ = dein eigener Account)</label>
            <input
              className="input"
              value={form.athleteId}
              onChange={(e) => setForm({ ...form, athleteId: e.target.value })}
              placeholder="0 oder i123456"
            />
          </div>

          <div className="field">
            <label>Intervals.icu API-Key (Einstellungen → Entwicklereinstellungen)</label>
            <input
              className="input"
              type="password"
              value={form.intervalsApiKey}
              onChange={(e) => setForm({ ...form, intervalsApiKey: e.target.value })}
              placeholder="z. B. 1a2b3c4d5e..."
            />
          </div>

          <div className="field">
            <label>Abruf-Zeitraum (Tage rückwirkend)</label>
            <select
              className="select"
              value={form.daysBack}
              onChange={(e) => setForm({ ...form, daysBack: Number(e.target.value) })}
            >
              <option value={60}>60 Tage</option>
              <option value={90}>90 Tage (empfohlen)</option>
              <option value={120}>120 Tage</option>
              <option value={180}>180 Tage</option>
            </select>
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '18px 0' }} />

          <div className="field">
            <label>Gemini API-Key (optional für Live-KI-Briefing, aus Google AI Studio)</label>
            <input
              className="input"
              type="password"
              value={form.geminiApiKey}
              onChange={(e) => setForm({ ...form, geminiApiKey: e.target.value })}
              placeholder="AIza..."
            />
          </div>

          <div className="field">
            <label>Gemini Modell</label>
            <input
              className="input"
              value={form.geminiModel}
              onChange={(e) => setForm({ ...form, geminiModel: e.target.value })}
              placeholder="gemini-2.5-flash"
            />
          </div>

          {error && (
            <div className="alert-banner danger" style={{ fontSize: '0.84rem' }}>
              {error}
            </div>
          )}

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 18 }}>
            <button className="btn btn-primary" type="submit" disabled={busy}>
              <RefreshCw size={15} />
              {busy ? 'Lade Daten...' : 'Speichern & Sync starten'}
            </button>
            <button
              className="btn"
              type="button"
              onClick={() => {
                onUseDemo();
                onClose();
              }}
            >
              Demo-Daten laden
            </button>
            <button
              className="btn btn-danger"
              type="button"
              onClick={() => {
                onClearKeys();
                onClose();
              }}
            >
              <Trash2 size={15} />
              Keys löschen
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
