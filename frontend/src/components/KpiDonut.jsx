import React, { useMemo } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { PieChart as PieIcon } from 'lucide-react';
import { transformToSingleDeptData } from '../utils/dataUtils';
import { KPI_CONFIG, formatValue } from '../utils/formatters';
import { CARD_PALETTE } from '../utils/icons';

/* Tooltip reuses the global chart-tooltip styling */
function DonutTooltip({ active, payload, kpiKey }) {
  if (!active || !payload?.length) return null;
  const p = payload[0];
  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip-label">{p.name}</p>
      <p className="chart-tooltip-value" style={{ color: p.payload.color }}>
        {formatValue(kpiKey, p.value)}
      </p>
    </div>
  );
}

/**
 * Compact donut tile — sits inside the KPI cards grid (same size as a card).
 * Slice colors match the cards (same palette + order) so the cards act as the legend.
 * Real backend data only: same "latest valid value" logic as the KPI cards.
 */
export default function KpiDonut({ depts, allData, kpiKey, view }) {
  const cfg = KPI_CONFIG[kpiKey];

  const items = useMemo(() => {
    if (!cfg || !allData) return [];
    return depts
      .map((dept, i) => {
        const series = transformToSingleDeptData(allData, dept, kpiKey, view)
          .filter((d) => d.value !== 0);
        const latest = series.length ? series[series.length - 1].value : 0;
        return { name: dept, value: latest, color: CARD_PALETTE[i % CARD_PALETTE.length] };
      })
      .filter((d) => d.value > 0);
  }, [depts, allData, kpiKey, view, cfg]);

  if (!cfg || items.length === 0) return null;

  const isPercent = kpiKey === 'delivery' || kpiKey === 'scrap';
  const total = items.reduce((s, d) => s + d.value, 0);
  const centerVal = isPercent ? total / items.length : total;
  const centerLabel = isPercent ? 'Avg' : 'Total';

  return (
    <div className="kpi-card donut-tile" style={{ '--card-accent': cfg.color }}>
      <div className="kpi-card-top">
        <span className="kpi-icon-chip"><PieIcon /></span>
        <span className="kpi-card-label">{cfg.label} Split</span>
      </div>

      <div className="donut-wrap">
        <ResponsiveContainer width="100%" height={142}>
          <PieChart>
            <Pie
              data={items}
              dataKey="value"
              nameKey="name"
              innerRadius={40}
              outerRadius={60}
              paddingAngle={2}
              stroke="none"
              animationDuration={700}
            >
              {items.map((d, i) => <Cell key={i} fill={d.color} />)}
            </Pie>
            <Tooltip content={<DonutTooltip kpiKey={kpiKey} />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="donut-center">
          <span className="donut-center-value">{formatValue(kpiKey, centerVal)}</span>
          <span className="donut-center-label">{centerLabel}</span>
        </div>
      </div>

      <div className="kpi-card-footer">
        <span className="kpi-card-target">Across {items.length} departments</span>
      </div>
    </div>
  );
}
