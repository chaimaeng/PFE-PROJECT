const XLSX = require('xlsx');
const path = require('path');

try {
  const filePath = path.join('c:', 'Users', 'Surface', 'Desktop', 'React app', 'master_dataset.xlsx');
  const workbook = XLSX.readFile(filePath);
  
  const sheet = workbook.Sheets['Master_Data'];
  if (sheet) {
    const data = XLSX.utils.sheet_to_json(sheet);
    const depts = [...new Set(data.map(r => r.Department))];
    console.log('Unique "Department" column values:', depts);
    const mainDepts = [...new Set(data.map(r => r.Main_Department))];
    console.log('Unique "Main_Department" column values:', mainDepts);
  }
} catch (err) {
  console.error('Error:', err.message);
}
