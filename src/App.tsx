import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Flag,
  Gauge,
  Sparkles,
  Settings,
  RefreshCw,
} from 'lucide-react';
import { AppSettings, CockpitDataset } from './types/intervals';
import {
  clearSettings,
  fetchDemoData,
  fetchIntervalsLive,
  loadSettings,
  saveSettings,
} from './services/intervalsApi';
import {
  buildDailyMetrics,
  buildWeeklyDisciplineSplit,
  computeReadiness,
} from './services/analytics';
import { LoadReadinessView } from './components/LoadReadinessView';
import { DualPeakSimulator } from './components/DualPeakSimulator';
import { DurabilityView } from './components/DurabilityView';
import { AiBriefingPanel } from './components/AiBriefingPanel';
import { SettingsModal } from './components/SettingsModal';

type TabId = 'load' | 'sim' | 'durability' | 'briefing';

export const App: React.FC = () => {
  const [settings, setSettings] = useState<AppSettings>(loadSettings);
  const [dataset, setDataset] = useState<CockpitDataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>('load');
  const [settingsOpen, setSettingsOpen] = useState(false);

  const loadData = async (cfg: AppSettings, forceDemo = false) => {
    setLoading(true);
    setError(null);
    try {
      if (!forceDemo && cfg.intervalsApiKey.trim()) {
        const live = await fetchIntervalsLive(cfg);
        setDataset(live);
      } else {
        const demo = await fetchDemoData();
        setDataset(demo);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fehler beim Laden.');
      try {
        const demo = await fetchDemoData();
        setDataset(demo);
      } catch {
        // ignorieren
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(settings);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const daily = useMemo(
    () => (dataset ? buildDailyMetrics(dataset.wellness, dataset.activities) : []),
    [dataset]
  );

  const readiness = useMemo(() => computeReadiness(daily), [daily]);
  const weeklySplit = useMemo(
    () => (dataset ? buildWeeklyDisciplineSplit(dataset.activities) : []),
    [dataset]
  );

  const handleSaveAndSync = async (next: AppSettings) => {
    saveSettings(next);
    setSettings(next);
    if (next.intervalsApiKey.trim()) {
      const live = await fetchIntervalsLive(next);
      setDataset(live);
      setError(null);
    } else {
      const demo = await fetchDemoData();
      setDataset(demo);
    }
  };

  const handleUseDemo = () => {
    loadData(settings, true);
  };

  const handleClearKeys = () => {
    clearSettings();
    const reset = loadSettings();
    setSettings(reset);
    loadData(reset, true);
  };

  const latest = daily[daily.length - 1];

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">UT</div>
          <div>
            <h1>Ultra- & Triathlon-Load-Cockpit</h1>
            <div className="brand-sub">
              {dataset
                ? `${dataset.athleteName} · Stand: ${dataset.fetchedAt}`
                : 'Lade Daten...'}
            </div>
          </div>
        </div>

        <div className="topbar-actions">
          <span className={`badge ${dataset?.source === 'live' ? 'live' : 'warn'}`}>
            {dataset?.source === 'live' ? 'LIVE · Intervals.icu' : 'DEMO-MODUS'}
          </span>
          <button
            className="btn"
            onClick={() => loadData(settings, dataset?.source === 'demo' && !settings.intervalsApiKey)}
            disabled={loading}
          >
            <RefreshCw size={15} />
            Neu laden
          </button>
          <button className="btn btn-primary" onClick={() => setSettingsOpen(true)}>
            <Settings size={15} />
            API-Keys
          </button>
        </div>
      </header>

      {error && (
        <div className="alert-banner danger">
          <div>
            <strong>Sync-Hinweis:</strong> {error} (Demo-Daten werden angezeigt.)
          </div>
        </div>
      )}

      <nav className="tabs">
        <button className={`tab ${tab === 'load' ? 'active' : ''}`} onClick={() => setTab('load')}>
          <Activity size={16} />
          1. Load & Readiness
        </button>
        <button className={`tab ${tab === 'sim' ? 'active' : ''}`} onClick={() => setTab('sim')}>
          <Flag size={16} />
          2. Dual-Peak & Taper
        </button>
        <button className={`tab ${tab === 'durability' ? 'active' : ''}`} onClick={() => setTab('durability')}>
          <Gauge size={16} />
          3. Durabilität & EF
        </button>
        <button className={`tab ${tab === 'briefing' ? 'active' : ''}`} onClick={() => setTab('briefing')}>
          <Sparkles size={16} />
          4. KI-Briefing
        </button>
      </nav>

      {loading && !dataset ? (
        <div className="card">Daten werden geladen...</div>
      ) : dataset && latest ? (
        <>
          {tab === 'load' && (
            <LoadReadinessView daily={daily} readiness={readiness} weeklySplit={weeklySplit} />
          )}
          {tab === 'sim' && <DualPeakSimulator latest={latest} />}
          {tab === 'durability' && (
            <DurabilityView daily={daily} activities={dataset.activities} />
          )}
          {tab === 'briefing' && (
            <AiBriefingPanel
              daily={daily}
              activities={dataset.activities}
              readiness={readiness}
              weeklySplit={weeklySplit}
              settings={settings}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          )}
        </>
      ) : (
        <div className="card">Keine Wellness-Daten im gewählten Zeitraum gefunden.</div>
      )}

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onSaveAndSync={handleSaveAndSync}
          onUseDemo={handleUseDemo}
          onClearKeys={handleClearKeys}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
};

export default App;
