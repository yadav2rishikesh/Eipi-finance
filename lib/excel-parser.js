import * as XLSX from 'xlsx';
import { categorizeCostHead } from './campaign';

export function parseExcelFile(buffer) {
  const workbook = XLSX.read(buffer, { type: 'buffer' });
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  
  // Convert to array of arrays for scanning
  const data = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
  
  const result = {
    brand_name: null,
    bd_owner: null,
    deliverable: null,
    invoice_amount: 0,
    gst_amount: 0,
    tds_amount: 0,
    cost_heads: [],
    warnings: []
  };
  
  // Scan for values by looking for labels
  for (let rowIdx = 0; rowIdx < data.length; rowIdx++) {
    const row = data[rowIdx];
    for (let colIdx = 0; colIdx < row.length; colIdx++) {
      const cell = String(row[colIdx] || '').trim();
      const cellLower = cell.toLowerCase();
      const nextCell = row[colIdx + 1];
      
      // Brand Name
      if (/brand\s*name|brand:|client/i.test(cell) && nextCell) {
        result.brand_name = String(nextCell).trim();
      }
      
      // BD Owner
      if (/^bd:?$/i.test(cell.trim()) && nextCell) {
        result.bd_owner = String(nextCell).trim();
      } else if (/bd:\s*(.+)/i.test(cell)) {
        const match = cell.match(/bd:\s*(.+)/i);
        if (match && match[1]) {
          result.bd_owner = match[1].trim();
        }
      }
      
      // Deliverable
      if (/deliverable/i.test(cell) && nextCell) {
        result.deliverable = String(nextCell).trim();
      }
      
      // Invoice Amount / Agency Fee
      if (/invoice\s*amount|agency\s*fee/i.test(cell)) {
        const value = parseNumber(nextCell);
        if (value > 0) result.invoice_amount = value;
      }
      
      // GST
      if (/^gst$/i.test(cell) || /gst\s*amount/i.test(cell)) {
        const value = parseNumber(nextCell);
        if (value > 0) result.gst_amount = value;
      }
      
      // TDS
      if (/^tds$/i.test(cell) || /tds\s*amount/i.test(cell)) {
        const value = parseNumber(nextCell);
        if (value > 0) result.tds_amount = value;
      }
    }
  }
  
  // Parse cost heads table
  let costHeadStartRow = -1;
  for (let rowIdx = 0; rowIdx < data.length; rowIdx++) {
    const row = data[rowIdx];
    const rowText = row.map(c => String(c || '').toLowerCase()).join(' ');
    if (/particulars|sr\s*no|s\.?\s*no|item/i.test(rowText)) {
      costHeadStartRow = rowIdx + 1;
      break;
    }
  }
  
  if (costHeadStartRow > 0) {
    for (let rowIdx = costHeadStartRow; rowIdx < data.length; rowIdx++) {
      const row = data[rowIdx];
      const firstCell = String(row[0] || '').trim().toLowerCase();
      
      // Stop at total row
      if (/^total$/i.test(firstCell) || /^grand\s*total$/i.test(firstCell)) {
        break;
      }
      
      // Find name and amount in the row
      let name = null;
      let amount = 0;
      
      for (let colIdx = 0; colIdx < row.length; colIdx++) {
        const cell = row[colIdx];
        if (typeof cell === 'string' && cell.trim() && !name && isNaN(parseFloat(cell))) {
          name = cell.trim();
        }
        if (!isNaN(parseFloat(cell)) && parseFloat(cell) > 0) {
          amount = parseFloat(cell);
        }
      }
      
      if (name && amount > 0) {
        result.cost_heads.push({
          name,
          budgeted_amount: amount,
          category: categorizeCostHead(name)
        });
      }
    }
  }
  
  // Calculate GST/TDS if not found
  if (result.invoice_amount > 0) {
    if (result.gst_amount === 0) {
      result.gst_amount = result.invoice_amount * 0.18;
      result.warnings.push('GST not found in file, calculated as 18% of invoice amount');
    }
    if (result.tds_amount === 0) {
      result.tds_amount = result.invoice_amount * 0.10;
      result.warnings.push('TDS not found in file, calculated as 10% of invoice amount');
    }
  }
  
  // Add warnings for missing optional fields
  if (!result.bd_owner) {
    result.warnings.push('BD Owner not found in file');
  }
  if (!result.deliverable) {
    result.warnings.push('Deliverable not found in file');
  }
  if (result.cost_heads.length === 0) {
    result.warnings.push('No cost heads found in file');
  }
  
  return result;
}

function parseNumber(value) {
  if (typeof value === 'number') return value;
  if (!value) return 0;
  const cleaned = String(value).replace(/[₹,\s]/g, '');
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : num;
}
