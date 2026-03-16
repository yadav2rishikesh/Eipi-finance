import { NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto';
import { getCollection } from '@/lib/db';
import { getUserFromRequest, loginUser, createUser, canUpload, canApprove, ROLES } from '@/lib/auth';
import { generateCampaignCode, createCampaign, createCostHeads, calculateFinancials } from '@/lib/campaign';
import { createNotification, createNotificationsForRoles, getUserNotifications, markNotificationAsRead, markAllNotificationsAsRead, getUnreadCount } from '@/lib/notifications';
import { writeAuditLog } from '@/lib/audit';
import { parseExcelFile } from '@/lib/excel-parser';
import { formatIndianRupee } from '@/lib/format';

export const dynamic = 'force-dynamic';

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  };
}

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders() });
}

// Route handler
export async function GET(request, { params }) {
  const path = params?.path?.join('/') || '';
  
  try {
    // GET /api/health
    if (path === 'health') {
      return NextResponse.json({ status: 'ok', timestamp: new Date().toISOString() }, { headers: corsHeaders() });
    }
    
    // GET /api/me - Current user
    if (path === 'me') {
      const user = await getUserFromRequest(request);
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders() });
      }
      const unreadCount = await getUnreadCount(user.id);
      return NextResponse.json({ ...user, password: undefined, unreadCount }, { headers: corsHeaders() });
    }
    
    // GET /api/campaigns - List campaigns
    if (path === 'campaigns') {
      const user = await getUserFromRequest(request);
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders() });
      }
      
      const url = new URL(request.url);
      const status = url.searchParams.get('approval_status');
      const bdOwner = url.searchParams.get('bd_owner');
      const page = parseInt(url.searchParams.get('page') || '1');
      const limit = parseInt(url.searchParams.get('limit') || '25');
      
      const campaigns = await getCollection('campaigns');
      const query = { deleted_at: null };
      if (status && status !== 'all') {
        query.approval_status = status;
      }
      if (bdOwner) {
        query.bd_owner = { $regex: new RegExp(bdOwner, 'i') };
      }
      
      const total = await campaigns.countDocuments(query);
      const items = await campaigns
        .find(query)
        .sort({ created_at: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .toArray();
      
      return NextResponse.json({ campaigns: items, total, page, limit }, { headers: corsHeaders() });
    }
    
    // GET /api/campaigns/pending - Pending approvals
    if (path === 'campaigns/pending') {
      const user = await getUserFromRequest(request);
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders() });
      }
      
      const campaigns = await getCollection('campaigns');
      const items = await campaigns
        .find({ approval_status: 'pending_approval', deleted_at: null })
        .sort({ created_at: -1 })
        .toArray();
      
      return NextResponse.json({ campaigns: items }, { headers: corsHeaders() });
    }
    
    // GET /api/campaigns/[id] - Single campaign
    if (path.startsWith('campaigns/') && !path.includes('/approve') && !path.includes('/reject')) {
      const user = await getUserFromRequest(request);
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders() });
      }
      
      const id = path.split('/')[1];
      const campaigns = await getCollection('campaigns');
      const campaign = await campaigns.findOne({ id, deleted_at: null });
      
      if (!campaign) {
        return NextResponse.json({ error: 'Campaign not found' }, { status: 404, headers: corsHeaders() });
      }
      
      // Get cost heads
      const costHeads = await getCollection('cost_heads');
      const heads = await costHeads.find({ campaign_id: id, deleted_at: null }).toArray();
      
      // Get creator info
      const users = await getCollection('users');
      const creator = await users.findOne({ id: campaign.created_by });
      const approver = campaign.approved_by ? await users.findOne({ id: campaign.approved_by }) : null;
      const rejecter = campaign.rejected_by ? await users.findOne({ id: campaign.rejected_by }) : null;
      
      return NextResponse.json({
        ...campaign,
        cost_heads: heads,
        creator_name: creator?.name || 'Unknown',
        approver_name: approver?.name || null,
        rejecter_name: rejecter?.name || null
      }, { headers: corsHeaders() });
    }
    
    // GET /api/notifications
    if (path === 'notifications') {
      const user = await getUserFromRequest(request);
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders() });
      }
      
      const url = new URL(request.url);
      const unreadOnly = url.searchParams.get('unread') === 'true';
      
      const notifications = await getUserNotifications(user.id, unreadOnly, 20);
      const unreadCount = await getUnreadCount(user.id);
      
      return NextResponse.json({ notifications, unreadCount }, { headers: corsHeaders() });
    }
    
    // GET /api/users - List users (for admin)
    if (path === 'users') {
      const user = await getUserFromRequest(request);
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders() });
      }
      
      const users = await getCollection('users');
      const allUsers = await users.find({}).project({ password: 0 }).toArray();
      
      return NextResponse.json({ users: allUsers }, { headers: corsHeaders() });
    }
    
    // GET /api/admin/users - List all users (admin/ceo only)
    if (path === 'admin/users') {
      const user = await getUserFromRequest(request);
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders() });
      }
      
      if (!['ceo', 'admin'].includes(user.role)) {
        return NextResponse.json({ error: 'Access denied. Only CEO and Admin can manage users.' }, { status: 403, headers: corsHeaders() });
      }
      
      const users = await getCollection('users');
      const allUsers = await users.find({}).project({ password: 0 }).sort({ created_at: -1 }).toArray();
      
      return NextResponse.json({ users: allUsers }, { headers: corsHeaders() });
    }
    
    // GET /api/bd-owners - Unique BD owners
    if (path === 'bd-owners') {
      const user = await getUserFromRequest(request);
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders() });
      }
      
      const campaigns = await getCollection('campaigns');
      const bdOwners = await campaigns.distinct('bd_owner', { deleted_at: null });
      
      return NextResponse.json({ bd_owners: bdOwners.filter(Boolean) }, { headers: corsHeaders() });
    }
    
    return NextResponse.json({ error: 'Not found' }, { status: 404, headers: corsHeaders() });
  } catch (error) {
    console.error('GET error:', error);
    return NextResponse.json({ error: error.message }, { status: 500, headers: corsHeaders() });
  }
}

export async function POST(request, { params }) {
  const path = params?.path?.join('/') || '';
  
  try {
    // POST /api/auth/login
    if (path === 'auth/login') {
      const body = await request.json();
      const { email, password } = body;
      
      if (!email || !password) {
        return NextResponse.json({ error: 'Email and password are required' }, { status: 400, headers: corsHeaders() });
      }
      
      const result = await loginUser(email, password);
      if (result.error) {
        return NextResponse.json({ error: result.error }, { status: 401, headers: corsHeaders() });
      }
      
      return NextResponse.json(result, { headers: corsHeaders() });
    }
    
    // POST /api/auth/register - Self-registration (pending approval)
    if (path === 'auth/register') {
      const body = await request.json();
      const { email, password, name, role } = body;
      
      if (!email || !password || !name || !role) {
        return NextResponse.json({ error: 'All fields are required' }, { status: 400, headers: corsHeaders() });
      }
      
      // Validate email format
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        return NextResponse.json({ error: 'Invalid email format' }, { status: 400, headers: corsHeaders() });
      }
      
      // Validate password length
      if (password.length < 8) {
        return NextResponse.json({ error: 'Password must be at least 8 characters' }, { status: 400, headers: corsHeaders() });
      }
      
      // Only allow certain roles for self-registration (NO CEO/Admin)
      const allowedRoles = ['sales_manager', 'finance', 'bd_team', 'sales_team'];
      if (!allowedRoles.includes(role)) {
        return NextResponse.json({ error: 'Invalid role selected' }, { status: 400, headers: corsHeaders() });
      }
      
      try {
        const { registerUser } = await import('@/lib/auth');
        const user = await registerUser(email, password, name, role);
        
        // Create notification for Admin and CEO about new registration
        await createNotificationsForRoles(
          ['ceo', 'admin'],
          'user_registration',
          'New User Registration',
          `${name} (${email}) has registered as ${role.replace('_', ' ')}. Please review and approve.`,
          null,
          null
        );
        
        return NextResponse.json({ 
          message: 'Registration successful! Your account is pending approval. You will be notified once approved.',
          user 
        }, { headers: corsHeaders() });
      } catch (error) {
        if (error.message === 'User already exists') {
          return NextResponse.json({ error: 'An account with this email already exists' }, { status: 400, headers: corsHeaders() });
        }
        return NextResponse.json({ error: error.message }, { status: 400, headers: corsHeaders() });
      }
    }
    
    // POST /api/auth/seed - Seed initial admin accounts only
    if (path === 'auth/seed') {
      const users = await getCollection('users');
      
      // Check if admin accounts already exist
      const adminExists = await users.findOne({ email: 'yadav2rishikesh@gmail.com' });
      const ceoExists = await users.findOne({ email: 'eipimediaai@gmail.com' });
      
      if (adminExists && ceoExists) {
        return NextResponse.json({ message: 'Admin accounts already exist' }, { headers: corsHeaders() });
      }
      
      const seedUsers = [];
      
      // Developer admin account
      if (!adminExists) {
        seedUsers.push({ 
          email: 'yadav2rishikesh@gmail.com', 
          password: 'Eipi@2025', 
          name: 'Rishikesh Yadav', 
          role: 'admin' 
        });
      }
      
      // CEO account
      if (!ceoExists) {
        seedUsers.push({ 
          email: 'eipimediaai@gmail.com', 
          password: 'Eipi@2025', 
          name: 'EIPI Media CEO', 
          role: 'ceo' 
        });
      }
      
      for (const userData of seedUsers) {
        await createUser(userData.email, userData.password, userData.name, userData.role, 'approved');
      }
      
      return NextResponse.json({ 
        message: `Seeded ${seedUsers.length} admin account(s)`, 
        users: seedUsers.map(u => ({ email: u.email, role: u.role })) 
      }, { headers: corsHeaders() });
    }
    
    // POST /api/admin/users - Create new user (admin/ceo only)
    if (path === 'admin/users') {
      const user = await getUserFromRequest(request);
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders() });
      }
      
      if (!['ceo', 'admin'].includes(user.role)) {
        return NextResponse.json({ error: 'Access denied. Only CEO and Admin can manage users.' }, { status: 403, headers: corsHeaders() });
      }
      
      const body = await request.json();
      const { name, email, role, password } = body;
      
      // Validation
      if (!name || !name.trim()) {
        return NextResponse.json({ error: 'Full name is required' }, { status: 400, headers: corsHeaders() });
      }
      
      if (!email || !email.trim()) {
        return NextResponse.json({ error: 'Email is required' }, { status: 400, headers: corsHeaders() });
      }
      
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        return NextResponse.json({ error: 'Invalid email format' }, { status: 400, headers: corsHeaders() });
      }
      
      const validRoles = ['ceo', 'admin', 'sales_manager', 'sales_team', 'bd_team', 'finance'];
      if (!role || !validRoles.includes(role)) {
        return NextResponse.json({ error: 'Invalid role selected' }, { status: 400, headers: corsHeaders() });
      }
      
      if (!password || password.length < 8) {
        return NextResponse.json({ error: 'Password must be at least 8 characters' }, { status: 400, headers: corsHeaders() });
      }
      
      try {
        const newUser = await createUser(email.trim(), password, name.trim(), role, 'approved');
        return NextResponse.json({ user: newUser, message: 'User created successfully' }, { headers: corsHeaders() });
      } catch (error) {
        if (error.message === 'User already exists') {
          return NextResponse.json({ error: 'A user with this email already exists' }, { status: 400, headers: corsHeaders() });
        }
        throw error;
      }
    }
    
    // POST /api/admin/users/[id]/approve - Approve user registration
    if (path.match(/^admin\/users\/[^/]+\/approve$/)) {
      const user = await getUserFromRequest(request);
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders() });
      }
      
      if (!['ceo', 'admin'].includes(user.role)) {
        return NextResponse.json({ error: 'Access denied. Only CEO and Admin can approve users.' }, { status: 403, headers: corsHeaders() });
      }
      
      const id = path.split('/')[2];
      const users = await getCollection('users');
      const targetUser = await users.findOne({ id });
      
      if (!targetUser) {
        return NextResponse.json({ error: 'User not found' }, { status: 404, headers: corsHeaders() });
      }
      
      if (targetUser.status !== 'pending_approval') {
        return NextResponse.json({ error: 'User is not pending approval' }, { status: 400, headers: corsHeaders() });
      }
      
      await users.updateOne(
        { id },
        { 
          $set: { 
            status: 'approved',
            approved_at: new Date(),
            approved_by: user.id
          } 
        }
      );
      
      // Create notification for the approved user
      await createNotification(
        targetUser.id,
        'registration_approved',
        'Registration Approved ✅',
        'Your registration has been approved. You can now log in to EIPI Finance.',
        null,
        null
      );
      
      return NextResponse.json({ success: true, message: 'User approved successfully' }, { headers: corsHeaders() });
    }
    
    // POST /api/admin/users/[id]/reject - Reject user registration
    if (path.match(/^admin\/users\/[^/]+\/reject$/)) {
      const user = await getUserFromRequest(request);
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders() });
      }
      
      if (!['ceo', 'admin'].includes(user.role)) {
        return NextResponse.json({ error: 'Access denied. Only CEO and Admin can reject users.' }, { status: 403, headers: corsHeaders() });
      }
      
      const id = path.split('/')[2];
      const body = await request.json();
      const reason = body.reason?.trim() || 'No reason provided';
      
      const users = await getCollection('users');
      const targetUser = await users.findOne({ id });
      
      if (!targetUser) {
        return NextResponse.json({ error: 'User not found' }, { status: 404, headers: corsHeaders() });
      }
      
      if (targetUser.status !== 'pending_approval') {
        return NextResponse.json({ error: 'User is not pending approval' }, { status: 400, headers: corsHeaders() });
      }
      
      await users.updateOne(
        { id },
        { 
          $set: { 
            status: 'rejected',
            rejected_at: new Date(),
            rejected_by: user.id,
            rejection_reason: reason
          } 
        }
      );
      
      return NextResponse.json({ success: true, message: 'User rejected' }, { headers: corsHeaders() });
    }
    
    // POST /api/upload - Upload Excel file
    if (path === 'upload') {
      const user = await getUserFromRequest(request);
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders() });
      }
      
      if (!canUpload(user.role)) {
        return NextResponse.json({ error: 'You do not have permission to upload files' }, { status: 403, headers: corsHeaders() });
      }
      
      const formData = await request.formData();
      const file = formData.get('file');
      
      if (!file) {
        return NextResponse.json({ error: 'No file uploaded' }, { status: 400, headers: corsHeaders() });
      }
      
      // Validate file type
      const fileName = file.name.toLowerCase();
      if (!fileName.endsWith('.xlsx') && !fileName.endsWith('.xls')) {
        return NextResponse.json({ 
          error: 'Invalid file type. Only .xlsx or .xls files are allowed. PDF and other formats are not supported.' 
        }, { status: 400, headers: corsHeaders() });
      }
      
      // Validate file size (10MB)
      if (file.size > 10 * 1024 * 1024) {
        return NextResponse.json({ error: 'File size exceeds 10MB limit' }, { status: 400, headers: corsHeaders() });
      }
      
      const buffer = Buffer.from(await file.arrayBuffer());
      
      // Calculate file hash
      const fileHash = crypto.createHash('md5').update(buffer).digest('hex');
      
      // Check for duplicate file
      const campaigns = await getCollection('campaigns');
      const existingCampaign = await campaigns.findOne({ source_file_hash: fileHash });
      
      if (existingCampaign) {
        const uploadDate = new Date(existingCampaign.created_at).toLocaleDateString('en-IN');
        return NextResponse.json({
          error: 'Duplicate file',
          message: `This exact file was already uploaded on ${uploadDate}. It created campaign "${existingCampaign.brand_name}".`,
          existing_campaign: {
            id: existingCampaign.id,
            brand_name: existingCampaign.brand_name,
            created_at: existingCampaign.created_at
          }
        }, { status: 409, headers: corsHeaders() });
      }
      
      // Parse Excel file
      let parsed;
      try {
        parsed = parseExcelFile(buffer);
      } catch (error) {
        return NextResponse.json({ error: 'Failed to parse Excel file: ' + error.message }, { status: 422, headers: corsHeaders() });
      }
      
      // Hard fail validation
      if (!parsed.brand_name || parsed.brand_name.trim() === '') {
        return NextResponse.json({ error: 'Brand name is required but was not found in the file' }, { status: 422, headers: corsHeaders() });
      }
      
      if (!parsed.invoice_amount || parsed.invoice_amount <= 0) {
        return NextResponse.json({ error: 'Invoice amount is required' }, { status: 422, headers: corsHeaders() });
      }
      
      // Store file (base64 encoded in DB for simplicity)
      const fileData = buffer.toString('base64');
      
      // Create campaign
      const campaign = await createCampaign({
        brand_name: parsed.brand_name,
        bd_owner: parsed.bd_owner || 'Unassigned',
        deliverable: parsed.deliverable || '',
        invoice_amount: parsed.invoice_amount,
        gst_rate: 18,
        tds_rate: 10,
        source_file_url: fileData,
        source_file_name: file.name,
        source_file_hash: fileHash
      }, user.id);
      
      // Create cost heads
      const costHeads = await createCostHeads(campaign.id, parsed.cost_heads);
      
      // Create notifications for CEO and Admin
      await createNotificationsForRoles(
        ['ceo', 'admin'],
        'campaign_pending_approval',
        'New Campaign Pending Approval',
        `${parsed.brand_name} — ${formatIndianRupee(parsed.invoice_amount)} uploaded by ${user.name}`,
        campaign.id,
        null
      );
      
      // Write audit log
      await writeAuditLog('campaigns', campaign.id, 'INSERT', user.id, null, campaign);
      
      return NextResponse.json({
        campaign,
        cost_heads: costHeads,
        parse_warnings: parsed.warnings
      }, { headers: corsHeaders() });
    }
    
    // POST /api/campaigns/[id]/approve
    if (path.match(/^campaigns\/[^/]+\/approve$/)) {
      const user = await getUserFromRequest(request);
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders() });
      }
      
      if (!canApprove(user.role)) {
        return NextResponse.json({ error: 'Only CEO and Admin can approve campaigns' }, { status: 403, headers: corsHeaders() });
      }
      
      const id = path.split('/')[1];
      const campaigns = await getCollection('campaigns');
      const campaign = await campaigns.findOne({ id, deleted_at: null });
      
      if (!campaign) {
        return NextResponse.json({ error: 'Campaign not found' }, { status: 404, headers: corsHeaders() });
      }
      
      if (campaign.approval_status !== 'pending_approval') {
        return NextResponse.json({ error: 'Campaign is not pending approval' }, { status: 400, headers: corsHeaders() });
      }
      
      // Generate campaign code
      const year = new Date().getFullYear();
      const campaignCode = await generateCampaignCode(campaign.brand_name, year);
      
      // Update campaign
      const oldData = { ...campaign };
      await campaigns.updateOne(
        { id },
        {
          $set: {
            approval_status: 'approved',
            campaign_code: campaignCode,
            status: 'active',
            approved_by: user.id,
            approved_at: new Date()
          }
        }
      );
      
      const updatedCampaign = await campaigns.findOne({ id });
      
      // Create notifications for sales team
      await createNotificationsForRoles(
        ['sales_manager', 'sales_team'],
        'campaign_approved',
        'Campaign Approved ✅',
        `${campaign.brand_name} | ${campaignCode} | Invoice: ${formatIndianRupee(campaign.invoice_amount)}`,
        campaign.id,
        campaignCode
      );
      
      // Write audit log
      await writeAuditLog('campaigns', id, 'UPDATE', user.id, oldData, updatedCampaign);
      
      return NextResponse.json({ campaign: updatedCampaign, campaign_code: campaignCode }, { headers: corsHeaders() });
    }
    
    // POST /api/campaigns/[id]/reject
    if (path.match(/^campaigns\/[^/]+\/reject$/)) {
      const user = await getUserFromRequest(request);
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders() });
      }
      
      if (!canApprove(user.role)) {
        return NextResponse.json({ error: 'Only CEO and Admin can reject campaigns' }, { status: 403, headers: corsHeaders() });
      }
      
      const id = path.split('/')[1];
      const body = await request.json();
      const reason = body.reason?.trim();
      
      if (!reason) {
        return NextResponse.json({ error: 'Rejection reason is required' }, { status: 400, headers: corsHeaders() });
      }
      
      const campaigns = await getCollection('campaigns');
      const campaign = await campaigns.findOne({ id, deleted_at: null });
      
      if (!campaign) {
        return NextResponse.json({ error: 'Campaign not found' }, { status: 404, headers: corsHeaders() });
      }
      
      if (campaign.approval_status !== 'pending_approval') {
        return NextResponse.json({ error: 'Campaign is not pending approval' }, { status: 400, headers: corsHeaders() });
      }
      
      // Update campaign
      const oldData = { ...campaign };
      await campaigns.updateOne(
        { id },
        {
          $set: {
            approval_status: 'rejected',
            rejected_by: user.id,
            rejected_at: new Date(),
            rejection_reason: reason
          }
        }
      );
      
      const updatedCampaign = await campaigns.findOne({ id });
      
      // Create notification for campaign creator
      await createNotification(
        campaign.created_by,
        'campaign_rejected',
        'Campaign Rejected ❌',
        `${campaign.brand_name} was rejected. Reason: ${reason}. Please fix and reupload.`,
        campaign.id,
        null
      );
      
      // Write audit log
      await writeAuditLog('campaigns', id, 'UPDATE', user.id, oldData, updatedCampaign);
      
      return NextResponse.json({ campaign: updatedCampaign }, { headers: corsHeaders() });
    }
    
    return NextResponse.json({ error: 'Not found' }, { status: 404, headers: corsHeaders() });
  } catch (error) {
    console.error('POST error:', error);
    return NextResponse.json({ error: error.message }, { status: 500, headers: corsHeaders() });
  }
}

export async function PATCH(request, { params }) {
  const path = params?.path?.join('/') || '';
  
  try {
    // PATCH /api/notifications/[id]/read
    if (path.match(/^notifications\/[^/]+\/read$/)) {
      const user = await getUserFromRequest(request);
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders() });
      }
      
      const id = path.split('/')[1];
      const success = await markNotificationAsRead(id, user.id);
      
      if (!success) {
        return NextResponse.json({ error: 'Notification not found' }, { status: 404, headers: corsHeaders() });
      }
      
      return NextResponse.json({ success: true }, { headers: corsHeaders() });
    }
    
    // PATCH /api/notifications/read-all
    if (path === 'notifications/read-all') {
      const user = await getUserFromRequest(request);
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders() });
      }
      
      const count = await markAllNotificationsAsRead(user.id);
      
      return NextResponse.json({ success: true, count }, { headers: corsHeaders() });
    }
    
    return NextResponse.json({ error: 'Not found' }, { status: 404, headers: corsHeaders() });
  } catch (error) {
    console.error('PATCH error:', error);
    return NextResponse.json({ error: error.message }, { status: 500, headers: corsHeaders() });
  }
}

export async function DELETE(request, { params }) {
  const path = params?.path?.join('/') || '';
  
  try {
    // DELETE /api/campaigns/[id] - Soft delete
    if (path.match(/^campaigns\/[^/]+$/)) {
      const user = await getUserFromRequest(request);
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders() });
      }
      
      if (!canApprove(user.role)) {
        return NextResponse.json({ error: 'Only CEO and Admin can delete campaigns' }, { status: 403, headers: corsHeaders() });
      }
      
      const id = path.split('/')[1];
      const campaigns = await getCollection('campaigns');
      const campaign = await campaigns.findOne({ id, deleted_at: null });
      
      if (!campaign) {
        return NextResponse.json({ error: 'Campaign not found' }, { status: 404, headers: corsHeaders() });
      }
      
      const oldData = { ...campaign };
      await campaigns.updateOne(
        { id },
        { $set: { deleted_at: new Date() } }
      );
      
      // Write audit log
      await writeAuditLog('campaigns', id, 'SOFT_DELETE', user.id, oldData, { deleted_at: new Date() });
      
      return NextResponse.json({ success: true }, { headers: corsHeaders() });
    }
    
    // DELETE /api/admin/users/[id] - Delete user (admin/ceo only)
    if (path.match(/^admin\/users\/[^/]+$/)) {
      const user = await getUserFromRequest(request);
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders() });
      }
      
      if (!['ceo', 'admin'].includes(user.role)) {
        return NextResponse.json({ error: 'Access denied. Only CEO and Admin can manage users.' }, { status: 403, headers: corsHeaders() });
      }
      
      const id = path.split('/')[2];
      const users = await getCollection('users');
      const targetUser = await users.findOne({ id });
      
      if (!targetUser) {
        return NextResponse.json({ error: 'User not found' }, { status: 404, headers: corsHeaders() });
      }
      
      // Prevent self-deletion
      if (targetUser.id === user.id) {
        return NextResponse.json({ error: 'You cannot delete your own account' }, { status: 400, headers: corsHeaders() });
      }
      
      await users.deleteOne({ id });
      
      return NextResponse.json({ success: true, message: 'User deleted successfully' }, { headers: corsHeaders() });
    }
    
    return NextResponse.json({ error: 'Not found' }, { status: 404, headers: corsHeaders() });
  } catch (error) {
    console.error('DELETE error:', error);
    return NextResponse.json({ error: error.message }, { status: 500, headers: corsHeaders() });
  }
}
