import React, { useMemo } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { useKpiData } from '../hooks/useKpiData';
import { KPI_CONFIG, formatValue } from '../utils/formatters';
import { KPI_ICONS } from '../utils/icons';
import { transformToSingleDeptData, getVisibleDepts } from '../utils/dataUtils';
import KpiChart from './KpiChart';
import KpiDonut from './KpiDonut';
import { DashboardSkeleton } from './LoadingSkeletons';

const FEATURED = ['laborHours', 'bt', 'delivery'];
const MAIN_DEPTS = ['Wax', 'Shell', 'Foundry', 'Ceramic', 'Cut-Off', 'Post Foundry', 'Machining'];
const VIEW = 'weekly';

const isPercentKpi = (k) => k === 'delivery' || k === 'scrap';

/* Sum (hours) / average (percent) across departments, per time bucket. */
function aggregateSeries(data, depts, kpiKey) {
  const order = [];
  const map = {};
  depts.forEach((dept) => {
    transformToSingleDeptData(data, dept, kpiKey, VIEW).forEach((pt) => {
      if (!(pt.time in map)) {
        map[pt.time] = { time: pt.time, weekNum: pt.weekNum, sum: 0, count: 0 };
        order.push(pt.time);
      }
      if (pt.value != null && !Number.isNaN(pt.value) && pt.value !== 0) {
        map[pt.time].sum += pt.value;
        map[pt.time].count += 1;
      }
    });
  });
  return order
    .map((t) => {
      const m = map[t];
      return {
        time: t,
        weekNum: m.weekNum,
        value: isPercentKpi(kpiKey) ? (m.count ? m.sum / m.count : 0) : m.sum,
      };
    })
    .sort((a, b) => a.weekNum - b.weekNum);
}

/* Tiny inline sparkline (white) for the hero cards. */
function HeroSpark({ values, id }) {
  const n = values.length;
  if (n < 2) return null;
  const W = 100, H = 36, P = 4;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = (max - min) || 1;
  const x = (i) => (i / (n - 1)) * W;
  const y = (v) => (H - P) - ((v - min) / range) * (H - 2 * P);
  const line = values.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(2)} ${y(v).toFixed(2)}`).join(' ');
  const area = `${line} L ${W} ${H} L 0 ${H} Z`;
  return (
    <svg viewBox="0 0 100 36" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke="rgba(255,255,255,0.95)" strokeWidth="2"
        strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function HeroCard({ kpiKey, value, series, onClick }) {
  const cfg = KPI_CONFIG[kpiKey];
  const Icon = KPI_ICONS[kpiKey];
  const [g1, g2] = cfg.gradient || [cfg.color, cfg.color];
  const sparkValues = series.map((p) => p.value).slice(-14);
  return (
    <button className="ov-hero" style={{ '--g1': g1, '--g2': g2 }} onClick={onClick}>
      <div className="ov-hero-top">
        <span className="ov-hero-chip">{Icon && <Icon />}</span>
        <span className="ov-hero-label">{cfg.label}</span>
        <ArrowUpRight className="ov-hero-arrow" />
      </div>
      <div className="ov-hero-value">{formatValue(kpiKey, value)}</div>
      <div className="ov-hero-spark"><HeroSpark values={sparkValues} id={`ovspark-${kpiKey}`} /></div>
      <div className="ov-hero-foot">View details <ArrowUpRight size={12} /></div>
    </button>
  );
}

export default function OverviewPage({ bu, onSelectKpi }) {
  const { data: kpiRes, isLoading, isError } = useKpiData(bu);
  const rawBuData = kpiRes?.data ?? {};

  const model = useMemo(() => {
    const deptsFor = (k) =>
      MAIN_DEPTS.filter(
        (d) => (bu !== 'BU1' || d !== 'Ceramic') && getVisibleDepts(k).includes(d) && rawBuData[d]
      );
    return FEATURED.map((k) => {
      const depts = deptsFor(k);
      const series = aggregateSeries(rawBuData, depts, k);
      const nz = series.filter((p) => p.value !== 0);
      const value = nz.length ? nz[nz.length - 1].value : 0;
      return { k, depts, series, value };
    });
  }, [rawBuData, bu]);

  return (
    <div className="overview-page">
      <div className="ov-head">
        <div>
          <h2 className="ov-title">Operations Overview</h2>
          <p className="ov-sub">All key performance indicators at a glance</p>
        </div>
        <span className="ov-bu-badge">{bu}</span>
      </div>

      {isLoading ? (
        <DashboardSkeleton />
      ) : isError ? (
        <div className="error-state">
          <p>Unable to load data. Is the backend running?</p>
        </div>
      ) : (
        <>
          {/* Hero stat cards */}
          <div className="section-head">Key Metrics</div>
          <div className="ov-hero-grid">
            {model.map(({ k, value, series }) => (
              <HeroCard key={k} kpiKey={k} value={value} series={series} onClick={() => onSelectKpi(k)} />
            ))}
          </div>

          {/* Aggregated trends */}
          <div className="section-head">Performance Trends</div>
          <div className="charts-grid">
            {model.map(({ k, series }) => (
              <KpiChart key={k} kpiKey={k} data={series} view={VIEW} titleOverride={`${KPI_CONFIG[k].label} — All Departments`} />
            ))}
          </div>

          {/* Distribution donuts */}
          <div className="section-head">Distribution by Department</div>
          <div className="ov-donut-grid">
            {model.map(({ k, depts }) => (
              <KpiDonut key={k} depts={depts} allData={rawBuData} kpiKey={k} view={VIEW} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
