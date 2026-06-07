import React, { useMemo } from 'react';
import { formatValue, KPI_CONFIG } from '../utils/formatters';
import { transformToSingleDeptData } from '../utils/dataUtils';
import { KPI_ICONS, CARD_PALETTE } from '../utils/icons';
import { TrendingUp, TrendingDown } from 'lucide-react';

export default function KpiCard({ dept, kpiKey, allData, view, laborTargets, index = 0 }) {
  const cfg = KPI_CONFIG[kpiKey];
  const cardAccent = CARD_PALETTE[index % CARD_PALETTE.length];

  // 1. Process data using the same logic as histograms
  const processedData = useMemo(() => {
    if (!cfg || !allData) return [];
    return transformToSingleDeptData(allData, dept, kpiKey, view);
  }, [allData, dept, kpiKey, view, cfg]);

  // 2. Find the LATEST period where the value is NOT 0 (and not null/NaN)
  // transformToSingleDeptData already filters null/NaN
  const validData = useMemo(() => {
    return processedData.filter(d => d.value !== 0);
  }, [processedData]);

  if (!cfg || !allData) return null;
  if (validData.length === 0) return null;

  const latestAvailable = validData[validData.length - 1];
  const value = latestAvailable.value;
  const timeKey = latestAvailable.time;

  // 3. Determine Target for this specific period
  let target = null;
  if (kpiKey === 'laborHours') {
    if (view === 'weekly') target = laborTargets?.weekly?.[timeKey];
    else if (view === 'monthly') target = laborTargets?.monthly?.[timeKey];
    else {
      const weekNum = latestAvailable.weekNum;
      const weeklyTarget = laborTargets?.weekly?.[`W${weekNum}`];
      if (weeklyTarget) target = weeklyTarget / 5;
    }
  } else {
    const targets = {
      delivery: 980,    // 98.0%
      scrap: 25,       // 2.5%
      absenteeism: 30,  // 3.0% (Note: Absenteeism is now hours-based but target might be scaled)
      bt: 40,          // 4.0h
    };
    target = targets[kpiKey] || null;
  }

  // Normalize: an unset target may be undefined/NaN — treat it as "no target"
  // so the variance badge isn't shown as "NaN".
  if (target === undefined || Number.isNaN(Number(target))) {
    target = null;
  }

  // 4. Calculate Variance: Actual - Target
  // Per requirement: Positive -> Green, Negative -> Red
  let variance = 0;
  if (target !== null) {
    variance = value - target;
  }

  const statusClass = target !== null ? (variance >= 0 ? 'status-good' : 'status-bad') : '';

  // Format variance display (Percentage points vs Hours)
  const isPercent = ['delivery', 'scrap'].includes(kpiKey);
  const displayVariance = isPercent ? (variance / 10).toFixed(1) : (variance / 1).toFixed(1);

  const Icon = KPI_ICONS[kpiKey];

  // Mini trend sparkline built from the real processed series (no fake data).
  const sparkValues = processedData.map((d) => d.value).slice(-14);
  const sparkId = `spark-${kpiKey}-${index}`;
  const spark = (() => {
    const n = sparkValues.length;
    if (n < 2) return null;
    const W = 100, H = 32, P = 4;
    const min = Math.min(...sparkValues);
    const max = Math.max(...sparkValues);
    const range = (max - min) || 1;
    const x = (i) => (i / (n - 1)) * W;
    const y = (v) => (H - P) - ((v - min) / range) * (H - 2 * P);
    const line = sparkValues
      .map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(2)} ${y(v).toFixed(2)}`)
      .join(' ');
    const area = `${line} L ${W.toFixed(2)} ${H} L 0 ${H} Z`;
    return { line, area, lastX: x(n - 1), lastY: y(sparkValues[n - 1]) };
  })();

  return (
    <div className={`kpi-card kpi-card--dept ${statusClass}`} style={{ '--kpi-color': cfg.color, '--card-accent': cardAccent }}>
      <div className="kpi-card-top">
        {Icon ? (
          <span className="kpi-icon-chip"><Icon /></span>
        ) : (
          <div className="kpi-card-dot" style={{ background: cfg.color }} />
        )}
        <span className="kpi-card-label">{dept}</span>
      </div>
      
      <div className="kpi-card-main">
        <div className="kpi-card-value">{formatValue(kpiKey, value)}</div>
        {target !== null && (
          <div className="kpi-card-variance" title={`Variance vs Target: ${displayVariance}`}>
            {variance >= 0
              ? <TrendingUp size={12} strokeWidth={2.6} />
              : <TrendingDown size={12} strokeWidth={2.6} />}
            {Math.abs(parseFloat(displayVariance))}{cfg.unit === '%' ? '%' : 'h'}
          </div>
        )}
      </div>

      {spark && (
        <svg className="kpi-sparkline" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id={sparkId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={cardAccent} stopOpacity="0.30" />
              <stop offset="100%" stopColor={cardAccent} stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={spark.area} fill={`url(#${sparkId})`} />
          <path
            d={spark.line}
            fill="none"
            stroke={cardAccent}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
          <circle cx={spark.lastX} cy={spark.lastY} r="2.4" fill={cardAccent} stroke="#fff" strokeWidth="1" />
        </svg>
      )}

      <div className="kpi-card-footer">
        <div className="kpi-card-target">
          Target: <span>{target !== null ? formatValue(kpiKey, target) : 'N/A'}</span>
        </div>
        <div className="kpi-card-period">{timeKey}</div>
      </div>

      <div 
        className="kpi-card-bar" 
        style={{ 
          background: variance >= 0 ? 'var(--green)' : 'var(--rose)',
          width: target ? `${Math.min(100, (value / (target * 1.1 || 1)) * 100)}%` : '0%'
        }} 
      />
    </div>
  );
}
