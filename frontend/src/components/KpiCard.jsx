import React, { useMemo } from 'react';
import { formatValue, KPI_CONFIG } from '../utils/formatters';
import { transformToSingleDeptData } from '../utils/dataUtils';

export default function KpiCard({ dept, kpiKey, allData, view, laborTargets }) {
  const cfg = KPI_CONFIG[kpiKey];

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

  return (
    <div className={`kpi-card kpi-card--dept ${statusClass}`} style={{ '--kpi-color': cfg.color }}>
      <div className="kpi-card-top">
        <div className="kpi-card-dot" style={{ background: cfg.color }} />
        <span className="kpi-card-label">{dept}</span>
      </div>
      
      <div className="kpi-card-main">
        <div className="kpi-card-value">{formatValue(kpiKey, value)}</div>
        {target !== null && (
          <div className="kpi-card-variance" title={`Variance vs Target: ${displayVariance}`}>
            {variance >= 0 ? '▲' : '▼'} {Math.abs(parseFloat(displayVariance))}{cfg.unit === '%' ? '%' : 'h'}
          </div>
        )}
      </div>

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
