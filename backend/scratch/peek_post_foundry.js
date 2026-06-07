const XLSX = require('xlsx');
const path = require('path');

try {
  const filePath = path.join('c:', 'Users', 'Surface', 'Desktop', 'React app', 'master_dataset.xlsx');
  const workbook = XLSX.readFile(filePath);
  
  const sheet = workbook.Sheets['Master_Data'];
  if (sheet) {
    const data = XLSX.utils.sheet_to_json(sheet);
    const postFoundryRows = data.filter(r => (r.Main_Department || '').includes('Post Foundry'));
    const depts = [...new Set(postFoundryRows.map(r => r.Department))];
    console.log('Unique "Department" values for Main_Department "Post Foundry":', depts);
  }
} catch (err) {
  console.error('Error:', err.message);
}
