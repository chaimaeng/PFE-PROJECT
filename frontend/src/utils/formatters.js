export const KPI_CONFIG = {
  laborHours: {
    label: 'Earned Hours',
    unit: 'h',
    color: '#6366F1',
    gradient: ['#8B5CF6', '#6366F1'],
    description: 'Total productive earned hours',
  },
  bt: {
    label: 'BT',
    unit: 'h',
    color: '#F97316',
    gradient: ['#FB923C', '#F97316'],
    description: 'Equipment downtime / break time',
  },
  delivery: {
    label: 'Delivery',
    unit: '%',
    color: '#10B981',
    gradient: ['#34D399', '#10B981'],
    description: 'Percentage of deliveries on schedule',
  },
  scrap: {
    label: 'Scrap',
    unit: '%',
    color: '#F43F5E',
    gradient: ['#FB7185', '#F43F5E'],
    description: 'Percentage of scrapped production',
  },
  absenteeism: {
    label: 'Absenteeism',
    unit: 'h',
    color: '#A855F7',
    gradient: ['#C084FC', '#A855F7'],
    description: 'Workforce absenteeism hours',
  },
  btFrequency: {
    label: 'BT Drill Down',
    unit: 'occ',
    color: '#3B82F6',
    gradient: ['#60A5FA', '#3B82F6'],
    description: 'Frequency of BT descriptions',
  },
};

export const KPI_KEYS = Object.keys(KPI_CONFIG).filter(key => key !== 'btFrequency');

export function formatValue(key, value) {
  if (value === null || value === undefined || isNaN(value)) return '—';
  const cfg = KPI_CONFIG[key];
  if (!cfg) return String(value);

  const isPercent = key === 'delivery' || key === 'scrap';
  if (isPercent) {
    return `${(value / 10).toFixed(1)}%`;
  }
  if (key === 'btFrequency') {
    return String(Math.round(value));
  }
  return `${value.toFixed(1)} h`;
}

export function calcTrend(current, previous) {
  if (!previous || previous === 0) return null;
  return ((current - previous) / previous) * 100;
}

export function trendLabel(trend) {
  if (trend === null) return '';
  const sign = trend >= 0 ? '+' : '';
  return `${sign}${trend.toFixed(1)}%`;
}

// For a given KPI key, is UP good or bad?
export function trendDirection(key, trend) {
  if (trend === null) return 'neutral';
  const upIsGood = key === 'laborHours' || key === 'delivery';
  if (trend > 0) return upIsGood ? 'good' : 'bad';
  if (trend < 0) return upIsGood ? 'bad' : 'good';
  return 'neutral';
}

export function aggregateByMonth(rows) {
  const map = {};
  for (const row of rows) {
    const key = row.month || 'Unknown';
    if (!map[key]) {
      map[key] = { month: key, laborHours: 0, bt: 0, delivery: 0, scrap: 0, absenteeism: 0, count: 0 };
    }
    map[key].laborHours += row.laborHours || 0;
    map[key].bt += row.bt || 0;
    map[key].delivery += row.delivery || 0;
    map[key].scrap += row.scrap || 0;
    map[key].absenteeism += row.absenteeism || 0;
    map[key].count += 1;
  }
  return Object.values(map).map((m) => ({
    ...m,
    delivery: m.count > 0 ? m.delivery / m.count : 0,
    scrap: m.count > 0 ? m.scrap / m.count : 0,
    absenteeism: m.count > 0 ? m.absenteeism / m.count : 0,
  }));
}

export const MONTH_ORDER = ['January','February','March','April','May','June','July','August','September','October','November','December'];

export function sortMonthRows(rows) {
  return [...rows].sort((a, b) => {
    const ai = MONTH_ORDER.indexOf(a.month);
    const bi = MONTH_ORDER.indexOf(b.month);
    if (ai === -1 && bi === -1) return String(a.month).localeCompare(String(b.month));
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });
}

export function formatLastUpdated(iso) {
  if (!iso) return 'Never';
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}
