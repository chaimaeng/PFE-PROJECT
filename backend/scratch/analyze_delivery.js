const XLSX = require('xlsx');
const path = require('path');

try {
  const filePath = path.join('c:', 'Users', 'Surface', 'Desktop', 'React app', 'master_dataset.xlsx');
  const workbook = XLSX.readFile(filePath);
  const sheet = workbook.Sheets['Delivery'];
  if (sheet) {
    const data = XLSX.utils.sheet_to_json(sheet);
    const summary = {};
    data.forEach(r => {
      const bu = r.BU;
      const dept = r.Main_Department || r.Department;
      if (!summary[bu]) summary[bu] = new Set();
      summary[bu].add(dept);
    });
    
    for (const bu in summary) {
      console.log(`BU: ${bu}, Departments:`, [...summary[bu]]);
    }
  }
} catch (err) {
  console.error('Error:', err.message);
}
