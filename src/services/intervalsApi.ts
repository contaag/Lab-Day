import { AppSettings, CockpitDataset, IntervalsActivity, IntervalsWellness } from '../types/intervals';

const SETTINGS_KEY = 'utc_settings_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  athleteId: '0',
  intervalsApiKey: '',
  daysBack: 90,
  geminiApiKey: '',
  geminiModel: 'gemini-2.5-flash',
};

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export function clearSettings(): void {
  localStorage.removeItem(SETTINGS_KEY);
}

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

export async function fetchDemoData(): Promise<CockpitDataset> {
  const res = await fetch('./demo-data.json');
  if (!res.ok) {
    throw new Error('Demo-Datei (public/demo-data.json) konnte nicht geladen werden.');
  }
  const data = await res.json();
  return {
    source: 'demo',
    athleteName: data.meta?.athleteName || 'Demo-Athlet',
    fetchedAt: data.meta?.generatedAt || new Date().toISOString().slice(0, 10),
    wellness: data.wellness || [],
    activities: data.activities || [],
  };
}

export async function fetchIntervalsLive(settings: AppSettings): Promise<CockpitDataset> {
  const apiKey = settings.intervalsApiKey.trim();
  const athleteId = settings.athleteId.trim() || '0';

  if (!apiKey) {
    throw new Error('Kein Intervals.icu API-Key hinterlegt.');
  }

  const newest = isoDaysAgo(0);
  const oldest = isoDaysAgo(Math.max(30, settings.daysBack || 90));
  const authHeader = 'Basic ' + btoa(`API_KEY:${apiKey}`);
  const headers: HeadersInit = {
    Authorization: authHeader,
    Accept: 'application/json',
  };

  const baseUrl = `https://intervals.icu/api/v1/athlete/${encodeURIComponent(athleteId)}`;

  const [wellRes, actRes] = await Promise.all([
    fetch(`${baseUrl}/wellness?oldest=${oldest}&newest=${newest}`, { headers }),
    fetch(`${baseUrl}/activities?oldest=${oldest}&newest=${newest}`, { headers }),
  ]);

  if (wellRes.status === 401 || actRes.status === 401) {
    throw new Error('Zugriff abgelehnt (401). Prüfe deine Athlete-ID und deinen Intervals.icu API-Key.');
  }
  if (!wellRes.ok || !actRes.ok) {
    throw new Error(`Intervals.icu API-Fehler (Wellness: ${wellRes.status}, Activities: ${actRes.status}).`);
  }

  const wellnessRaw: IntervalsWellness[] = await wellRes.json();
  const activitiesRaw: IntervalsActivity[] = await actRes.json();

  const wellness = wellnessRaw
    .filter((w) => Boolean(w && w.id))
    .sort((a, b) => a.id.localeCompare(b.id));

  const activities = activitiesRaw
    .filter((a) => Boolean(a && a.start_date_local))
    .sort((a, b) => a.start_date_local.localeCompare(b.start_date_local));

  return {
    source: 'live',
    athleteName: `Intervals.icu (${athleteId === '0' ? 'Eigener Account' : athleteId})`,
    fetchedAt: new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }),
    wellness,
    activities,
  };
}
