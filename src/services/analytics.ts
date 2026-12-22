import {
  BackToBackBlock,
  DailyMetricPoint,
  Discipline,
  DurabilityPoint,
  IntervalsActivity,
  IntervalsWellness,
  MarkerBaseline,
  ReadinessSummary,
  SimPoint,
  WeeklyDisciplineRow,
} from '../types/intervals';

export function normalizeDiscipline(type: string): Discipline {
  const t = (type || '').toLowerCase();
  if (t.includes('ride') || t.includes('bike') || t.includes('cycling')) return 'Bike';
  if (t.includes('run') || t.includes('walk') || t.includes('hike')) return 'Run';
  if (t.includes('swim')) return 'Swim';
  if (t.includes('weight') || t.includes('strength') || t.includes('workout') || t.includes('pilates')) return 'Strength';
  return 'Other';
}

function shortDate(iso: string): string {
  const parts = iso.slice(0, 10).split('-');
  return parts.length === 3 ? `${parts[2]}.${parts[1]}.` : iso;
}

function mean(nums: number[]): number | null {
  if (!nums.length) return null;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

function stdDev(nums: number[], avg: number): number {
  if (nums.length < 2) return 0;
  const variance = nums.reduce((acc, v) => acc + (v - avg) ** 2, 0) / nums.length;
  return Math.sqrt(variance);
}

export function buildDailyMetrics(
  wellness: IntervalsWellness[],
  activities: IntervalsActivity[]
): DailyMetricPoint[] {
  const tssByDate = new Map<string, number>();
  for (const act of activities) {
    const d = act.start_date_local.slice(0, 10);
    tssByDate.set(d, (tssByDate.get(d) || 0) + (act.icu_training_load || 0));
  }

  const sorted = [...wellness].sort((a, b) => a.id.localeCompare(b.id));
  let fallbackCtl = 40;
  let fallbackAtl = 40;

  return sorted.map((w) => {
    const dayTss = w.ctlLoad ?? tssByDate.get(w.id) ?? 0;
    fallbackCtl = fallbackCtl + (dayTss - fallbackCtl) / 42;
    fallbackAtl = fallbackAtl + (dayTss - fallbackAtl) / 7;

    const ctl = typeof w.ctl === 'number' ? w.ctl : fallbackCtl;
    const atl = typeof w.atl === 'number' ? w.atl : fallbackAtl;
    const tsb = ctl - atl;
    const relFormPct = ctl > 1 ? (tsb / ctl) * 100 : 0;
    const acwr = ctl > 1 ? atl / ctl : 1;

    return {
      date: w.id,
      label: shortDate(w.id),
      ctl: Number(ctl.toFixed(1)),
      atl: Number(atl.toFixed(1)),
      tsb: Number(tsb.toFixed(1)),
      relFormPct: Number(relFormPct.toFixed(1)),
      acwr: Number(acwr.toFixed(2)),
      tss: Number(dayTss.toFixed(0)),
      hrv: typeof w.hrv === 'number' ? Number(w.hrv.toFixed(1)) : null,
      rhr: typeof w.restingHR === 'number' ? Math.round(w.restingHR) : null,
      sleepHours: typeof w.sleepSecs === 'number' ? Number((w.sleepSecs / 3600).toFixed(2)) : null,
    };
  });
}

export function classifyRelForm(relFormPct: number): { label: string; tone: 'ok' | 'warn' | 'danger' } {
  if (relFormPct < -30) return { label: 'Überlastung (< -30 %)', tone: 'danger' };
  if (relFormPct <= -10) return { label: 'Optimaler Aufbau (-30 bis -10 %)', tone: 'ok' };
  if (relFormPct <= 5) return { label: 'Grauzone / Erhalt (-10 bis +5 %)', tone: 'warn' };
  if (relFormPct <= 22) return { label: 'Frisch / Taper (+5 bis +22 %)', tone: 'ok' };
  return { label: 'Detraining (> +22 %)', tone: 'warn' };
}

export function computeReadiness(points: DailyMetricPoint[]): ReadinessSummary {
  const recent = points.slice(-7);
  const baseWindow = points.slice(-67, -7).length >= 14 ? points.slice(-67, -7) : points.slice(-60);

  const evalMarker = (
    key: 'hrv' | 'rhr' | 'sleep',
    label: string,
    unit: string,
    getter: (p: DailyMetricPoint) => number | null,
    badDirection: 'low' | 'high',
    minAbsDelta: number
  ): MarkerBaseline => {
    const rVals = recent.map(getter).filter((v): v is number => v !== null);
    const bVals = baseWindow.map(getter).filter((v): v is number => v !== null);
    const rAvg = mean(rVals);
    const bAvg = mean(bVals);
    const sd = bAvg !== null ? stdDev(bVals, bAvg) : null;
    const delta = rAvg !== null && bAvg !== null ? rAvg - bAvg : null;

    let isDeviating = false;
    if (delta !== null && sd !== null) {
      const threshold = Math.max(sd * 0.9, minAbsDelta);
      if (badDirection === 'low' && delta < -threshold) isDeviating = true;
      if (badDirection === 'high' && delta > threshold) isDeviating = true;
    }

    const directionText =
      delta === null
        ? 'Keine Daten'
        : `${delta >= 0 ? '+' : ''}${delta.toFixed(1)} ${unit} vs. 60T`;

    return {
      key,
      label,
      unit,
      recent7d: rAvg !== null ? Number(rAvg.toFixed(1)) : null,
      baseline60d: bAvg !== null ? Number(bAvg.toFixed(1)) : null,
      sd60d: sd !== null ? Number(sd.toFixed(1)) : null,
      delta: delta !== null ? Number(delta.toFixed(1)) : null,
      isDeviating,
      directionText,
    };
  };

  const markers: MarkerBaseline[] = [
    evalMarker('hrv', 'HRV (rMSSD)', 'ms', (p) => p.hrv, 'low', 4.0),
    evalMarker('rhr', 'Ruhe-HF', 'bpm', (p) => p.rhr, 'high', 2.5),
    evalMarker('sleep', 'Schlafdauer', 'h', (p) => p.sleepHours, 'low', 0.45),
  ];

  const deviatingCount = markers.filter((m) => m.isDeviating).length;

  if (deviatingCount >= 3) {
    return {
      level: 'danger',
      headline: '3/3 Readiness-Marker außerhalb der Baseline',
      detail: 'HRV, Ruhe-HF und Schlaf schlagen gleichzeitig an – deutliches Zeichen systemischer Ermüdung. Intensität sofort kappen.',
      deviatingCount,
      markers,
    };
  }
  if (deviatingCount === 2) {
    return {
      level: 'warn',
      headline: '2/3 Readiness-Marker weichen ab – Achtung',
      detail: 'Mehrere Marker verschieben sich parallel außerhalb deines 60-Tage-Korridors. Heute Z1/Z2 priorisieren und Schwellenblöcke schieben.',
      deviatingCount,
      markers,
    };
  }
  if (deviatingCount === 1) {
    return {
      level: 'noise',
      headline: '1/3 Marker auffällig – vermutlich Einzelrauschen',
      detail: 'Die anderen beiden Marker bleiben stabil. Plan normal weiterführen, subjektives Körpergefühl (sRPE) im Blick behalten.',
      deviatingCount,
      markers,
    };
  }
  return {
    level: 'ok',
    headline: '0/3 Abweichungen – Readiness im grünen Bereich',
    detail: 'HRV, Ruhe-HF und Schlaf liegen sauber in deinem 60-Tage-Korridor. Grünes Licht für geplante Schlüssel-Einheiten.',
    deviatingCount,
    markers,
  };
}

export function buildWeeklyDisciplineSplit(activities: IntervalsActivity[]): WeeklyDisciplineRow[] {
  const map = new Map<string, WeeklyDisciplineRow>();

  for (const act of activities) {
    const d = new Date(act.start_date_local.slice(0, 10) + 'T12:00:00');
    const day = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - day);
    const weekStart = d.toISOString().slice(0, 10);

    if (!map.has(weekStart)) {
      map.set(weekStart, {
        weekStart,
        weekLabel: `KW ${shortDate(weekStart)}`,
        Bike: 0,
        Run: 0,
        Swim: 0,
        Strength: 0,
        Other: 0,
        total: 0,
        runSpikePct: null,
      });
    }
    const row = map.get(weekStart)!;
    const disc = normalizeDiscipline(act.type);
    const load = Math.round(act.icu_training_load || 0);
    row[disc] += load;
    row.total += load;
  }

  const rows = Array.from(map.values()).sort((a, b) => a.weekStart.localeCompare(b.weekStart));
  for (let i = 1; i < rows.length; i++) {
    const prevRun = rows[i - 1].Run;
    if (prevRun >= 40) {
      rows[i].runSpikePct = Math.round(((rows[i].Run - prevRun) / prevRun) * 100);
    }
  }
  return rows.slice(-12);
}

export function simulateTaper(
  startDateIso: string,
  startCtl: number,
  startAtl: number,
  weeklyTssPlan: number[],
  planARef?: number[]
): SimPoint[] {
  const runSim = (weeks: number[]) => {
    let ctl = startCtl;
    let atl = startAtl;
    const out: { date: string; ctl: number; atl: number; tsb: number; relFormPct: number; acwr: number }[] = [];
    const base = new Date(startDateIso + 'T12:00:00');

    for (let w = 0; w < weeks.length; w++) {
      const dailyTss = weeks[w] / 7;
      for (let d = 0; d < 7; d++) {
        base.setDate(base.getDate() + 1);
        const iso = base.toISOString().slice(0, 10);
        ctl = ctl + (dailyTss - ctl) / 42;
        atl = atl + (dailyTss - atl) / 7;
        const tsb = ctl - atl;
        const relFormPct = ctl > 1 ? (tsb / ctl) * 100 : 0;
        const acwr = ctl > 1 ? atl / ctl : 1;
        out.push({
          date: iso,
          ctl: Number(ctl.toFixed(1)),
          atl: Number(atl.toFixed(1)),
          tsb: Number(tsb.toFixed(1)),
          relFormPct: Number(relFormPct.toFixed(1)),
          acwr: Number(acwr.toFixed(2)),
        });
      }
    }
    return out;
  };

  const main = runSim(weeklyTssPlan);
  const ref = planARef ? runSim(planARef) : null;

  return main.map((pt, idx) => ({
    ...pt,
    label: shortDate(pt.date),
    ctlPlanA: ref && ref[idx] ? ref[idx].ctl : undefined,
    relFormPlanA: ref && ref[idx] ? ref[idx].relFormPct : undefined,
  }));
}

export function buildDurabilityPoints(
  activities: IntervalsActivity[],
  discipline: 'Bike' | 'Run',
  minMinutes: number
): DurabilityPoint[] {
  return activities
    .filter((a) => {
      const d = normalizeDiscipline(a.type);
      const mins = (a.moving_time || 0) / 60;
      const hasEf =
        typeof a.icu_efficiency_factor === 'number' ||
        (discipline === 'Bike' && Boolean(a.icu_weighted_avg_watts && a.average_heartrate));
      const hasDec = typeof a.decoupling === 'number';
      return d === discipline && mins >= minMinutes && (hasEf || hasDec);
    })
    .map((a) => {
      const fallbackEf =
        discipline === 'Bike' && a.icu_weighted_avg_watts && a.average_heartrate
          ? Number((a.icu_weighted_avg_watts / a.average_heartrate).toFixed(2))
          : null;
      return {
        id: a.id,
        date: a.start_date_local.slice(0, 10),
        label: shortDate(a.start_date_local),
        name: a.name,
        discipline,
        durationMin: Math.round((a.moving_time || 0) / 60),
        tss: Math.round(a.icu_training_load || 0),
        ef: typeof a.icu_efficiency_factor === 'number' ? Number(a.icu_efficiency_factor.toFixed(2)) : fallbackEf,
        decoupling: typeof a.decoupling === 'number' ? Number(a.decoupling.toFixed(1)) : null,
        avgHr: a.average_heartrate ? Math.round(a.average_heartrate) : null,
      };
    });
}

export function computeLinearTrendPct(values: number[]): number | null {
  if (values.length < 3) return null;
  const n = values.length;
  const sumX = ((n - 1) * n) / 2;
  const sumY = values.reduce((a, b) => a + b, 0);
  const sumXY = values.reduce((acc, y, x) => acc + x * y, 0);
  const sumXX = values.reduce((acc, _, x) => acc + x * x, 0);
  const denom = n * sumXX - sumX * sumX;
  if (denom === 0) return null;
  const slope = (n * sumXY - sumX * sumY) / denom;
  const startEst = (sumY - slope * sumX) / n;
  if (startEst === 0) return null;
  return Number((((slope * (n - 1)) / startEst) * 100).toFixed(1));
}

export function detectBackToBackBlocks(
  daily: DailyMetricPoint[],
  activities: IntervalsActivity[]
): BackToBackBlock[] {
  const byDate = new Map<string, IntervalsActivity[]>();
  for (const a of activities) {
    const d = a.start_date_local.slice(0, 10);
    if (!byDate.has(d)) byDate.set(d, []);
    byDate.get(d)!.push(a);
  }

  const blocks: BackToBackBlock[] = [];
  let i = 0;
  while (i < daily.length) {
    if (daily[i].tss >= 75) {
      let j = i;
      while (j + 1 < daily.length && daily[j + 1].tss >= 70 && j - i < 3) {
        j++;
      }
      if (j > i) {
        const slice = daily.slice(i, j + 1);
        const totalTss = slice.reduce((acc, d) => acc + d.tss, 0);
        if (totalTss >= 165) {
          const pre = daily.slice(Math.max(0, i - 3), i);
          const post = daily.slice(j + 1, Math.min(daily.length, j + 3));
          const preHrv = mean(pre.map((p) => p.hrv).filter((v): v is number => v !== null));
          const postHrv = mean(post.map((p) => p.hrv).filter((v): v is number => v !== null));
          const preRhr = mean(pre.map((p) => p.rhr).filter((v): v is number => v !== null));
          const postRhr = mean(post.map((p) => p.rhr).filter((v): v is number => v !== null));

          const sessions: string[] = [];
          for (const d of slice) {
            const acts = byDate.get(d.date) || [];
            acts.forEach((a) => sessions.push(`${a.name} (${Math.round(a.icu_training_load || 0)} TSS)`));
          }

          blocks.push({
            startDate: slice[0].date,
            endDate: slice[slice.length - 1].date,
            days: slice.length,
            totalTss: Math.round(totalTss),
            sessions,
            hrvDelta48h: preHrv !== null && postHrv !== null ? Number((postHrv - preHrv).toFixed(1)) : null,
            rhrDelta48h: preRhr !== null && postRhr !== null ? Number((postRhr - preRhr).toFixed(1)) : null,
          });
        }
        i = j + 1;
        continue;
      }
    }
    i++;
  }

  return blocks.reverse().slice(0, 8);
}

export function computeRpeMismatch(activities: IntervalsActivity[]): {
  recentAvgRpe: number | null;
  baselineAvgRpe: number | null;
  delta: number | null;
} {
  const withRpe = activities.filter((a) => typeof a.icu_rpe === 'number' && (a.icu_rpe || 0) > 0);
  if (withRpe.length < 6) return { recentAvgRpe: null, baselineAvgRpe: null, delta: null };
  const recent = withRpe.slice(-5).map((a) => a.icu_rpe as number);
  const base = withRpe.slice(0, -5).map((a) => a.icu_rpe as number);
  const r = mean(recent);
  const b = mean(base);
  return {
    recentAvgRpe: r ? Number(r.toFixed(1)) : null,
    baselineAvgRpe: b ? Number(b.toFixed(1)) : null,
    delta: r && b ? Number((r - b).toFixed(1)) : null,
  };
}
