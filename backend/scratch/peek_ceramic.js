const XLSX = require('xlsx');
const path = require('path');

try {
  const filePath = path.join('c:', 'Users', 'Surface', 'Desktop', 'React app', 'master_dataset.xlsx');
  const workbook = XLSX.readFile(filePath);
  const sheet = workbook.Sheets['Master_Data'];
  if (sheet) {
    const data = XLSX.utils.sheet_to_json(sheet);
    const qltyRows = data.filter(r => (r.Main_Department || '').toLowerCase().includes('qlty'));
    console.log('QLTY rows count:', qltyRows.length);
    console.log('Unique BUs for QLTY:', [...new Set(qltyRows.map(r => r.BU))]);
    
    const ceramicRows = data.filter(r => (r.Main_Department || '').toLowerCase().includes('ceramic'));
    console.log('Ceramic rows count:', ceramicRows.length);
    console.log('Unique BUs for Ceramic:', [...new Set(ceramicRows.map(r => r.BU))]);
  }
} catch (err) {
  console.error('Error:', err.message);
}
