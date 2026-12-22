export type Discipline = 'Bike' | 'Run' | 'Swim' | 'Strength' | 'Other';

export interface IntervalsWellness {
  id: string; // YYYY-MM-DD
  ctl?: number | null;
  atl?: number | null;
  ctlLoad?: number | null;
  atlLoad?: number | null;
  hrv?: number | null;
  hrvSDNN?: number | null;
  restingHR?: number | null;
  sleepSecs?: number | null;
  sleepScore?: number | null;
  soreness?: number | null;
  fatigue?: number | null;
  stress?: number | null;
}

export interface IntervalsActivity {
  id: string;
  start_date_local: string;
  name: string;
  type: string;
  moving_time: number; // seconds
  distance?: number | null; // meters
  icu_training_load?: number | null;
  icu_intensity?: number | null;
  average_heartrate?: number | null;
  icu_weighted_avg_watts?: number | null;
  average_watts?: number | null;
  decoupling?: number | null;
  icu_efficiency_factor?: number | null;
  icu_rpe?: number | null;
  feel?: number | null;
}

export interface CockpitDataset {
  source: 'demo' | 'live';
  athleteName: string;
  fetchedAt: string;
  wellness: IntervalsWellness[];
  activities: IntervalsActivity[];
}

export interface AppSettings {
  athleteId: string;
  intervalsApiKey: string;
  daysBack: number;
  geminiApiKey: string;
  geminiModel: string;
}

export interface DailyMetricPoint {
  date: string;
  label: string;
  ctl: number;
  atl: number;
  tsb: number;
  relFormPct: number;
  acwr: number;
  tss: number;
  hrv: number | null;
  rhr: number | null;
  sleepHours: number | null;
}

export interface MarkerBaseline {
  key: 'hrv' | 'rhr' | 'sleep';
  label: string;
  unit: string;
  recent7d: number | null;
  baseline60d: number | null;
  sd60d: number | null;
  delta: number | null;
  isDeviating: boolean;
  directionText: string;
}

export interface ReadinessSummary {
  level: 'ok' | 'noise' | 'warn' | 'danger';
  headline: string;
  detail: string;
  deviatingCount: number;
  markers: MarkerBaseline[];
}

export interface WeeklyDisciplineRow {
  weekStart: string;
  weekLabel: string;
  Bike: number;
  Run: number;
  Swim: number;
  Strength: number;
  Other: number;
  total: number;
  runSpikePct: number | null;
}

export interface PeakEvent {
  id: string;
  name: string;
  date: string; // YYYY-MM-DD
  targetCtl: number;
  targetRelForm: number;
}

export interface SimPoint {
  date: string;
  label: string;
  ctl: number;
  atl: number;
  tsb: number;
  relFormPct: number;
  acwr: number;
  ctlPlanA?: number;
  relFormPlanA?: number;
}

export interface DurabilityPoint {
  id: string;
  date: string;
  label: string;
  name: string;
  discipline: 'Bike' | 'Run';
  durationMin: number;
  tss: number;
  ef: number | null;
  decoupling: number | null;
  avgHr: number | null;
}

export interface BackToBackBlock {
  startDate: string;
  endDate: string;
  days: number;
  totalTss: number;
  sessions: string[];
  hrvDelta48h: number | null;
  rhrDelta48h: number | null;
}

export interface BriefingResult {
  mode: 'gemini' | 'offline';
  generatedAt: string;
  status: 'ok' | 'warn' | 'danger';
  headline: string;
  contradictions: string[];
  recommendations48h: string[];
  rawSummary: string;
}
