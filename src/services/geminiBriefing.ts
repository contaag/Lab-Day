import {
  BriefingResult,
  DailyMetricPoint,
  DurabilityPoint,
  IntervalsActivity,
  ReadinessSummary,
  WeeklyDisciplineRow,
} from '../types/intervals';
import { computeLinearTrendPct, computeRpeMismatch } from './analytics';

export interface BriefingContext {
  latest: DailyMetricPoint;
  ctlDelta7d: number;
  readiness: ReadinessSummary;
  weeklySplit: WeeklyDisciplineRow[];
  bikeDurability: DurabilityPoint[];
  runDurability: DurabilityPoint[];
  activities: IntervalsActivity[];
  userQuestion: string;
}

export function buildCompactSnapshot(ctx: BriefingContext) {
  const rpe = computeRpeMismatch(ctx.activities);
  const bikeEfTrend = computeLinearTrendPct(
    ctx.bikeDurability.map((d) => d.ef).filter((v): v is number => v !== null)
  );
  const runEfTrend = computeLinearTrendPct(
    ctx.runDurability.map((d) => d.ef).filter((v): v is number => v !== null)
  );
  const recentBikeDecoup = ctx.bikeDurability
    .slice(-4)
    .map((d) => d.decoupling)
    .filter((v): v is number => v !== null);
  const avgRecentDecoup = recentBikeDecoup.length
    ? Number((recentBikeDecoup.reduce((a, b) => a + b, 0) / recentBikeDecoup.length).toFixed(1))
    : null;
  const lastWeek = ctx.weeklySplit[ctx.weeklySplit.length - 1];

  return {
    date: ctx.latest.date,
    ctl: ctx.latest.ctl,
    ctlDelta7d: Number(ctx.ctlDelta7d.toFixed(1)),
    atl: ctx.latest.atl,
    tsb: ctx.latest.tsb,
    relFormPct: ctx.latest.relFormPct,
    acwr: ctx.latest.acwr,
    readinessLevel: ctx.readiness.level,
    deviatingMarkers: ctx.readiness.markers
      .filter((m) => m.isDeviating)
      .map((m) => `${m.label}: ${m.directionText}`),
    rpeRecentVsBase: rpe,
    bikeEfTrendPct: bikeEfTrend,
    runEfTrendPct: runEfTrend,
    recentBikeDecouplingPct: avgRecentDecoup,
    lastWeekTotalTss: lastWeek?.total ?? 0,
    lastWeekRunSpikePct: lastWeek?.runSpikePct ?? null,
  };
}

export function generateOfflineBriefing(ctx: BriefingContext): BriefingResult {
  const snap = buildCompactSnapshot(ctx);
  const contradictions: string[] = [];
  const recs: string[] = [];
  let status: 'ok' | 'warn' | 'danger' = 'ok';

  if (snap.readinessLevel === 'danger') {
    status = 'danger';
    contradictions.push(
      `Alle 3 Readiness-Marker schlagen an (${snap.deviatingMarkers.join(', ')}) – systemische Ermüdung.`
    );
  } else if (snap.readinessLevel === 'warn') {
    status = 'warn';
    contradictions.push(
      `2 Readiness-Marker außerhalb deiner 60T-Baseline (${snap.deviatingMarkers.join(', ')}).`
    );
  }

  if (snap.relFormPct >= -15 && (snap.readinessLevel === 'warn' || snap.readinessLevel === 'danger')) {
    contradictions.push(
      `Widerspruch: Relative Form (${snap.relFormPct} %) wirkt unauffällig, aber deine Vitalmarker zeigen deutliche Belastung.`
    );
  }

  if (snap.rpeRecentVsBase.delta !== null && snap.rpeRecentVsBase.delta >= 1.2) {
    if (status === 'ok') status = 'warn';
    contradictions.push(
      `Subjektive Anstrengung (sRPE Ø ${snap.rpeRecentVsBase.recentAvgRpe}) liegt +${snap.rpeRecentVsBase.delta} über deinem Schnitt – Frühindikator für schleichende Überlastung.`
    );
  }

  if (snap.acwr > 1.3) {
    status = snap.acwr > 1.45 ? 'danger' : 'warn';
    contradictions.push(`ACWR liegt bei ${snap.acwr} (oberhalb des stabilen 0.8–1.3-Korridors).`);
  }

  if (snap.lastWeekRunSpikePct !== null && snap.lastWeekRunSpikePct > 25) {
    if (status === 'ok') status = 'warn';
    contradictions.push(`Lauf-Load ist letzte Woche um +${snap.lastWeekRunSpikePct} % gesprungen – orthopädisches Risiko prüfen.`);
  }

  if (snap.recentBikeDecouplingPct !== null && snap.recentBikeDecouplingPct > 5.5) {
    contradictions.push(
      `Aerobic Decoupling (Rad, letzte Einheiten Ø ${snap.recentBikeDecouplingPct} %) liegt über der 5 %-Zielmarke – Ermüdung oder Verpflegung prüfen.`
    );
  }

  if (contradictions.length === 0) {
    contradictions.push('Keine kritischen Widersprüche zwischen Load (CTL/TSB), Vitalwerten und subjektiver Belastung erkennbar.');
  }

  if (status === 'danger') {
    recs.push('Nächste 48h: Intensität komplett streichen, maximal 45–60 min lockeres Z1-Rollen oder vollständiger Ruhetag.');
    recs.push('Schlaf- & Kohlenhydratzufuhr priorisieren, bis mindestens 2 Marker wieder im 60T-Korridor liegen.');
  } else if (status === 'warn') {
    recs.push('Nächste 48h: Geplante Schwellen-/VO2max-Einheiten durch aerobes Z2-Training ersetzen.');
    recs.push('Laufumfang kurz deckeln und Belastung eher aufs Rad oder ins Wasser verlagern.');
  } else {
    recs.push('Grünes Licht für den regulären Plan inklusive Schlüssel-Einheiten und Back-to-Back-Blöcken.');
    recs.push('Bei Einheiten > 2h weiter auf < 5 % Aerobic Decoupling und konstante Carbs/h achten.');
  }

  const headline =
    status === 'danger'
      ? 'Bremse ziehen: Klare Überlastungssignale'
      : status === 'warn'
        ? 'Vorsicht: Versteckte Ermüdung abfangen'
        : 'Stabile Basis: Belastbar für Schlüsselreize';

  return {
    mode: 'offline',
    generatedAt: new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }),
    status,
    headline,
    contradictions,
    recommendations48h: recs,
    rawSummary: JSON.stringify(snap, null, 2),
  };
}

export async function generateGeminiBriefing(
  ctx: BriefingContext,
  apiKey: string,
  model: string
): Promise<BriefingResult> {
  const snap = buildCompactSnapshot(ctx);
  const prompt = `Du bist ein direkter, faktenorientierter Triathlon- und Ultra-Cycling-Coach (per Du, keine Floskeln, keine Einleitung).
Analysiere diesen aggregierten Trainings-Snapshot und suche gezielt nach Widersprüchen zwischen Load-Zahlen (CTL/TSB/ACWR), Vitalwerten (HRV/RHR/Schlaf), Effizienz (EF/Decoupling) und sRPE.

Daten:
${JSON.stringify(snap, null, 2)}

${ctx.userQuestion.trim() ? `Konkrete Frage des Athleten: "${ctx.userQuestion.trim()}"` : ''}

Antworte AUSSCHLIESSLICH als valides JSON in exakt diesem Format:
{
  "status": "ok" | "warn" | "danger",
  "headline": "Kurze prägnante Überschrift (max 8 Wörter)",
  "contradictions": ["Punkt 1", "Punkt 2"],
  "recommendations48h": ["Konkrete Empfehlung 1", "Konkrete Empfehlung 2", "Konkrete Empfehlung 3"]
}`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model || 'gemini-2.5-flash'
  )}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.3,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API Fehler (${res.status}): ${errText.slice(0, 180)}`);
  }

  const json = await res.json();
  const text: string = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const cleaned = text.replace(/```json/g, '').replace(/```/g, '').trim();
  const parsed = JSON.parse(cleaned);

  return {
    mode: 'gemini',
    generatedAt: new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }),
    status: parsed.status === 'danger' || parsed.status === 'warn' ? parsed.status : 'ok',
    headline: parsed.headline || 'KI-Briefing erstellt',
    contradictions: Array.isArray(parsed.contradictions) ? parsed.contradictions : [],
    recommendations48h: Array.isArray(parsed.recommendations48h) ? parsed.recommendations48h : [],
    rawSummary: JSON.stringify(snap, null, 2),
  };
}
