import React, { useState, useEffect } from 'react';
import {
  ComposedChart, BarChart, Bar, LineChart, Line, Area,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Legend, ReferenceLine,
} from 'recharts';
import { BarChart3, LineChart as LineChartIcon } from 'lucide-react';
import { KPI_CONFIG, formatValue } from '../utils/formatters';
import { DEPARTMENTS } from '../utils/dataUtils';

const TARGET_GREEN = '#10b981';
const TARGET_GREEN_SOFT = 'rgba(16, 185, 129, 0.1)';
const GRID_STROKE = 'rgba(26, 22, 53, 0.06)';
const CURSOR_FILL = 'rgba(99, 102, 241, 0.07)';

const CHART_TYPES = [
  { id: 'bar', Icon: BarChart3, label: 'Bars' },
  { id: 'line', Icon: LineChartIcon, label: 'Line' },
];

/* ── Custom Tooltip ─────────────────────────────────────────────────────── */
function CustomTooltip({ active, payload, label, kpiKey, overrideColor }) {
  if (!active || !payload?.length) return null;
  const cfg = KPI_CONFIG[kpiKey];
  const displayColor = overrideColor || cfg?.color;
  const barEntry    = payload.find(p => p.dataKey === 'value');
  const targetEntry = payload.find(p => p.dataKey === '_target');
  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip-label">{label}</p>
      {barEntry && (
        <p className="chart-tooltip-value" style={{ color: displayColor }}>
          {formatValue(kpiKey, barEntry.value)}
        </p>
      )}
      {targetEntry && targetEntry.value != null && (
        <p className="chart-tooltip-target">
          🎯 Target: <strong>{targetEntry.value} h</strong>
        </p>
      )}
    </div>
  );
}

/* ── Custom Dot for target line ─────────────────────────────────────────── */
function TargetDot(props) {
  const { cx, cy, payload } = props;
  if (!payload?._isDefined) return <g key={`empty-${payload?.time}`} />;
  return (
    <g key={`dot-${payload.time}`}>
      {/* outer glow ring */}
      <circle cx={cx} cy={cy} r={4} fill={TARGET_GREEN} />
      {/* inner white dot */}
      <circle cx={cx} cy={cy} r={1.5} fill="#fff" />
    </g>
  );
}

/* ── Build target overlay data ─────────────────────────────────────────── */
/**
 * Merges chart data with per-week target values.
 * - Weeks with a defined target: _target = value, _isDefined = true
 * - Weeks BEFORE the first defined target: _target = firstTarget value (flat line), _isDefined = false
 * - Weeks after the last target (with no more targets): _target = null (line stops)
 *
 * @param {Array}  chartData       - [{ time, weekNum, value }, ...]
 * @param {Object} targetsByWeek   - { 'W6': 320, 'W8': 450 } | undefined
 * @returns {Array} merged data array
 */
function buildTargetOverlayData(chartData, targets, view) {
  if (!targets) return chartData;

  return chartData.map(pt => {
    let targetVal = null;
    
    if (view === 'monthly') {
      targetVal = targets.monthly?.[pt.time];
    } else if (view === 'weekly') {
      targetVal = targets.weekly?.[pt.time];
    }

    if (targetVal !== null && targetVal !== undefined) {
      return { ...pt, _target: targetVal, _isDefined: true };
    }
    
    return { ...pt, _target: null, _isDefined: false };
  });
}


/* ── Main Component ─────────────────────────────────────────────────────── */
export default function KpiChart({ kpiKey, data, view, isMultiSeries, titleOverride, laborTarget, domain, onBarClick }) {
  const cfg = KPI_CONFIG[kpiKey];
  const [chartType, setChartType] = useState(() => {
    const saved = localStorage.getItem(`chartType_${kpiKey}`);
    return (saved === 'bar' || saved === 'line') ? saved : 'bar';
  });

  useEffect(() => {
    localStorage.setItem(`chartType_${kpiKey}`, chartType);
  }, [chartType, kpiKey]);

  if (!cfg) return null;

  // Per-KPI colors drive vivid, meaningful charts.
  const displayBarColor = cfg.color;
  const [gradFrom, gradTo] = (cfg.gradient && cfg.gradient.length === 2)
    ? cfg.gradient
    : [cfg.color, cfg.color];
  const safeKey = String(kpiKey).replace(/[^a-zA-Z0-9_-]/g, '');
  const barGradId = `barGrad-${safeKey}`;
  const areaGradId = `areaGrad-${safeKey}`;
  const BAR_FILL = `url(#${barGradId})`;

  const chartDefs = (
    <defs>
      <linearGradient id={barGradId} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={gradFrom} />
        <stop offset="100%" stopColor={gradTo} />
      </linearGradient>
      <linearGradient id={areaGradId} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={gradFrom} stopOpacity={0.38} />
        <stop offset="95%" stopColor={gradTo} stopOpacity={0.02} />
      </linearGradient>
    </defs>
  );

  // Build merged data with target overlay for laborHours
  const hasTarget = kpiKey === 'laborHours' && laborTarget && Object.keys(laborTarget).length > 0;
  const mergedData = hasTarget ? buildTargetOverlayData(data, laborTarget, view) : data;

  /* ── Shared axis / grid props ─────────────────────────────────────────── */
  // Auto-scale domain if not provided, ensuring it starts at 0 for better bar proportions.
  const chartYDomain    = domain || [0, 'auto'];
  const yTickFormatter  = kpiKey === 'delivery' ? (v) => `${v / 10}%` : undefined;
  const chartXKey       = 'time';

  const commonGrid  = <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />;
  const commonXAxis = (
    <XAxis 
      dataKey={chartXKey} 
      tick={{ fill: 'var(--text-muted)', fontSize: 12, fontWeight: 500 }} 
      axisLine={false} 
      tickLine={false} 
      interval="preserveStartEnd"
      angle={-35}
      textAnchor="end"
      height={65}
    />

  );
  const commonYAxis = (
    <YAxis
      domain={chartYDomain}
      allowDataOverflow={true}
      tickFormatter={yTickFormatter}
      tick={{ fill: 'var(--text-muted)', fontSize: 10, fontWeight: 500 }}
      axisLine={false}
      tickLine={false}
      width={yTickFormatter ? 46 : 40}
    />
  );
  const commonTooltip = (
    <Tooltip
      content={<CustomTooltip kpiKey={kpiKey} overrideColor={displayBarColor} />}
      cursor={{ fill: CURSOR_FILL }}
    />
  );

  /* ── Target Line (used in both bar & line chart types) ──────────────── */
  const targetLineEl = hasTarget ? (
    <Line
      dataKey="_target"
      stroke={TARGET_GREEN}
      strokeWidth={2.5}
      type="linear"
      connectNulls={false}
      dot={<TargetDot />}
      activeDot={{ r: 5, fill: TARGET_GREEN, stroke: '#fff', strokeWidth: 2 }}
      animationDuration={600}
      legendType="none"
      name="Target"
    />
  ) : null;



  /* ── Delivery reference line: fixed 98% target (green dashed) ────────── */
  const DELIVERY_TARGET_Y     = 980;  // 98% in internal 0-2000 scale
  const DELIVERY_TARGET_COLOR = '#10b981';
  const deliveryRef = kpiKey === 'delivery' ? (
    <ReferenceLine
      y={DELIVERY_TARGET_Y}
      stroke={DELIVERY_TARGET_COLOR}
      strokeWidth={2}
      label={{
        value: 'Target = 98%',
        position: 'insideTopRight',
        fill: DELIVERY_TARGET_COLOR,
        fontSize: 11,
        fontWeight: 700,
      }}
    />
  ) : null;

  /* ── renderChart ─────────────────────────────────────────────────────── */
  const renderChart = () => {
    // ── Multi-series (grouped bar, all depts) ──
    if (isMultiSeries) {
      return (
        <BarChart data={data} margin={{ top: 10, right: 30, left: -10, bottom: 45 }} barGap={2}>
          {chartDefs}
          <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
          <XAxis
            dataKey={chartXKey} 
            tick={{ fill: 'var(--text-muted)', fontSize: 12 }} 
            axisLine={false} 
            tickLine={false} 
            interval="preserveStartEnd"
            angle={-35}
            textAnchor="end"
            height={65}
          />

          <YAxis
            domain={chartYDomain}
            allowDataOverflow={true}
            tickFormatter={yTickFormatter}
            tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={yTickFormatter ? 46 : 40}
          />
          <Tooltip cursor={{ fill: CURSOR_FILL }} contentStyle={{ backgroundColor: '#fff', border: '1px solid var(--border)', borderRadius: '12px', boxShadow: 'var(--shadow-lg)' }} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
          {deliveryRef}
          {DEPARTMENTS.map(dept => (
            <Bar key={dept} dataKey={dept} fill={BAR_FILL} radius={[3, 3, 0, 0]} name={dept} animationDuration={700} />
          ))}
        </BarChart>
      );
    }

    switch (chartType) {

      /* ── Line chart view ── */
      case 'line':
        return (
          <ComposedChart data={mergedData} margin={{ top: 10, right: 30, left: -10, bottom: 45 }}>
            {chartDefs}
            {commonGrid}
            {commonXAxis}
            <YAxis
              domain={chartYDomain}
              tickFormatter={yTickFormatter}
              tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={yTickFormatter ? 46 : 40}
            />
            {commonTooltip}
            {deliveryRef}
            {/* Gradient area under the curve */}
            <Area
              type="monotone"
              dataKey="value"
              stroke={displayBarColor}
              strokeWidth={3}
              fill={`url(#${areaGradId})`}
              dot={{ r: 3, fill: displayBarColor, strokeWidth: 0 }}
              activeDot={{ r: 6, fill: displayBarColor, stroke: '#fff', strokeWidth: 2 }}
              animationDuration={800}
            />
            {/* Target overlay line */}
            {targetLineEl}
          </ComposedChart>
        );

      /* ── Bar chart view (default) ── */
      default: {
        return (
          <ComposedChart data={mergedData} margin={{ top: 10, right: 30, left: -10, bottom: 45 }} barSize={22}>
            {chartDefs}
            {commonGrid}
            {commonXAxis}
            {commonYAxis}
            {commonTooltip}
            {deliveryRef}
            <Bar
              dataKey="value"
              fill={BAR_FILL}
              radius={[8, 8, 0, 0]}
              animationDuration={700} 
              onClick={(p) => onBarClick && onBarClick(p.time)}
              style={{ cursor: 'pointer' }}
              minPointSize={10}
              activeBar={{ fill: 'var(--accent-bright)', stroke: '#fff', strokeWidth: 1 }}
              background={{ fill: 'transparent', cursor: 'pointer' }}
            />
            {/* Target overlay line */}
            {targetLineEl}
          </ComposedChart>
        );
      }
    }
  };

  /* ── Card shell ─────────────────────────────────────────────────────── */
  return (
    <div className="chart-card">
      <div className="chart-card-header">
        <div className="chart-card-dot" style={{ background: displayBarColor }} />
        <p className="chart-card-title">{titleOverride || cfg.label}</p>
        {!isMultiSeries && (
          <div className="chart-type-switcher">
            {CHART_TYPES.map(type => {
              const TypeIcon = type.Icon;
              return (
                <button
                  key={type.id}
                  className={`chart-type-btn ${chartType === type.id ? 'chart-type-btn--active' : ''}`}
                  title={type.label}
                  onClick={() => setChartType(type.id)}
                >
                  <TypeIcon />
                </button>
              );
            })}
          </div>
        )}
        <span className="chart-card-unit">{cfg.unit}</span>
      </div>
      <ResponsiveContainer width="100%" height={280}>
        {renderChart()}
      </ResponsiveContainer>
    </div>
  );
}
