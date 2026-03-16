-- Campaign Revisions Feature - Database Migration
-- Run this SQL in your Supabase SQL Editor

-- 1. Add revision tracking columns to campaigns table
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS current_revision_number integer DEFAULT 0;
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS has_pending_revision boolean DEFAULT false;

-- 2. Create campaign_revisions table
CREATE TABLE IF NOT EXISTS campaign_revisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  revision_number integer NOT NULL,
  brand_name text,
  bd_owner text,
  deliverable text,
  invoice_amount numeric,
  gst_amount numeric,
  tds_amount numeric,
  total_receivable numeric,
  total_budget numeric,
  cost_heads jsonb DEFAULT '[]'::jsonb,
  source_file_url text,
  source_file_name text,
  source_file_hash text,
  revision_reason text NOT NULL,
  status text DEFAULT 'pending_revision_approval' CHECK (status IN ('pending_revision_approval', 'approved', 'rejected')),
  uploaded_by uuid REFERENCES auth.users(id),
  uploaded_by_name text,
  approved_by uuid REFERENCES auth.users(id),
  approved_at timestamptz,
  rejected_by uuid REFERENCES auth.users(id),
  rejected_at timestamptz,
  rejected_reason text,
  changes_summary jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now(),
  UNIQUE(campaign_id, revision_number)
);

-- 3. Enable RLS on campaign_revisions
ALTER TABLE campaign_revisions ENABLE ROW LEVEL SECURITY;

-- 4. RLS Policies for campaign_revisions

-- All authenticated users can read
CREATE POLICY "Authenticated users can read revisions"
  ON campaign_revisions FOR SELECT
  TO authenticated
  USING (true);

-- BD team, sales team, sales manager, CEO, admin can insert
CREATE POLICY "Allowed roles can insert revisions"
  ON campaign_revisions FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role IN ('bd_team', 'sales_team', 'sales_manager', 'ceo', 'admin')
    )
  );

-- Only CEO and admin can update
CREATE POLICY "CEO and admin can update revisions"
  ON campaign_revisions FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role IN ('ceo', 'admin')
    )
  );

-- 5. Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_revisions_campaign_id ON campaign_revisions(campaign_id);
CREATE INDEX IF NOT EXISTS idx_revisions_status ON campaign_revisions(status);
CREATE INDEX IF NOT EXISTS idx_revisions_campaign_revision ON campaign_revisions(campaign_id, revision_number);

-- Done! The campaign_revisions table is now ready.
