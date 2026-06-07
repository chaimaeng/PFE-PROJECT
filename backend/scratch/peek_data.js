const XLSX = require('xlsx');
const path = require('path');

try {
  const filePath = path.join('c:', 'Users', 'Surface', 'Desktop', 'React app', 'master_dataset.xlsx');
  const workbook = XLSX.readFile(filePath);
  const sheetName = 'Master_Data';
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) {
    console.log(`Sheet "${sheetName}" not found. Available sheets: ${workbook.SheetNames.join(', ')}`);
  } else {
    const data = XLSX.utils.sheet_to_json(sheet);
    console.log('Total Rows:', data.length);
    console.log('Headers:', Object.keys(data[0] || {}));
    console.log('First 3 rows:', JSON.stringify(data.slice(0, 3), null, 2));
    
    const bus = [...new Set(data.map(r => r.BU))];
    const depts = [...new Set(data.map(r => r.Main_Department))];
    const types = [...new Set(data.map(r => r.Type))];
    
    console.log('Unique BUs:', bus);
    console.log('Unique Departments:', depts);
    console.log('Unique Types:', types);
  }
} catch (err) {
  console.error('Error:', err.message);
}
