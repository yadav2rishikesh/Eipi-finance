// Pure utility functions for campaign-related operations
// Database operations are handled directly in the API routes using Supabase

export function calculateFinancials(invoiceAmount, gstRate = 18, tdsRate = 10) {
  const gstAmount = invoiceAmount * gstRate / 100;
  const tdsAmount = invoiceAmount * tdsRate / 100;
  const totalReceivable = invoiceAmount + gstAmount - tdsAmount;
  
  return {
    invoice_amount: invoiceAmount,
    gst_rate: gstRate,
    gst_amount: gstAmount,
    tds_rate: tdsRate,
    tds_amount: tdsAmount,
    total_receivable: totalReceivable
  };
}

export function categorizeCostHead(name) {
  const lowerName = name.toLowerCase();
  
  if (/talent|artist|influencer|creator/.test(lowerName)) return 'talent';
  if (/director|dop|camera|crew|production/.test(lowerName)) return 'crew';
  if (/equipment|light|drone|gear/.test(lowerName)) return 'equipment';
  if (/edit|vfx|post|color|grade/.test(lowerName)) return 'post_production';
  if (/travel|hotel|transport|flight|cab/.test(lowerName)) return 'travel';
  if (/location|studio|venue|set/.test(lowerName)) return 'location';
  if (/food|catering|meal/.test(lowerName)) return 'catering';
  
  return 'misc';
}
