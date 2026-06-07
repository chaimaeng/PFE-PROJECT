/**
 * xlsxParser.js — REFACTORED for master_dataset.xlsx structure
 * 
 * Aggregates data from 'Master_Data' (EH, BT) and 'Delivery' sheets.
 */

const XLSX = require('xlsx');

const ALLOWED_DEPTS = [
  'Wax', 'Gate', 'INJECT', 'Rework', 
  'Shell', 'AUTOCL', 'BACKUP', 'MOLDPR', 'PRIME1', 'PRIMES', 
  'Foundry', 'AM', 'BURN', 'COC', 'VAC', 
  'Ceramic', 'Cut-Off', 'Post Foundry', 
  'AF', 'BLEND', 'DEBURC', 'FI', 'FPI', 'FV-CST', 'FVI', 'GRITAL', 'HT1', 'HT2', 'HT3', 'STR', 'WELD', 'XRAY',
  'KNOCK', 'KOLENE', 'GRITSI', 'GG', 'CUTOFF',
  'AF-M', 'DEBURR', 'EDM1', 'EDM2', 'FI-M', 'FV-MAC', 'GRIND', 'GRIT-M', 'GUNDRI', 'MILL', 'TURN',
  'Machining'
];

/**
 * Normalizes Department names. Returns null if department is not allowed.
 */
function normalizeDept(row) {
  const mainDept = (row['Main_Department'] || row['Department'] || '').toString().trim();
  const lower = mainDept.toLowerCase();
  
  if (lower.includes('wax')) return 'Wax';
  if (lower.includes('shell')) return 'Shell';
  if (lower.includes('foundry') && !lower.includes('post')) return 'Foundry';
  if (lower.includes('cut-off') || lower.includes('cut off')) return 'Cut-Off';
  if (lower.includes('post foundry')) return 'Post Foundry';
  if (lower.includes('machining')) return 'Machining';
  
  if (lower.includes('ceramic')) return 'Ceramic';
  
  // Generic mapping if not caught above but matches ALLOWED_DEPTS
  const match = ALLOWED_DEPTS.find(d => lower === d.toLowerCase());
  return match || null;
}

/**
 * Parses the Excel buffer and returns aggregated KPI data.
 */
function parseXlsxBuffer(buffer) {
  const workbook = XLSX.read(buffer, { type: 'buffer' });
  const aggregated = {}; // { BU: { Dept: { DateStr: { ... } } } }

  const monthsShort = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const daysShort = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  // Helper to get or create entry
  const getEntry = (bu, dept, dateObj, weekNum, monthVal) => {
    const monthIdx = (monthVal || (dateObj.getMonth() + 1)) - 1;
    const monthStr = monthsShort[monthIdx] || monthsShort[dateObj.getMonth()];
    const dayStr = daysShort[dateObj.getDay()];
    const dateStr = dateObj.toISOString().split('T')[0];

    if (!aggregated[bu]) aggregated[bu] = {};
    if (!aggregated[bu][dept]) aggregated[bu][dept] = {};
    
    if (!aggregated[bu][dept][dateStr]) {
      aggregated[bu][dept][dateStr] = {
        week: weekNum,
        day: dayStr,
        month: monthStr,
        date: dateStr,
        laborHours: 0,
        bt: 0,
        deliveryDaily: null,
        deliveryWeekly: null,
        btDescriptions: {},
        btRecords: [],
        // Helpers for averaging
        _dDaily: [],
        _dWeekly: []
      };
    }
    return aggregated[bu][dept][dateStr];
  };

  // 1. Process Master_Data (Earned Hours, BT)
  const masterSheet = workbook.Sheets['Master_Data'];
  if (masterSheet) {
    const rows = XLSX.utils.sheet_to_json(masterSheet);
    rows.forEach(row => {
      const bu = row['BU'] || 'General';
      const dept = normalizeDept(row);
      if (!dept) return;

      let dateObj;
      if (typeof row['Date'] === 'number') dateObj = new Date(Math.round((row['Date'] - 25569) * 86400 * 1000));
      else if (row['Date']) dateObj = new Date(row['Date']);
      else return;

      if (isNaN(dateObj.getTime())) return;

      let weekNum = row['WeekNumber'];
      if (typeof weekNum === 'string') weekNum = parseInt(weekNum.replace(/[^0-9]/g, '')) || 0;
      else weekNum = parseInt(weekNum) || 0;

      const type = row['Type'];
      const hours = parseFloat(row['Actual_Hours']) || 0;

      // Primary mapping
      const entry = getEntry(bu, dept, dateObj, weekNum, row['Month']);
      if (type === 'Earned Hours') entry.laborHours += hours;
      else if (type === 'BT') {
        entry.bt += hours;
        const desc = (row['BT DESCRIPTION'] || '').toString().trim();
        const employee = (row['Direct Name'] || row['Employee'] || row['Column_E'] || '').toString().trim();
        if (desc) {
          entry.btDescriptions[desc] = (entry.btDescriptions[desc] || 0) + 1;
          entry.btRecords.push({ desc, employee, hours });
        }
      }

      // SUB-FILTERING logic for Wax, Shell, and Foundry
      const wc = (row['WC'] || '').toString().trim();
      const wcLower = wc.toLowerCase();
      let subDept = null;

      if (dept === 'Wax') {
        if (wcLower === 'gate') subDept = 'Gate';
        else if (wcLower === 'inject') subDept = 'INJECT';
        else if (wcLower === 'rework') subDept = 'Rework';
      } else if (dept === 'Shell') {
        if (wcLower === 'autocl') subDept = 'AUTOCL';
        else if (wcLower === 'backup') subDept = 'BACKUP';
        else if (wcLower === 'moldpr') subDept = 'MOLDPR';
        else if (wcLower === 'prime1') subDept = 'PRIME1';
        else if (wcLower === 'primes') subDept = 'PRIMES';
      } else if (dept === 'Foundry') {
        if (wcLower === 'am') subDept = 'AM';
        else if (wcLower === 'burn') subDept = 'BURN';
        else if (wcLower === 'coc') subDept = 'COC';
        else if (wcLower === 'vac') subDept = 'VAC';
      } else if (dept === 'Post Foundry') {
        const pfMap = {
          'af': 'AF', 'blend': 'BLEND', 'deburc': 'DEBURC', 'fi': 'FI', 'fi-m': 'FI-M', 'fpi': 'FPI',
          'fv-cst': 'FV-CST', 'fvi': 'FVI', 'grital': 'GRITAL', 'ht1': 'HT1',
          'ht2': 'HT2', 'ht3': 'HT3', 'str': 'STR', 'weld': 'WELD', 'xray': 'XRAY', 'x-ray': 'XRAY'
        };
        subDept = pfMap[wcLower] || null;
      } else if (dept === 'Cut-Off') {
        const coMap = {
          'knock': 'KNOCK', 'kolene': 'KOLENE', 'gritsi': 'GRITSI', 'gg': 'GG', 'cutoff': 'CUTOFF'
        };
        subDept = coMap[wcLower] || null;
      } else if (dept === 'Machining') {
        const cmMap = {
          'af-m': 'AF-M', 'deburr': 'DEBURR', 'edm1': 'EDM1', 'edm2': 'EDM2',
          'fv-mac': 'FV-MAC', 'grind': 'GRIND', 'grit-m': 'GRIT-M',
          'gundri': 'GUNDRI', 'mill': 'MILL', 'turn': 'TURN'
        };
        subDept = cmMap[wcLower] || null;
      }

      if (subDept) {
        const subEntry = getEntry(bu, subDept, dateObj, weekNum, row['Month']);
        if (type === 'Earned Hours') subEntry.laborHours += hours;
        else if (type === 'BT') {
          subEntry.bt += hours;
          const desc = (row['BT DESCRIPTION'] || '').toString().trim();
          const employee = (row['Direct Name'] || row['Employee'] || row['Column_E'] || '').toString().trim();
          if (desc) {
            subEntry.btDescriptions[desc] = (subEntry.btDescriptions[desc] || 0) + 1;
            subEntry.btRecords.push({ desc, employee, hours });
          }
        }
      }
    });
  }

  // 2. Process Delivery sheet
  const deliverySheet = workbook.Sheets['Delivery'];
  if (deliverySheet) {
    const rows = XLSX.utils.sheet_to_json(deliverySheet);
    rows.forEach(row => {
      const bu = row['BU'] || 'General';
      const dept = normalizeDept(row);
      if (!dept) return;

      let dateObj;
      if (typeof row['Date'] === 'number') dateObj = new Date(Math.round((row['Date'] - 25569) * 86400 * 1000));
      else if (row['Date']) dateObj = new Date(row['Date']);
      else return;

      if (isNaN(dateObj.getTime())) return;

      let weekNum = row['WeekNumber'];
      if (typeof weekNum === 'string') weekNum = parseInt(weekNum.replace(/[^0-9]/g, '')) || 0;
      else weekNum = parseInt(weekNum) || 0;

      const entry = getEntry(bu, dept, dateObj, weekNum, row['Month']);
      const val = parseFloat(row['Efficiency_Pct']) || 0;
      const granularity = row['Type']; // 'Daily' or 'Weekly'

      if (granularity === 'Daily') entry._dDaily.push(val);
      else if (granularity === 'Weekly') entry._dWeekly.push(val);

      // MIRROR Wax sub-departments (Gate, INJECT, Rework)
      if (dept === 'Wax') {
        ['Gate', 'INJECT', 'Rework'].forEach(d => {
          const mirrorEntry = getEntry(bu, d, dateObj, weekNum, row['Month']);
          if (granularity === 'Daily') mirrorEntry._dDaily.push(val);
          else if (granularity === 'Weekly') mirrorEntry._dWeekly.push(val);
        });
      }

      // MIRROR Shell sub-departments
      if (dept === 'Shell') {
        ['AUTOCL', 'BACKUP', 'MOLDPR', 'PRIME1', 'PRIMES'].forEach(d => {
          const mirrorEntry = getEntry(bu, d, dateObj, weekNum, row['Month']);
          if (granularity === 'Daily') mirrorEntry._dDaily.push(val);
          else if (granularity === 'Weekly') mirrorEntry._dWeekly.push(val);
        });
      }

      // MIRROR Foundry sub-departments
      if (dept === 'Foundry') {
        ['AM', 'BURN', 'COC', 'VAC'].forEach(d => {
          const mirrorEntry = getEntry(bu, d, dateObj, weekNum, row['Month']);
          if (granularity === 'Daily') mirrorEntry._dDaily.push(val);
          else if (granularity === 'Weekly') mirrorEntry._dWeekly.push(val);
        });
      }

      // MIRROR Post Foundry sub-departments delivery data
      if (dept === 'Post Foundry') {
        const pfSubDepts = ['AF', 'BLEND', 'DEBURC', 'FI', 'FI-M', 'FPI', 'FV-CST', 'FVI', 'GRITAL', 'HT1', 'HT2', 'HT3', 'STR', 'WELD', 'XRAY'];
        pfSubDepts.forEach(d => {
          const mirrorEntry = getEntry(bu, d, dateObj, weekNum, row['Month']);
          if (granularity === 'Daily') mirrorEntry._dDaily.push(val);
          else if (granularity === 'Weekly') mirrorEntry._dWeekly.push(val);
        });
      }

      // MIRROR Cut-Off sub-departments delivery data
      if (dept === 'Cut-Off') {
        const coSubDepts = ['KNOCK', 'KOLENE', 'GRITSI', 'GG', 'CUTOFF'];
        coSubDepts.forEach(d => {
          const mirrorEntry = getEntry(bu, d, dateObj, weekNum, row['Month']);
          if (granularity === 'Daily') mirrorEntry._dDaily.push(val);
          else if (granularity === 'Weekly') mirrorEntry._dWeekly.push(val);
        });
      }

      // MIRROR Machining sub-departments delivery data
      if (dept === 'Machining') {
        const cmSubDepts = ['AF-M', 'DEBURR', 'EDM1', 'EDM2', 'FV-MAC', 'GRIND', 'GRIT-M', 'GUNDRI', 'MILL', 'TURN'];
        cmSubDepts.forEach(d => {
          const mirrorEntry = getEntry(bu, d, dateObj, weekNum, row['Month']);
          if (granularity === 'Daily') mirrorEntry._dDaily.push(val);
          else if (granularity === 'Weekly') mirrorEntry._dWeekly.push(val);
        });
      }

      // MIRROR After FPI logic for BU2 departments that share the same delivery target/data
      // Note: We use 'Post Foundry' as the anchor for BU2 delivery mirroring if it exists
      if (bu === 'BU2' && dept === 'Post Foundry') {
        ['Cut-Off', 'Ceramic'].forEach(d => {
          const mirrorEntry = getEntry(bu, d, dateObj, weekNum, row['Month']);
          if (granularity === 'Daily') mirrorEntry._dDaily.push(val);
          else if (granularity === 'Weekly') mirrorEntry._dWeekly.push(val);
        });
      }
    });
  }

  // Post-process: calculate averages and finalize structure
  const finalResults = {};
  Object.entries(aggregated).forEach(([bu, depts]) => {
    finalResults[bu] = {};
    Object.entries(depts).forEach(([dept, dates]) => {
      finalResults[bu][dept] = Object.values(dates).map(entry => {
        if (entry._dDaily.length > 0) {
          entry.deliveryDaily = entry._dDaily.reduce((a,b) => a+b, 0) / entry._dDaily.length;
        }
        if (entry._dWeekly.length > 0) {
          entry.deliveryWeekly = entry._dWeekly.reduce((a,b) => a+b, 0) / entry._dWeekly.length;
        }
        // Clean up temp fields
        delete entry._dDaily;
        delete entry._dWeekly;
        return entry;
      }).sort((a, b) => a.date.localeCompare(b.date));
    });
  });

  // Handle "Total" BU
  if (!finalResults['Total']) {
    finalResults['Total'] = {};
    Object.entries(finalResults).forEach(([bu, depts]) => {
      if (bu === 'Total' || bu === 'General') return;
      Object.entries(depts).forEach(([dept, rows]) => {
        if (!finalResults['Total'][dept]) finalResults['Total'][dept] = [];
        rows.forEach(row => {
          let existing = finalResults['Total'][dept].find(r => r.date === row.date);
          if (!existing) {
            finalResults['Total'][dept].push({ ...row });
          } else {
            existing.laborHours += row.laborHours;
            existing.bt += row.bt;
            
            // Merge BT Descriptions and Records for Total BU
            if (row.btDescriptions) {
              Object.entries(row.btDescriptions).forEach(([desc, count]) => {
                existing.btDescriptions[desc] = (existing.btDescriptions[desc] || 0) + count;
              });
            }
            if (row.btRecords) {
              if (!existing.btRecords) existing.btRecords = [];
              existing.btRecords = existing.btRecords.concat(row.btRecords);
            }
            // For Total BU, we average the delivery percentages of the depts
            if (row.deliveryDaily !== null) {
              existing.deliveryDaily = (existing.deliveryDaily === null) ? row.deliveryDaily : (existing.deliveryDaily + row.deliveryDaily) / 2;
            }
            if (row.deliveryWeekly !== null) {
              existing.deliveryWeekly = (existing.deliveryWeekly === null) ? row.deliveryWeekly : (existing.deliveryWeekly + row.deliveryWeekly) / 2;
            }
          }
        });
      });
    });
    Object.keys(finalResults['Total']).forEach(dept => {
      finalResults['Total'][dept].sort((a,b) => a.date.localeCompare(b.date));
    });
  }

  return finalResults;
}

module.exports = { parseXlsxBuffer, mergeKpiData: (arr) => arr[0] };

