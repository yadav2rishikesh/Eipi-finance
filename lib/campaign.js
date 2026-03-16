import { getCollection } from './db';
import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto';

export async function generateCampaignCode(brandName, year) {
  const campaigns = await getCollection('campaigns');
  
  // Extract first 3 uppercase letters from brand name
  const letters = brandName.replace(/[^A-Za-z]/g, '').toUpperCase().substring(0, 3).padEnd(3, 'X');
  
  // Count existing campaigns for this brand this year
  const count = await campaigns.countDocuments({
    brand_name: { $regex: new RegExp(`^${brandName}$`, 'i') },
    created_at: {
      $gte: new Date(`${year}-01-01`),
      $lt: new Date(`${year + 1}-01-01`)
    },
    deleted_at: null
  });
  
  const sequence = String(count + 1).padStart(3, '0');
  
  // Generate unique suffix with retry logic
  for (let attempt = 0; attempt < 5; attempt++) {
    const suffix = crypto.randomBytes(2).toString('hex').toUpperCase().substring(0, 4);
    const code = `${letters}-${year}-${sequence}-${suffix}`;
    
    const existing = await campaigns.findOne({ campaign_code: code });
    if (!existing) {
      return code;
    }
  }
  
  throw new Error('Failed to generate unique campaign code after 5 attempts');
}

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

export async function createCampaign(data, userId) {
  const campaigns = await getCollection('campaigns');
  
  const financials = calculateFinancials(
    data.invoice_amount,
    data.gst_rate || 18,
    data.tds_rate || 10
  );
  
  const campaign = {
    id: uuidv4(),
    brand_name: data.brand_name,
    campaign_title: data.campaign_title || `${data.brand_name} Campaign`,
    bd_owner: data.bd_owner,
    deliverable: data.deliverable,
    campaign_code: null,
    ...financials,
    total_budget: data.total_budget || 0,
    approval_status: 'pending_approval',
    approved_by: null,
    approved_at: null,
    rejected_by: null,
    rejected_at: null,
    rejection_reason: null,
    status: 'draft',
    source_file_url: data.source_file_url,
    source_file_name: data.source_file_name,
    source_file_hash: data.source_file_hash,
    shoot_date: data.shoot_date,
    invoice_date: data.invoice_date,
    payment_due_date: data.payment_due_date,
    deleted_at: null,
    created_at: new Date(),
    created_by: userId
  };
  
  await campaigns.insertOne(campaign);
  return campaign;
}

export async function createCostHeads(campaignId, costHeads) {
  const collection = await getCollection('cost_heads');
  
  const heads = costHeads.map(head => ({
    id: uuidv4(),
    campaign_id: campaignId,
    name: head.name,
    category: head.category,
    budgeted_amount: head.budgeted_amount,
    deleted_at: null,
    created_at: new Date()
  }));
  
  if (heads.length > 0) {
    await collection.insertMany(heads);
  }
  
  return heads;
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
