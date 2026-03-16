// Setup script to initialize Supabase database
// Run with: node scripts/setup-supabase.js

const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://vztevtvoabotidjqntcg.supabase.co';
const supabaseServiceKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZ6dGV2dHZvYWJvdGlkanFudGNnIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3MzYzOTMzOSwiZXhwIjoyMDg5MjE1MzM5fQ.SY6bRvSjhzdC3xWq4rxtIoEsZEqIz7YY2kcg5A8AJSU';

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

async function setupDatabase() {
  console.log('Setting up Supabase database...');
  
  // Create user_profiles table
  console.log('Creating user_profiles table...');
  const { error: profilesError } = await supabase.rpc('exec_sql', {
    sql: `
      CREATE TABLE IF NOT EXISTS public.user_profiles (
        id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('ceo', 'admin', 'sales_manager', 'sales_team', 'bd_team', 'finance')),
        status TEXT DEFAULT 'pending_approval' CHECK (status IN ('pending_approval', 'approved', 'rejected')),
        approved_at TIMESTAMPTZ,
        approved_by UUID,
        rejected_at TIMESTAMPTZ,
        rejected_by UUID,
        rejection_reason TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `
  });
  
  if (profilesError) {
    console.log('Note: user_profiles may already exist or need manual creation');
  }
  
  // Create campaigns table
  console.log('Creating campaigns table...');
  const { error: campaignsError } = await supabase.rpc('exec_sql', {
    sql: `
      CREATE TABLE IF NOT EXISTS public.campaigns (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        brand_name TEXT NOT NULL,
        campaign_title TEXT,
        bd_owner TEXT,
        deliverable TEXT,
        campaign_code TEXT UNIQUE,
        invoice_amount NUMERIC(12,2) DEFAULT 0,
        gst_rate NUMERIC DEFAULT 18,
        gst_amount NUMERIC(12,2) GENERATED ALWAYS AS (invoice_amount * gst_rate / 100) STORED,
        tds_rate NUMERIC DEFAULT 10,
        tds_amount NUMERIC(12,2) GENERATED ALWAYS AS (invoice_amount * tds_rate / 100) STORED,
        total_receivable NUMERIC(12,2) GENERATED ALWAYS AS (invoice_amount + (invoice_amount * gst_rate / 100) - (invoice_amount * tds_rate / 100)) STORED,
        total_budget NUMERIC DEFAULT 0,
        approval_status TEXT DEFAULT 'pending_approval' CHECK (approval_status IN ('pending_approval', 'approved', 'rejected')),
        approved_by UUID,
        approved_at TIMESTAMPTZ,
        rejected_by UUID,
        rejected_at TIMESTAMPTZ,
        rejection_reason TEXT,
        status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'completed', 'cancelled')),
        source_file_url TEXT,
        source_file_name TEXT,
        source_file_hash TEXT,
        shoot_date DATE,
        invoice_date DATE,
        payment_due_date DATE,
        deleted_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        created_by UUID
      );
    `
  });
  
  if (campaignsError) {
    console.log('Note: campaigns may already exist or need manual creation');
  }
  
  console.log('Setup complete!');
}

async function createAdminUsers() {
  console.log('\\nCreating admin users...');
  
  // Create Admin user
  console.log('Creating admin account: yadav2rishikesh@gmail.com');
  const { data: adminUser, error: adminError } = await supabase.auth.admin.createUser({
    email: 'yadav2rishikesh@gmail.com',
    password: 'Eipi@2025',
    email_confirm: true,
    user_metadata: {
      name: 'Rishikesh Yadav',
      role: 'admin'
    }
  });
  
  if (adminError) {
    if (adminError.message.includes('already been registered')) {
      console.log('Admin user already exists');
    } else {
      console.error('Admin creation error:', adminError.message);
    }
  } else {
    console.log('Admin user created:', adminUser.user.id);
    
    // Create profile
    await supabase.from('user_profiles').upsert({
      id: adminUser.user.id,
      name: 'Rishikesh Yadav',
      role: 'admin',
      status: 'approved',
      approved_at: new Date().toISOString()
    });
  }
  
  // Create CEO user
  console.log('Creating CEO account: eipimediaai@gmail.com');
  const { data: ceoUser, error: ceoError } = await supabase.auth.admin.createUser({
    email: 'eipimediaai@gmail.com',
    password: 'Eipi@2025',
    email_confirm: true,
    user_metadata: {
      name: 'EIPI Media CEO',
      role: 'ceo'
    }
  });
  
  if (ceoError) {
    if (ceoError.message.includes('already been registered')) {
      console.log('CEO user already exists');
    } else {
      console.error('CEO creation error:', ceoError.message);
    }
  } else {
    console.log('CEO user created:', ceoUser.user.id);
    
    // Create profile
    await supabase.from('user_profiles').upsert({
      id: ceoUser.user.id,
      name: 'EIPI Media CEO',
      role: 'ceo',
      status: 'approved',
      approved_at: new Date().toISOString()
    });
  }
  
  console.log('\\nAdmin users setup complete!');
}

async function main() {
  try {
    await createAdminUsers();
  } catch (error) {
    console.error('Setup error:', error);
  }
}

main();
