/**
 * dataUtils.js — Helpers for restructuring KPI data for multi-series charts
 */

export const DEPARTMENTS = [
  'Wax', 
  'Gate',
  'INJECT',
  'Rework',
  'Shell', 
  'AUTOCL',
  'BACKUP',
  'MOLDPR',
  'PRIME1',
  'PRIMES',
  'Foundry', 
  'AM',
  'BURN',
  'COC',
  'VAC',
  'Ceramic',
  'Cut-Off',
  'Post Foundry',
  'AF', 'BLEND', 'DEBURC', 'FI', 'FPI', 'FV-CST', 'FVI', 'GRITAL', 'HT1', 'HT2', 'HT3', 'STR', 'WELD', 'XRAY',
  'KNOCK', 'KOLENE', 'GRITSI', 'GG', 'CUTOFF',
  'AF-M', 'DEBURR', 'EDM1', 'EDM2', 'FI-M', 'FV-MAC', 'GRIND', 'GRIT-M', 'GUNDRI', 'MILL', 'TURN',
  'Machining'
];

export const DEPT_GROUPS = {
  'Casting 1': ['Wax', 'Shell', 'Foundry', 'Ceramic'],
  'Casting 2': ['Cut-Off', 'Post Foundry'],
  'Machining': ['Machining']
};

export const DEPT_GROUP_KEYS = Object.keys(DEPT_GROUPS);

/**
 * Returns the sub-departments to be used for the BT Drill Down breakdown table.
 */
export function getBreakdownDepts(group, bu = 'BU1') {
  if (group === 'Casting 1') {
    return bu === 'BU1' ? ['Wax', 'Shell', 'Foundry'] : ['Wax', 'Shell', 'Foundry', 'Ceramic'];
  }
  if (group === 'Casting 2') {
    return ['Cut-Off', 'Post Foundry'];
  }
  if (group === 'Machining') {
    if (bu === 'BU1') {
      return ['AF-M', 'DEBURR', 'EDM1', 'EDM2', 'FV-MAC', 'GRIND', 'GRIT-M', 'GUNDRI', 'MILL', 'TURN'];
    } else {
      return ['MILL', 'TURN', 'DEBURR', 'FV-MAC'];
    }
  }
  return DEPT_GROUPS[group] || [];
}

/** 
 * Returns the list of departments that should be visible for a given KPI.
 * Per requirement: Shell is hidden only for the Delivery KPI.
 */
export function getVisibleDepts(kpiKey) {
  if (kpiKey === 'delivery') {
    return DEPARTMENTS.filter(d => d !== 'Shell');
  }
  return DEPARTMENTS;
}

export const DEPT_COLORS = {
  'Wax': '#6366f1',          // Indigo
  'Gate': '#38bdf8',          // Sky 400
  'INJECT': '#c084fc',        // Purple 400
  'Rework': '#f87171',        // Red 400
  'Shell': '#22d3ee',        // Cyan
  'AUTOCL': '#be185d',       // Rose 700
  'BACKUP': '#1d4ed8',       // Blue 700
  'MOLDPR': '#15803d',       // Green 700
  'PRIME1': '#b45309',       // Amber 700
  'PRIMES': '#6d28d9',       // Violet 700
  'Foundry': '#fbbf24',      // Amber
  'AM': '#0d9488',           // Teal 600
  'BURN': '#9f1239',         // Rose 800
  'COC': '#b45309',          // Amber 700
  'VAC': '#4338ca',          // Indigo 700
  'Ceramic': '#84cc16',      // Lime
  'Cut-Off': '#f97316',      // Orange
  'Post Foundry': '#ec4899',  // Pink
  'AF': '#ff4757',
  'BLEND': '#ff9f43',
  'DEBURC': '#70a1ff',
  'FI': '#7bed9f',
  'FPI': '#eccc68',
  'FV-CST': '#ff7f50',
  'FVI': '#a4b0be',
  'GRITAL': '#ffa502',
  'HT1': '#3742fa',
  'HT2': '#1e90ff',
  'HT3': '#2ed573',
  'STR': '#5352ed',
  'WELD': '#ff6348',
  'XRAY': '#ced6e0',
  'KNOCK': '#f39c12',
  'KOLENE': '#27ae60',
  'GRITSI': '#2980b9',
  'GG': '#8e44ad',
  'CUTOFF': '#c0392b',
  'AF-M': '#e74c3c',
  'DEBURR': '#e67e22',
  'EDM1': '#f1c40f',
  'EDM2': '#2ecc71',
  'FI-M': '#1abc9c',
  'FV-MAC': '#3498db',
  'GRIND': '#9b59b6',
  'GRIT-M': '#e91e63',
  'GUNDRI': '#00bcd4',
  'MILL': '#8bc34a',
  'TURN': '#ff5722',
  'Machining': '#a855f7',    // Purple
};




/**
 * Calculates the recommended Y-axis domain based on the Weekly view (max aggregation)
 * across all departments to set a consistent fixed scale.
 */
export function getKpiScale(buData, kpiKey) {
  if (!buData) return [0, 1000];
  
  if (kpiKey === 'delivery') return [0, 2000];
  if (kpiKey === 'scrap') return [0, 1000];

  let maxVal = 0;
  const visibleDepts = getVisibleDepts(kpiKey);
  
  visibleDepts.forEach(dept => {
    const rows = buData[dept] || [];
    const weekSums = {};
    rows.forEach(r => {
      const wk = r.week || 0;
      weekSums[wk] = (weekSums[wk] || 0) + (r[kpiKey] || 0);
    });
    const deptMax = Math.max(...Object.values(weekSums), 0);
    if (deptMax > maxVal) maxVal = deptMax;
  });

  if (maxVal === 0) return [0, 1000];
  const roundedMax = Math.ceil(maxVal / 100) * 100;
  return [0, Math.max(roundedMax, 100)]; 
}

const MONTH_MAP = { 
  'Jan': 'January', 'Feb': 'February', 'Mar': 'March', 'Apr': 'April', 
  'May': 'May', 'Jun': 'June', 'Jul': 'July', 'Aug': 'August', 
  'Sep': 'September', 'Oct': 'October', 'Nov': 'November', 'Dec': 'December' 
};

const MONTH_ORDER = ['January','February','March','April','May','June','July','August','September','October','November','December'];

/**
 * Transforms raw BU data into a format suitable for Grouped Bar Charts.
 */
export function transformToGroupedData(buData, kpiKey, view = 'weekly') {
  if (!buData) return [];

  const timeMap = {}; 
  const visibleDepts = getVisibleDepts(kpiKey);

  Object.entries(buData).forEach(([dept, deptRows]) => {
    if (!visibleDepts.includes(dept)) return; // SKIP EXCLUDED DEPTS

    deptRows.forEach((row) => {
      let timeKey;
      if (view === 'weekly') timeKey = `W${row.week}`;
      else if (view === 'monthly') timeKey = MONTH_MAP[row.month] || row.month;
      else timeKey = row.date; // Group by Date for Daily

      let val;
      if (kpiKey === 'delivery') {
        if (view === 'daily') val = row.deliveryDaily;
        else if (view === 'weekly') val = row.deliveryWeekly;
        else val = row.deliveryWeekly || row.deliveryDaily; // Monthly fallback
      } else {
        val = row[kpiKey];
      }

      if (val === null || val === undefined) return;

      if (!timeMap[timeKey]) {
        timeMap[timeKey] = { 
          time: timeKey, 
          weekNum: row.week || 0,
          date: row.date,
          month: row.month
        };
      }
      
      const isPercent = kpiKey === 'delivery' || kpiKey === 'scrap';
      if (isPercent) {
         val = (val > 0 && val <= 1) ? val * 1000 : val * 10;
      }
      
      timeMap[timeKey][dept] = (timeMap[timeKey][dept] || 0) + val;

    });
  });

  return Object.values(timeMap).sort((a, b) => {
    if (view === 'daily') return a.date.localeCompare(b.date);
    if (view === 'monthly') return MONTH_ORDER.indexOf(MONTH_MAP[a.month] || a.month) - MONTH_ORDER.indexOf(MONTH_MAP[b.month] || b.month);
    return a.weekNum - b.weekNum;
  });
}

/**
 * Transforms raw BU data for a single department.
 */
export function transformToSingleDeptData(buData, dept, kpiKey, view = 'weekly') {
  if (!buData || !buData[dept]) return [];

  // Double check if dept is visible for this KPI
  if (!getVisibleDepts(kpiKey).includes(dept)) return [];

  const rows = buData[dept];
  const timeMap = {};
  
  rows.forEach((row) => {
    let timeKey;
    if (view === 'weekly') timeKey = `W${row.week}`;
    else if (view === 'monthly') timeKey = MONTH_MAP[row.month] || row.month;
    else timeKey = row.date; // Group by Date for Daily

    let val;
    if (kpiKey === 'delivery') {
      if (view === 'daily') val = row.deliveryDaily;
      else if (view === 'weekly') val = row.deliveryWeekly;
      else val = row.deliveryWeekly || row.deliveryDaily; // Monthly fallback
    } else {
      val = row[kpiKey];
    }

    if (val === null || val === undefined) return;

    if (!timeMap[timeKey]) {
      timeMap[timeKey] = { 
        time: timeKey, 
        weekNum: row.week || 0,
        date: row.date,
        month: row.month,
        value: 0,
        dept: dept
      };
    }

    const isPercent = kpiKey === 'delivery' || kpiKey === 'scrap';
    if (isPercent) {
       val = (val > 0 && val <= 1) ? val * 1000 : val * 10;
    }
    timeMap[timeKey].value += val;

  });

  return Object.values(timeMap).sort((a, b) => {
    if (view === 'daily') return a.date.localeCompare(b.date);
    if (view === 'monthly') {
      const ma = MONTH_MAP[a.month] || a.month;
      const mb = MONTH_MAP[b.month] || b.month;
      return MONTH_ORDER.indexOf(ma) - MONTH_ORDER.indexOf(mb);
    }
    return a.weekNum - b.weekNum;
  });
}

/**
 * Aggregates frequency counts of BT descriptions for a list of departments.
 */
export function getBtDistribution(buData, group, bu = 'BU1') {
  const depts = getBreakdownDepts(group, bu);
  if (!buData || !Array.isArray(depts)) return [];
  const dist = {};

  depts.forEach(dept => {
    const rows = buData[dept] || [];
    rows.forEach(row => {
      if (row.btDescriptions) {
        Object.entries(row.btDescriptions).forEach(([desc, count]) => {
          dist[desc] = (dist[desc] || 0) + count;
        });
      }
    });
  });

  return Object.entries(dist)
    .map(([desc, count]) => ({ time: desc, value: count }))
    .sort((a, b) => b.value - a.value);
}

/**
 * Calculates breakdown of a specific BT description by sub-departments.
 */
export function getBtBreakdown(buData, group, description, bu = 'BU1') {
  if (!buData || !description) return [];
  const subDepts = getBreakdownDepts(group, bu);
  return subDepts.map(sub => {
    const rows = buData[sub] || [];
    let count = 0;
    rows.forEach(r => {
      if (r.btDescriptions && r.btDescriptions[description]) {
        count += r.btDescriptions[description];
      }
    });
    return { subArea: sub, count };
  });
}

/**
 * Returns the list of employees for a specific BT description and sub-department.
 */
export function getBtEmployees(buData, subDept, description) {
  if (!buData || !subDept || !description) return [];
  const rows = buData[subDept] || [];
  const employees = new Set();
  rows.forEach(r => {
    if (r.btRecords) {
      r.btRecords.forEach(rec => {
        if (rec.desc === description && rec.employee) {
          employees.add(rec.employee);
        }
      });
    }
  });
  return Array.from(employees).sort();
}

/**
 * Returns the number of declarations for a specific employee, BT description, and sub-department.
 */
export function getBtEmployeeCount(buData, subDept, description, employee) {
  if (!buData || !subDept || !description || !employee) return 0;
  const rows = buData[subDept] || [];
  let count = 0;
  rows.forEach(r => {
    if (r.btRecords) {
      r.btRecords.forEach(rec => {
        if (rec.desc === description && rec.employee === employee) {
          count++;
        }
      });
    }
  });
  return count;
}



