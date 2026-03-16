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
  
  // STEP 1: Check Row 1 for BRAND NAME and BD PERSON NAME
  if (data.length > 0) {
    const row1 = data[0];
    for (let colIdx = 0; colIdx < row1.length; colIdx++) {
      const cell = String(row1[colIdx] || '').trim().toUpperCase();
      const nextCell = row1[colIdx + 1];
      
      // Check for "BRAND NAME" label
      if (cell === 'BRAND NAME' || cell === 'BRAND' || /^BRAND\s*NAME$/i.test(cell)) {
        if (nextCell) {
          result.brand_name = String(nextCell).trim();
        }
      }
      
      // Check for "BD PERSON NAME" or similar
      if (cell === 'BD PERSON NAME' || cell === 'BD NAME' || /BD\s*PERSON/i.test(cell) || /BD\s*NAME/i.test(cell)) {
        if (nextCell) {
          result.bd_owner = String(nextCell).trim();
        }
      }
    }
  }
  
  // STEP 2: Find the header row that contains "Invoice Amount" and identify column positions
  let headerRowIdx = -1;
  let columnMap = {};
  
  for (let rowIdx = 0; rowIdx < Math.min(data.length, 20); rowIdx++) {
    const row = data[rowIdx];
    for (let colIdx = 0; colIdx < row.length; colIdx++) {
      const cell = String(row[colIdx] || '').trim().toLowerCase();
      
      if (cell === 'invoice amount' || cell === 'invoiceamount') {
        headerRowIdx = rowIdx;
        // Now map all columns in this row
        for (let c = 0; c < row.length; c++) {
          const headerCell = String(row[c] || '').trim().toLowerCase();
          if (headerCell) {
            columnMap[headerCell] = c;
          }
        }
        break;
      }
    }
    if (headerRowIdx >= 0) break;
  }
  
  // STEP 3: Read numeric values from the NEXT ROW after header row
  if (headerRowIdx >= 0 && data.length > headerRowIdx + 1) {
    const valuesRow = data[headerRowIdx + 1];
    
    // Invoice Amount
    const invoiceCol = columnMap['invoice amount'] ?? columnMap['invoiceamount'];
    if (invoiceCol !== undefined) {
      result.invoice_amount = parseNumber(valuesRow[invoiceCol]);
    }
    
    // GST - check various column names
    const gstCol = columnMap['gst@18%'] ?? columnMap['gst @ 18%'] ?? columnMap['gst'] ?? columnMap['gst amount'];
    if (gstCol !== undefined) {
      result.gst_amount = parseNumber(valuesRow[gstCol]);
    }
    
    // TDS - check various column names
    const tdsCol = columnMap['tds@10%'] ?? columnMap['tds @ 10%'] ?? columnMap['tds'] ?? columnMap['tds amount'];
    if (tdsCol !== undefined) {
      result.tds_amount = parseNumber(valuesRow[tdsCol]);
    }
    
    // Receivable (for reference)
    const receivableCol = columnMap['receivable'] ?? columnMap['total receivable'];
    if (receivableCol !== undefined) {
      // We calculate this ourselves, but can use for validation
    }
  }
  
  // STEP 4: Parse cost heads from Column J (index 9) and Column K (index 10), starting from row 5 (index 4)
  const costHeadNameCol = 9;  // Column J
  const costHeadAmountCol = 10; // Column K
  const costHeadStartRow = 4; // Row 5 (0-indexed = 4)
  
  for (let rowIdx = costHeadStartRow; rowIdx < data.length; rowIdx++) {
    const row = data[rowIdx];
    const nameCell = row[costHeadNameCol];
    const amountCell = row[costHeadAmountCol];
    
    const name = String(nameCell || '').trim();
    const amount = parseNumber(amountCell);
    
    // Stop at empty row or TOTAL row
    if (!name || /^total$/i.test(name) || /^grand\s*total$/i.test(name)) {
      break;
    }
    
    // Skip if it looks like a header
    if (/projected|amount|cost\s*head/i.test(name)) {
      continue;
    }
    
    if (name && amount > 0) {
      result.cost_heads.push({
        name,
        budgeted_amount: amount,
        category: categorizeCostHead(name)
      });
    }
  }
  
  // FALLBACK: If no cost heads found in columns J/K, try the old scanning method
  if (result.cost_heads.length === 0) {
    let costHeadStartRow = -1;
    for (let rowIdx = 0; rowIdx < data.length; rowIdx++) {
      const row = data[rowIdx];
      const rowText = row.map(c => String(c || '').toLowerCase()).join(' ');
      if (/particulars|sr\s*no|s\.?\s*no|item|cost\s*head/i.test(rowText)) {
        costHeadStartRow = rowIdx + 1;
        break;
      }
    }
    
    if (costHeadStartRow > 0) {
      for (let rowIdx = costHeadStartRow; rowIdx < data.length; rowIdx++) {
        const row = data[rowIdx];
        const firstCell = String(row[0] || '').trim().toLowerCase();
        
        if (/^total$/i.test(firstCell) || /^grand\s*total$/i.test(firstCell)) {
          break;
        }
        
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
  }
  
  // FALLBACK: If brand name not found in row 1, scan all rows
  if (!result.brand_name) {
    for (let rowIdx = 0; rowIdx < data.length; rowIdx++) {
      const row = data[rowIdx];
      for (let colIdx = 0; colIdx < row.length; colIdx++) {
        const cell = String(row[colIdx] || '').trim();
        const nextCell = row[colIdx + 1];
        
        if (/brand\s*name|brand:|client/i.test(cell) && nextCell) {
          result.brand_name = String(nextCell).trim();
          break;
        }
      }
      if (result.brand_name) break;
    }
  }
  
  // FALLBACK: If BD owner not found, scan all rows
  if (!result.bd_owner) {
    for (let rowIdx = 0; rowIdx < data.length; rowIdx++) {
      const row = data[rowIdx];
      for (let colIdx = 0; colIdx < row.length; colIdx++) {
        const cell = String(row[colIdx] || '').trim();
        const nextCell = row[colIdx + 1];
        
        if (/^bd:?$/i.test(cell) || /bd\s*person/i.test(cell) || /bd\s*name/i.test(cell)) {
          if (nextCell) {
            result.bd_owner = String(nextCell).trim();
            break;
          }
        } else if (/bd:\s*(.+)/i.test(cell)) {
          const match = cell.match(/bd:\s*(.+)/i);
          if (match && match[1]) {
            result.bd_owner = match[1].trim();
            break;
          }
        }
      }
      if (result.bd_owner) break;
    }
  }
  
  // FALLBACK: If invoice amount not found via header method, scan for label-value pairs
  if (result.invoice_amount === 0) {
    for (let rowIdx = 0; rowIdx < data.length; rowIdx++) {
      const row = data[rowIdx];
      for (let colIdx = 0; colIdx < row.length; colIdx++) {
        const cell = String(row[colIdx] || '').trim();
        const nextCell = row[colIdx + 1];
        
        if (/invoice\s*amount|agency\s*fee/i.test(cell)) {
          const value = parseNumber(nextCell);
          if (value > 0) {
            result.invoice_amount = value;
            break;
          }
        }
      }
      if (result.invoice_amount > 0) break;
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
