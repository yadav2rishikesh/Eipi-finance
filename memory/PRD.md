# EIPI Finance - Product Requirements Document

## Project Overview
EIPI Finance is a full-stack web application for an influencer marketing agency in India. It handles campaign management, approvals, notifications, and user management.

## Tech Stack
- **Frontend**: Next.js 14 (App Router), React, Tailwind CSS, shadcn/ui
- **Backend**: Next.js API Routes
- **Database**: Supabase (PostgreSQL)
- **Authentication**: Supabase Auth
- **Realtime**: Supabase Realtime for notifications
- **File Handling**: Excel parsing with xlsx library

## User Roles
1. **CEO** - Full access, approve/reject campaigns and users
2. **Admin** - Full access, approve/reject campaigns and users
3. **Sales Manager** - Upload campaigns, view all campaigns
4. **Finance** - Upload campaigns, view all campaigns
5. **BD Team** - Upload campaigns, view all campaigns
6. **Sales Team** - Upload campaigns, view all campaigns

## Database Schema (Supabase PostgreSQL)
- **user_profiles**: id, name, role, status, approved_at, approved_by, rejected_at, rejected_by, rejection_reason, created_at
- **campaigns**: id, brand_name, campaign_code, campaign_title, bd_owner, deliverable, invoice_amount, gst_rate, gst_amount, tds_rate, tds_amount, total_receivable, approval_status, status, approved_by, approved_at, rejected_by, rejected_at, rejection_reason, source_file_name, source_file_hash, created_by, created_at, deleted_at
- **cost_heads**: id, campaign_id, name, category, budgeted_amount, deleted_at, created_at
- **notifications**: id, user_id, type, title, message, campaign_id, campaign_code, is_read, created_at
- **audit_log**: id, table_name, record_id, action, changed_by, old_data, new_data, created_at

## Core Features

### ✅ Authentication (COMPLETED)
- Login with email/password via Supabase Auth
- Session management with JWT tokens
- Role-based access control

### ✅ Forgot Password (COMPLETED - March 16, 2026)
- "Forgot Password?" link on login page
- Email-based password reset via Supabase Auth
- Password reset page for new password entry
- Uses Supabase's `resetPasswordForEmail` method

### ✅ User Registration with Approval (COMPLETED)
- Public registration form (excludes admin/ceo roles)
- Registration creates user with "pending_approval" status
- Admin/CEO can approve or reject pending registrations
- Approved users can login; rejected/pending users cannot

### ✅ Campaign Management (COMPLETED)
- Excel file upload and parsing
- Campaign creation with financial calculations (GST, TDS)
- Campaign approval/rejection workflow
- Campaign code generation on approval
- Campaign list with filters (status, BD owner)
- Campaign detail view

### ✅ Notifications with Audio (COMPLETED - March 16, 2026)
- Real-time notifications via Supabase Realtime subscription + polling backup
- **5 Different notification sounds using Web Audio API**:
  - Sound 1: New Registration - two short beeps (CEO/admin only)
  - Sound 2: New Upload - three ascending beeps (CEO/admin only)  
  - Sound 3: Campaign Approved - pleasant two tone ding (BD team/sales manager)
  - Sound 4: Campaign Rejected - low single tone (uploader only)
  - Sound 5: Campaign Code Generated - celebratory three tones (sales manager/sales team)
- Bell icon shakes and bounces for 2 seconds on new notification
- Toast popup in bottom-right corner, stays for 5 seconds
- Red pulsing badge shows unread count
- Works on mobile browsers (Web Audio API)

### ✅ User Management (COMPLETED)
- Admin/CEO can view all users
- Admin/CEO can create new users (auto-approved)
- Admin/CEO can delete users
- Pending registrations section with approve/reject

## Test Credentials
- **Admin**: yadav2rishikesh@gmail.com / Eipi@2025
- **CEO**: eipimediaai@gmail.com / Eipi@2025

## API Endpoints
- `GET /api/health` - Health check
- `POST /api/auth/login` - User login
- `POST /api/auth/register` - User registration
- `POST /api/auth/forgot-password` - Request password reset
- `POST /api/auth/reset-password` - Reset password with token
- `GET /api/me` - Get current user profile
- `GET /api/campaigns` - List campaigns
- `GET /api/campaigns/pending` - List pending campaigns
- `GET /api/campaigns/:id` - Get campaign details
- `POST /api/campaigns/:id/approve` - Approve campaign
- `POST /api/campaigns/:id/reject` - Reject campaign
- `POST /api/upload` - Upload Excel file
- `GET /api/notifications` - Get notifications
- `PATCH /api/notifications/read-all` - Mark all as read
- `GET /api/admin/users` - List all users
- `POST /api/admin/users` - Create new user
- `DELETE /api/admin/users/:id` - Delete user
- `POST /api/admin/users/:id/approve` - Approve user
- `POST /api/admin/users/:id/reject` - Reject user
- `GET /api/bd-owners` - List BD owners

## Future Tasks (Backlog)
1. **Step 2 Features** (as mentioned in original requirements):
   - Expense logging
   - Payment tracking
   - Cashflow reports
   - P&L statements

## Changelog
- **March 16, 2026**: Completed MongoDB to Supabase migration
- **March 16, 2026**: Implemented Forgot Password functionality
- **March 16, 2026**: All API endpoints tested and working
- **March 16, 2026**: Frontend testing completed with 100% pass rate
- **March 16, 2026**: Complete UI Redesign - Fiscalis Style
- **March 16, 2026**: Added EiPi Media logo to app
- **March 16, 2026**: Implemented Campaign Revision feature

## Campaign Revision Feature (Added March 16, 2026)

### How It Works
- **Upload Revision**: On any approved campaign, BD team/sales can upload a revised Excel file
- **Side-by-Side Comparison**: Shows old vs new values with yellow highlights for changes
- **CEO Approval Required**: Revisions go to pending state until CEO/Admin approves
- **Campaign Code Never Changes**: DCH-2025-001-X4K9 stays the same across all revisions
- **Revision History**: Timeline view showing all versions with View Changes button

### API Endpoints
- `GET /api/campaigns/{id}/revisions` - Get all revisions for a campaign
- `POST /api/campaigns/{id}/revisions` - Submit a new revision
- `POST /api/campaigns/{id}/revisions/{revId}/approve` - Approve revision
- `POST /api/campaigns/{id}/revisions/{revId}/reject` - Reject revision
- `GET /api/revisions/pending` - Get all pending revisions (CEO/Admin)

### Database
- **New Table**: `campaign_revisions` - stores all revision data
- **New Columns on campaigns**: `current_revision_number`, `has_pending_revision`
- **Migration SQL**: `/app/migrations/campaign_revisions.sql`

### Notifications
- **revision_pending**: Double ascending tone (CEO/Admin)
- **revision_approved**: Pleasant ding (BD uploader)
- **revision_rejected**: Low tone (BD uploader)

### Rules
- Only one pending revision allowed per campaign
- Finance cannot log expenses while revision is pending
- Original version (v0) always preserved and viewable
- Revisions are append-only (never deleted)

## UI Design System - Fiscalis Style (Updated March 16, 2026)

### Color Palette
- **Primary Green**: #22c55e (buttons, active states, positive indicators)
- **Dark Green**: #16a34a (hover states)
- **Background**: #f8fafb (light gray)
- **Cards**: #ffffff with box-shadow: 0 1px 3px rgba(0,0,0,0.1)
- **Teal**: #115e59 (expense indicators)
- **Orange**: #f59e0b (pending indicators)
- **Red**: #ef4444 (negative indicators, errors)

### Typography
- **Primary Font**: Inter (all text)
- **Monospace Font**: JetBrains Mono (numbers, currency, codes)
- **Currency Format**: ₹XX,XX,XXX (Indian format)

### Components
- **Status Badges**: Rounded pills with colored backgrounds
  - Approved: #dcfce7 bg, #16a34a text
  - Pending: #fef9c3 bg, #ca8a04 text
  - Rejected: #fee2e2 bg, #dc2626 text
- **Sidebar**: White background, green active pills, section labels (OVERVIEW, MANAGEMENT)
- **Stat Cards**: Green gradient for primary, white with colored icons for secondary
- **Tables**: White cards, gray uppercase headers, hover highlights
- **Login Page**: Dark gradient background, white card with green accents
