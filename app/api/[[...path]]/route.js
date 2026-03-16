import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';
import { parseExcelFile } from '@/lib/excel-parser';

export const dynamic = 'force-dynamic';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

function getSupabaseAdmin() {
  return createClient(supabaseUrl, supabaseServiceKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
}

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

// Get user from request
async function getUserFromRequest(request) {
  const authHeader = request.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  
  const token = authHeader.substring(7);
  const supabase = getSupabaseAdmin();
  
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) return null;
  
  // Get user profile
  const { data: profile } = await supabase
    .from('user_profiles')
    .select('*')
    .eq('id', user.id)
    .single();
  
  return {
    id: user.id,
    email: user.email,
    name: profile?.name || user.user_metadata?.name,
    role: profile?.role || user.user_metadata?.role,
    status: profile?.status || 'approved'
  };
}

// Helper to format Indian Rupees
function formatINR(amount) {
  if (!amount) return '₹0';
  return '₹' + Number(amount).toLocaleString('en-IN');
}

// Generate campaign code
async function generateCampaignCode(supabase, brandName, year) {
  const letters = brandName.replace(/[^A-Za-z]/g, '').toUpperCase().substring(0, 3).padEnd(3, 'X');
  
  const { count } = await supabase
    .from('campaigns')
    .select('*', { count: 'exact', head: true })
    .ilike('brand_name', brandName)
    .gte('created_at', `${year}-01-01`)
    .lt('created_at', `${year + 1}-01-01`)
    .is('deleted_at', null);
  
  const sequence = String((count || 0) + 1).padStart(3, '0');
  
  for (let attempt = 0; attempt < 5; attempt++) {
    const suffix = crypto.randomBytes(2).toString('hex').toUpperCase().substring(0, 4);
    const code = `${letters}-${year}-${sequence}-${suffix}`;
    
    const { data: existing } = await supabase
      .from('campaigns')
      .select('id')
      .eq('campaign_code', code)
      .single();
    
    if (!existing) return code;
  }
  
  throw new Error('Failed to generate unique campaign code');
}

// Create notification
async function createNotification(supabase, userId, type, title, message, campaignId = null, campaignCode = null) {
  await supabase.from('notifications').insert({
    user_id: userId,
    type,
    title,
    message,
    campaign_id: campaignId,
    campaign_code: campaignCode
  });
}

// Create notifications for roles
async function createNotificationsForRoles(supabase, roles, type, title, message, campaignId = null, campaignCode = null) {
  const { data: users } = await supabase
    .from('user_profiles')
    .select('id')
    .in('role', roles)
    .eq('status', 'approved');
  
  if (users) {
    for (const user of users) {
      await createNotification(supabase, user.id, type, title, message, campaignId, campaignCode);
    }
  }
}

// GET handler
export async function GET(request, { params }) {
  const path = params?.path?.join('/') || '';
  const supabase = getSupabaseAdmin();
  
  try {
    // GET /api/health
    if (path === 'health') {
      return NextResponse.json({ status: 'ok', timestamp: new Date().toISOString() }, { headers: corsHeaders() });
    }
    
    // GET /api/me
    if (path === 'me') {
      const user = await getUserFromRequest(request);
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders() });
      }
      
      const { count } = await supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('is_read', false);
      
      return NextResponse.json({ ...user, unreadCount: count || 0 }, { headers: corsHeaders() });
    }
    
    // GET /api/campaigns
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
      
      let query = supabase
        .from('campaigns')
        .select('*', { count: 'exact' })
        .is('deleted_at', null)
        .order('created_at', { ascending: false });
      
      if (status && status !== 'all') {
        query = query.eq('approval_status', status);
      }
      if (bdOwner) {
        query = query.ilike('bd_owner', `%${bdOwner}%`);
      }
      
      query = query.range((page - 1) * limit, page * limit - 1);
      
      const { data: campaigns, count, error } = await query;
      
      if (error) throw error;
      
      return NextResponse.json({ campaigns: campaigns || [], total: count || 0, page, limit }, { headers: corsHeaders() });
    }
    
    // GET /api/campaigns/pending
    if (path === 'campaigns/pending') {
      const user = await getUserFromRequest(request);
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders() });
      }
      
      const { data: campaigns } = await supabase
        .from('campaigns')
        .select('*')
        .eq('approval_status', 'pending_approval')
        .is('deleted_at', null)
        .order('created_at', { ascending: false });
      
      return NextResponse.json({ campaigns: campaigns || [] }, { headers: corsHeaders() });
    }
    
    // GET /api/campaigns/[id]
    if (path.startsWith('campaigns/') && !path.includes('/approve') && !path.includes('/reject')) {
      const user = await getUserFromRequest(request);
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders() });
      }
      
      const id = path.split('/')[1];
      
      const { data: campaign, error } = await supabase
        .from('campaigns')
        .select('*')
        .eq('id', id)
        .is('deleted_at', null)
        .single();
      
      if (error || !campaign) {
        return NextResponse.json({ error: 'Campaign not found' }, { status: 404, headers: corsHeaders() });
      }
      
      // Get cost heads
      const { data: costHeads } = await supabase
        .from('cost_heads')
        .select('*')
        .eq('campaign_id', id)
        .is('deleted_at', null);
      
      // Get creator name
      let creatorName = 'Unknown';
      if (campaign.created_by) {
        const { data: creator } = await supabase
          .from('user_profiles')
          .select('name')
          .eq('id', campaign.created_by)
          .single();
        if (creator) creatorName = creator.name;
      }
      
      // Get approver/rejecter names
      let approverName = null, rejecterName = null;
      if (campaign.approved_by) {
        const { data: approver } = await supabase.from('user_profiles').select('name').eq('id', campaign.approved_by).single();
        if (approver) approverName = approver.name;
      }
      if (campaign.rejected_by) {
        const { data: rejecter } = await supabase.from('user_profiles').select('name').eq('id', campaign.rejected_by).single();
        if (rejecter) rejecterName = rejecter.name;
      }
      
      return NextResponse.json({
        ...campaign,
        cost_heads: costHeads || [],
        creator_name: creatorName,
        approver_name: approverName,
        rejecter_name: rejecterName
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
      
      let query = supabase
        .from('notifications')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(20);
      
      if (unreadOnly) {
        query = query.eq('is_read', false);
      }
      
      const { data: notifications } = await query;
      
      const { count } = await supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('is_read', false);
      
      return NextResponse.json({ notifications: notifications || [], unreadCount: count || 0 }, { headers: corsHeaders() });
    }
    
    // GET /api/admin/users
    if (path === 'admin/users') {
      const user = await getUserFromRequest(request);
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders() });
      }
      
      if (!['ceo', 'admin'].includes(user.role)) {
        return NextResponse.json({ error: 'Access denied' }, { status: 403, headers: corsHeaders() });
      }
      
      const { data: profiles } = await supabase
        .from('user_profiles')
        .select('*')
        .order('created_at', { ascending: false });
      
      // Get emails from auth.users
      const { data: { users: authUsers } } = await supabase.auth.admin.listUsers();
      
      const users = (profiles || []).map(profile => {
        const authUser = authUsers?.find(u => u.id === profile.id);
        return {
          ...profile,
          email: authUser?.email || 'Unknown'
        };
      });
      
      return NextResponse.json({ users }, { headers: corsHeaders() });
    }
    
    // GET /api/bd-owners
    if (path === 'bd-owners') {
      const user = await getUserFromRequest(request);
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders() });
      }
      
      const { data: campaigns } = await supabase
        .from('campaigns')
        .select('bd_owner')
        .is('deleted_at', null);
      
      const bdOwners = [...new Set(campaigns?.map(c => c.bd_owner).filter(Boolean))];
      
      return NextResponse.json({ bd_owners: bdOwners }, { headers: corsHeaders() });
    }
    
    return NextResponse.json({ error: 'Not found' }, { status: 404, headers: corsHeaders() });
  } catch (error) {
    console.error('GET error:', error);
    return NextResponse.json({ error: error.message }, { status: 500, headers: corsHeaders() });
  }
}

// POST handler
export async function POST(request, { params }) {
  const path = params?.path?.join('/') || '';
  const supabase = getSupabaseAdmin();
  
  try {
    // POST /api/auth/login
    if (path === 'auth/login') {
      const body = await request.json();
      const { email, password } = body;
      
      if (!email || !password) {
        return NextResponse.json({ error: 'Email and password are required' }, { status: 400, headers: corsHeaders() });
      }
      
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      
      if (error) {
        return NextResponse.json({ error: 'Invalid email or password' }, { status: 401, headers: corsHeaders() });
      }
      
      // Get user profile
      const { data: profile } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('id', data.user.id)
        .single();
      
      // Check user status
      if (profile?.status === 'pending_approval') {
        return NextResponse.json({ error: 'Your registration is pending approval. Please wait for administrator approval.' }, { status: 401, headers: corsHeaders() });
      }
      
      if (profile?.status === 'rejected') {
        return NextResponse.json({ error: 'Your registration was not approved. Please contact your administrator.' }, { status: 401, headers: corsHeaders() });
      }
      
      return NextResponse.json({
        user: {
          id: data.user.id,
          email: data.user.email,
          name: profile?.name || data.user.user_metadata?.name,
          role: profile?.role || data.user.user_metadata?.role,
          status: profile?.status || 'approved'
        },
        token: data.session.access_token
      }, { headers: corsHeaders() });
    }
    
    // POST /api/auth/register
    if (path === 'auth/register') {
      const body = await request.json();
      const { email, password, name, role } = body;
      
      if (!email || !password || !name || !role) {
        return NextResponse.json({ error: 'All fields are required' }, { status: 400, headers: corsHeaders() });
      }
      
      const allowedRoles = ['sales_manager', 'finance', 'bd_team', 'sales_team'];
      if (!allowedRoles.includes(role)) {
        return NextResponse.json({ error: 'Invalid role selected' }, { status: 400, headers: corsHeaders() });
      }
      
      if (password.length < 8) {
        return NextResponse.json({ error: 'Password must be at least 8 characters' }, { status: 400, headers: corsHeaders() });
      }
      
      // Create user in Supabase Auth
      const { data: authData, error: authError } = await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { name, role }
      });
      
      if (authError) {
        if (authError.message.includes('already been registered')) {
          return NextResponse.json({ error: 'An account with this email already exists' }, { status: 400, headers: corsHeaders() });
        }
        return NextResponse.json({ error: authError.message }, { status: 400, headers: corsHeaders() });
      }
      
      // Create user profile with pending status
      await supabase.from('user_profiles').insert({
        id: authData.user.id,
        name,
        role,
        status: 'pending_approval'
      });
      
      // Notify admin and CEO
      await createNotificationsForRoles(supabase, ['ceo', 'admin'], 'user_registration', 'New User Registration', `${name} (${email}) has registered as ${role.replace('_', ' ')}. Please review and approve.`);
      
      return NextResponse.json({ 
        message: 'Registration successful! Your account is pending approval.',
        user: { id: authData.user.id, email, name, role, status: 'pending_approval' }
      }, { headers: corsHeaders() });
    }
    
    // POST /api/auth/forgot-password
    if (path === 'auth/forgot-password') {
      const body = await request.json();
      const { email } = body;
      
      if (!email) {
        return NextResponse.json({ error: 'Email is required' }, { status: 400, headers: corsHeaders() });
      }
      
      // Check if user exists
      const { data: { users } } = await supabase.auth.admin.listUsers();
      const userExists = users?.some(u => u.email?.toLowerCase() === email.toLowerCase());
      
      if (!userExists) {
        return NextResponse.json({ error: 'No account found with this email.' }, { status: 404, headers: corsHeaders() });
      }
      
      // Send password reset email via Supabase
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${process.env.NEXT_PUBLIC_BASE_URL}/reset-password`
      });
      
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400, headers: corsHeaders() });
      }
      
      return NextResponse.json({ message: 'Password reset link sent to your email. Please check your inbox.' }, { headers: corsHeaders() });
    }
    
    // POST /api/auth/reset-password
    if (path === 'auth/reset-password') {
      const body = await request.json();
      const { access_token, password } = body;
      
      if (!password || password.length < 8) {
        return NextResponse.json({ error: 'Password must be at least 8 characters' }, { status: 400, headers: corsHeaders() });
      }
      
      // Update password using the access token
      const { error } = await supabase.auth.admin.updateUserById(
        (await supabase.auth.getUser(access_token)).data.user?.id,
        { password }
      );
      
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400, headers: corsHeaders() });
      }
      
      return NextResponse.json({ message: 'Password updated successfully. Please login.' }, { headers: corsHeaders() });
    }
    
    // POST /api/auth/seed
    if (path === 'auth/seed') {
      const seedUsers = [
        { email: 'eipimediaai@gmail.com', password: 'Eipi@2025', role: 'ceo', name: 'CEO' },
        { email: 'yadav2rishikesh@gmail.com', password: 'Eipi@2025', role: 'admin', name: 'Developer' }
      ];
      
      const results = [];
      
      for (const seedUser of seedUsers) {
        // Check if user already exists in auth
        const { data: { users } } = await supabase.auth.admin.listUsers();
        const existingUser = users?.find(u => u.email === seedUser.email);
        
        if (existingUser) {
          // Check if profile exists
          const { data: profile } = await supabase
            .from('user_profiles')
            .select('id')
            .eq('id', existingUser.id)
            .single();
          
          if (!profile) {
            // Create missing profile
            await supabase.from('user_profiles').insert({
              id: existingUser.id,
              name: seedUser.name,
              role: seedUser.role,
              status: 'approved',
              approved_at: new Date().toISOString()
            });
            results.push({ email: seedUser.email, action: 'profile_created' });
          } else {
            results.push({ email: seedUser.email, action: 'already_exists' });
          }
        } else {
          // Create new user in auth
          const { data: authData, error: authError } = await supabase.auth.admin.createUser({
            email: seedUser.email,
            password: seedUser.password,
            email_confirm: true,
            user_metadata: { name: seedUser.name, role: seedUser.role }
          });
          
          if (authError) {
            results.push({ email: seedUser.email, action: 'error', error: authError.message });
            continue;
          }
          
          // Create profile
          await supabase.from('user_profiles').insert({
            id: authData.user.id,
            name: seedUser.name,
            role: seedUser.role,
            status: 'approved',
            approved_at: new Date().toISOString()
          });
          
          results.push({ email: seedUser.email, action: 'created' });
        }
      }
      
      return NextResponse.json({ message: 'Seed complete', results }, { headers: corsHeaders() });
    }
    
    // POST /api/admin/users
    if (path === 'admin/users') {
      const user = await getUserFromRequest(request);
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders() });
      }
      
      if (!['ceo', 'admin'].includes(user.role)) {
        return NextResponse.json({ error: 'Access denied' }, { status: 403, headers: corsHeaders() });
      }
      
      const body = await request.json();
      const { name, email, role, password } = body;
      
      if (!name || !email || !role || !password) {
        return NextResponse.json({ error: 'All fields are required' }, { status: 400, headers: corsHeaders() });
      }
      
      if (password.length < 8) {
        return NextResponse.json({ error: 'Password must be at least 8 characters' }, { status: 400, headers: corsHeaders() });
      }
      
      const { data: authData, error: authError } = await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { name, role }
      });
      
      if (authError) {
        if (authError.message.includes('already been registered')) {
          return NextResponse.json({ error: 'A user with this email already exists' }, { status: 400, headers: corsHeaders() });
        }
        return NextResponse.json({ error: authError.message }, { status: 400, headers: corsHeaders() });
      }
      
      // Create profile as approved (admin created)
      await supabase.from('user_profiles').insert({
        id: authData.user.id,
        name,
        role,
        status: 'approved',
        approved_at: new Date().toISOString(),
        approved_by: user.id
      });
      
      return NextResponse.json({ 
        user: { id: authData.user.id, email, name, role, status: 'approved' },
        message: 'User created successfully'
      }, { headers: corsHeaders() });
    }
    
    // POST /api/admin/users/[id]/approve
    if (path.match(/^admin\/users\/[^/]+\/approve$/)) {
      const user = await getUserFromRequest(request);
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders() });
      }
      
      if (!['ceo', 'admin'].includes(user.role)) {
        return NextResponse.json({ error: 'Access denied' }, { status: 403, headers: corsHeaders() });
      }
      
      const id = path.split('/')[2];
      
      const { data: profile } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('id', id)
        .single();
      
      if (!profile) {
        return NextResponse.json({ error: 'User not found' }, { status: 404, headers: corsHeaders() });
      }
      
      if (profile.status !== 'pending_approval') {
        return NextResponse.json({ error: 'User is not pending approval' }, { status: 400, headers: corsHeaders() });
      }
      
      await supabase
        .from('user_profiles')
        .update({
          status: 'approved',
          approved_at: new Date().toISOString(),
          approved_by: user.id
        })
        .eq('id', id);
      
      // Notify the user
      await createNotification(supabase, id, 'registration_approved', 'Registration Approved ✅', 'Your registration has been approved. You can now log in.');
      
      return NextResponse.json({ success: true, message: 'User approved' }, { headers: corsHeaders() });
    }
    
    // POST /api/admin/users/[id]/reject
    if (path.match(/^admin\/users\/[^/]+\/reject$/)) {
      const user = await getUserFromRequest(request);
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders() });
      }
      
      if (!['ceo', 'admin'].includes(user.role)) {
        return NextResponse.json({ error: 'Access denied' }, { status: 403, headers: corsHeaders() });
      }
      
      const id = path.split('/')[2];
      const body = await request.json();
      const reason = body.reason || 'Registration not approved';
      
      await supabase
        .from('user_profiles')
        .update({
          status: 'rejected',
          rejected_at: new Date().toISOString(),
          rejected_by: user.id,
          rejection_reason: reason
        })
        .eq('id', id);
      
      return NextResponse.json({ success: true, message: 'User rejected' }, { headers: corsHeaders() });
    }
    
    // POST /api/upload
    if (path === 'upload') {
      const user = await getUserFromRequest(request);
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders() });
      }
      
      const formData = await request.formData();
      const file = formData.get('file');
      
      if (!file) {
        return NextResponse.json({ error: 'No file uploaded' }, { status: 400, headers: corsHeaders() });
      }
      
      const fileName = file.name.toLowerCase();
      if (!fileName.endsWith('.xlsx') && !fileName.endsWith('.xls')) {
        return NextResponse.json({ error: 'Invalid file type. Only .xlsx or .xls files are allowed.' }, { status: 400, headers: corsHeaders() });
      }
      
      if (file.size > 10 * 1024 * 1024) {
        return NextResponse.json({ error: 'File size exceeds 10MB limit' }, { status: 400, headers: corsHeaders() });
      }
      
      const buffer = Buffer.from(await file.arrayBuffer());
      const fileHash = crypto.createHash('md5').update(buffer).digest('hex');
      
      // Check duplicate
      const { data: existingCampaign } = await supabase
        .from('campaigns')
        .select('*')
        .eq('source_file_hash', fileHash)
        .single();
      
      if (existingCampaign) {
        return NextResponse.json({
          error: 'Duplicate file',
          message: `This file was already uploaded on ${new Date(existingCampaign.created_at).toLocaleDateString('en-IN')}. It created campaign "${existingCampaign.brand_name}".`,
          existing_campaign: existingCampaign
        }, { status: 409, headers: corsHeaders() });
      }
      
      // Parse Excel
      let parsed;
      try {
        parsed = parseExcelFile(buffer);
      } catch (error) {
        return NextResponse.json({ error: 'Failed to parse Excel file: ' + error.message }, { status: 422, headers: corsHeaders() });
      }
      
      if (!parsed.brand_name) {
        return NextResponse.json({ error: 'Brand name is required but was not found in the file' }, { status: 422, headers: corsHeaders() });
      }
      
      if (!parsed.invoice_amount || parsed.invoice_amount <= 0) {
        return NextResponse.json({ error: 'Invoice amount is required' }, { status: 422, headers: corsHeaders() });
      }
      
      // Calculate financials
      const gstAmount = parsed.gst_amount || parsed.invoice_amount * 0.18;
      const tdsAmount = parsed.tds_amount || parsed.invoice_amount * 0.10;
      const totalReceivable = parsed.invoice_amount + gstAmount - tdsAmount;
      
      // Insert campaign
      const { data: campaign, error: campaignError } = await supabase
        .from('campaigns')
        .insert({
          brand_name: parsed.brand_name,
          campaign_title: `${parsed.brand_name} Campaign`,
          bd_owner: parsed.bd_owner || 'Unassigned',
          deliverable: parsed.deliverable || '',
          invoice_amount: parsed.invoice_amount,
          gst_rate: 18,
          gst_amount: gstAmount,
          tds_rate: 10,
          tds_amount: tdsAmount,
          total_receivable: totalReceivable,
          source_file_name: file.name,
          source_file_hash: fileHash,
          created_by: user.id
        })
        .select()
        .single();
      
      if (campaignError) throw campaignError;
      
      // Insert cost heads
      const costHeads = [];
      if (parsed.cost_heads && parsed.cost_heads.length > 0) {
        for (const head of parsed.cost_heads) {
          const { data: costHead } = await supabase
            .from('cost_heads')
            .insert({
              campaign_id: campaign.id,
              name: head.name,
              category: head.category,
              budgeted_amount: head.budgeted_amount
            })
            .select()
            .single();
          if (costHead) costHeads.push(costHead);
        }
      }
      
      // Notify CEO and Admin
      await createNotificationsForRoles(
        supabase,
        ['ceo', 'admin'],
        'campaign_pending_approval',
        'New Campaign Pending Approval',
        `${parsed.brand_name} — ${formatINR(parsed.invoice_amount)} uploaded by ${user.name}`,
        campaign.id
      );
      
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
      
      if (!['ceo', 'admin'].includes(user.role)) {
        return NextResponse.json({ error: 'Only CEO and Admin can approve campaigns' }, { status: 403, headers: corsHeaders() });
      }
      
      const id = path.split('/')[1];
      
      const { data: campaign } = await supabase
        .from('campaigns')
        .select('*')
        .eq('id', id)
        .is('deleted_at', null)
        .single();
      
      if (!campaign) {
        return NextResponse.json({ error: 'Campaign not found' }, { status: 404, headers: corsHeaders() });
      }
      
      if (campaign.approval_status !== 'pending_approval') {
        return NextResponse.json({ error: 'Campaign is not pending approval' }, { status: 400, headers: corsHeaders() });
      }
      
      // Generate campaign code
      const year = new Date().getFullYear();
      const campaignCode = await generateCampaignCode(supabase, campaign.brand_name, year);
      
      // Update campaign
      const { data: updatedCampaign, error } = await supabase
        .from('campaigns')
        .update({
          approval_status: 'approved',
          campaign_code: campaignCode,
          status: 'active',
          approved_by: user.id,
          approved_at: new Date().toISOString()
        })
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      
      // Notify sales team
      await createNotificationsForRoles(
        supabase,
        ['sales_manager', 'sales_team'],
        'campaign_approved',
        'Campaign Approved ✅',
        `${campaign.brand_name} | ${campaignCode} | Invoice: ${formatINR(campaign.invoice_amount)}`,
        campaign.id,
        campaignCode
      );
      
      return NextResponse.json({ campaign: updatedCampaign, campaign_code: campaignCode }, { headers: corsHeaders() });
    }
    
    // POST /api/campaigns/[id]/reject
    if (path.match(/^campaigns\/[^/]+\/reject$/)) {
      const user = await getUserFromRequest(request);
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders() });
      }
      
      if (!['ceo', 'admin'].includes(user.role)) {
        return NextResponse.json({ error: 'Only CEO and Admin can reject campaigns' }, { status: 403, headers: corsHeaders() });
      }
      
      const id = path.split('/')[1];
      const body = await request.json();
      const reason = body.reason?.trim();
      
      if (!reason) {
        return NextResponse.json({ error: 'Rejection reason is required' }, { status: 400, headers: corsHeaders() });
      }
      
      const { data: campaign } = await supabase
        .from('campaigns')
        .select('*')
        .eq('id', id)
        .is('deleted_at', null)
        .single();
      
      if (!campaign) {
        return NextResponse.json({ error: 'Campaign not found' }, { status: 404, headers: corsHeaders() });
      }
      
      if (campaign.approval_status !== 'pending_approval') {
        return NextResponse.json({ error: 'Campaign is not pending approval' }, { status: 400, headers: corsHeaders() });
      }
      
      const { data: updatedCampaign } = await supabase
        .from('campaigns')
        .update({
          approval_status: 'rejected',
          rejected_by: user.id,
          rejected_at: new Date().toISOString(),
          rejection_reason: reason
        })
        .eq('id', id)
        .select()
        .single();
      
      // Notify creator
      if (campaign.created_by) {
        await createNotification(
          supabase,
          campaign.created_by,
          'campaign_rejected',
          'Campaign Rejected ❌',
          `${campaign.brand_name} was rejected. Reason: ${reason}`,
          campaign.id
        );
      }
      
      return NextResponse.json({ campaign: updatedCampaign }, { headers: corsHeaders() });
    }
    
    return NextResponse.json({ error: 'Not found' }, { status: 404, headers: corsHeaders() });
  } catch (error) {
    console.error('POST error:', error);
    return NextResponse.json({ error: error.message }, { status: 500, headers: corsHeaders() });
  }
}

// PATCH handler
export async function PATCH(request, { params }) {
  const path = params?.path?.join('/') || '';
  const supabase = getSupabaseAdmin();
  
  try {
    // PATCH /api/notifications/[id]/read
    if (path.match(/^notifications\/[^/]+\/read$/)) {
      const user = await getUserFromRequest(request);
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders() });
      }
      
      const id = path.split('/')[1];
      
      await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', id)
        .eq('user_id', user.id);
      
      return NextResponse.json({ success: true }, { headers: corsHeaders() });
    }
    
    // PATCH /api/notifications/read-all
    if (path === 'notifications/read-all') {
      const user = await getUserFromRequest(request);
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders() });
      }
      
      const { count } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', user.id)
        .eq('is_read', false);
      
      return NextResponse.json({ success: true, count }, { headers: corsHeaders() });
    }
    
    return NextResponse.json({ error: 'Not found' }, { status: 404, headers: corsHeaders() });
  } catch (error) {
    console.error('PATCH error:', error);
    return NextResponse.json({ error: error.message }, { status: 500, headers: corsHeaders() });
  }
}

// DELETE handler
export async function DELETE(request, { params }) {
  const path = params?.path?.join('/') || '';
  const supabase = getSupabaseAdmin();
  
  try {
    // DELETE /api/admin/users/[id]
    if (path.match(/^admin\/users\/[^/]+$/)) {
      const user = await getUserFromRequest(request);
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders() });
      }
      
      if (!['ceo', 'admin'].includes(user.role)) {
        return NextResponse.json({ error: 'Access denied' }, { status: 403, headers: corsHeaders() });
      }
      
      const id = path.split('/')[2];
      
      if (id === user.id) {
        return NextResponse.json({ error: 'You cannot delete your own account' }, { status: 400, headers: corsHeaders() });
      }
      
      // Delete from auth
      await supabase.auth.admin.deleteUser(id);
      
      // Profile will be deleted via CASCADE
      
      return NextResponse.json({ success: true }, { headers: corsHeaders() });
    }
    
    // DELETE /api/campaigns/[id]
    if (path.match(/^campaigns\/[^/]+$/)) {
      const user = await getUserFromRequest(request);
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders() });
      }
      
      if (!['ceo', 'admin'].includes(user.role)) {
        return NextResponse.json({ error: 'Only CEO and Admin can delete campaigns' }, { status: 403, headers: corsHeaders() });
      }
      
      const id = path.split('/')[1];
      
      await supabase
        .from('campaigns')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', id);
      
      return NextResponse.json({ success: true }, { headers: corsHeaders() });
    }
    
    return NextResponse.json({ error: 'Not found' }, { status: 404, headers: corsHeaders() });
  } catch (error) {
    console.error('DELETE error:', error);
    return NextResponse.json({ error: error.message }, { status: 500, headers: corsHeaders() });
  }
}
