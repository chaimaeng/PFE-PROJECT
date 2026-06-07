const fs = require('fs');
const path = require('path');
const { parseXlsxBuffer } = require('./src/xlsxParser');

const filePath = path.resolve(__dirname, '../master_dataset.xlsx');

try {
  if (!fs.existsSync(filePath)) {
    throw new Error(`File not found at ${filePath}`);
  }

  const buffer = fs.readFileSync(filePath);
  const results = parseXlsxBuffer(buffer, 'master_dataset.xlsx');

  console.log('--- TEST PARSE RESULTS ---');
  console.log('BUs Found:', Object.keys(results));
  
  Object.entries(results).forEach(([bu, depts]) => {
    console.log(`\n[BU: ${bu}]`);
    Object.entries(depts).forEach(([dept, rows]) => {
      console.log(`  - Dept: ${dept} (${rows.length} weeks)`);
      if (rows.length > 0) {
        console.log('    Sample Entry:', rows[0]);
      }
    });
  });

  // Verify a specific target
  if (results['BU1'] && results['BU1']['Gate']) {
    console.log('\n--- Deep Dive: BU1 > Gate ---');
    console.log(JSON.stringify(results['BU1']['Gate'], null, 2));
  }

} catch (error) {
  console.error('Test failed:', error.message);
}
