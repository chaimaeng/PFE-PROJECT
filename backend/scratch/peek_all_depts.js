const XLSX = require('xlsx');
const path = require('path');

try {
  const filePath = path.join('c:', 'Users', 'Surface', 'Desktop', 'React app', 'master_dataset.xlsx');
  const workbook = XLSX.readFile(filePath);
  
  ['Master_Data', 'Delivery'].forEach(sheetName => {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) {
      console.log(`Sheet "${sheetName}" not found.`);
    } else {
      const data = XLSX.utils.sheet_to_json(sheet);
      console.log(`--- Sheet: ${sheetName} ---`);
      const depts = [...new Set(data.map(r => r.Main_Department || r.Department))];
      console.log('Unique Departments:', depts);
    }
  });
} catch (err) {
  console.error('Error:', err.message);
}
