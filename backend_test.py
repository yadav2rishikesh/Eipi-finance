#!/usr/bin/env python3
"""
EIPI Finance Backend API Test Suite
Tests all backend endpoints for the influencer marketing agency app
"""

import requests
import json
import os
import tempfile
import uuid
import time
from openpyxl import Workbook

# Configuration
BASE_URL = "https://eipi-finance.preview.emergentagent.com"
API_BASE = f"{BASE_URL}/api"

# Test accounts
TEST_ACCOUNTS = {
    'ceo': {'email': 'ceo@eipi.com', 'password': 'password123'},
    'admin': {'email': 'admin@eipi.com', 'password': 'password123'},
    'bd': {'email': 'bd@eipi.com', 'password': 'password123'},
    'sales': {'email': 'sales@eipi.com', 'password': 'password123'},
    'manager': {'email': 'manager@eipi.com', 'password': 'password123'}
}

# Global variables for test state
auth_tokens = {}
test_campaign_id = None
test_notification_id = None

class APITestError(Exception):
    pass

def make_request(method, endpoint, data=None, files=None, auth_token=None, expected_status=None):
    """Make HTTP request with error handling"""
    url = f"{API_BASE}{endpoint}"
    headers = {}
    
    if auth_token:
        headers['Authorization'] = f'Bearer {auth_token}'
    
    if data and not files:
        headers['Content-Type'] = 'application/json'
        data = json.dumps(data)
    
    try:
        response = requests.request(method, url, headers=headers, data=data, files=files, timeout=30)
        
        if expected_status and response.status_code != expected_status:
            print(f"❌ Expected status {expected_status}, got {response.status_code}")
            print(f"Response: {response.text}")
            raise APITestError(f"Status code mismatch: expected {expected_status}, got {response.status_code}")
        
        return response
    except requests.exceptions.RequestException as e:
        print(f"❌ Request failed: {e}")
        raise APITestError(f"Request failed: {e}")

def create_test_excel():
    """Create a test Excel file for upload testing"""
    wb = Workbook()
    ws = wb.active
    
    # Add test data to match expected format
    test_data = [
        ['Brand Name', 'Test Brand Campaign'],
        ['BD:', 'Test BD Owner'],
        ['Deliverable', 'Social Media Content'],
        ['Invoice Amount', 100000],
        ['GST', 18000],
        ['TDS', 10000],
        [''],
        ['Sr No', 'Particulars', 'Amount'],
        [1, 'Talent Fee', 50000],
        [2, 'Production Cost', 30000],
        [3, 'Travel Expenses', 10000],
        [4, 'Equipment Rental', 10000]
    ]
    
    for row_idx, row_data in enumerate(test_data, 1):
        for col_idx, cell_value in enumerate(row_data, 1):
            ws.cell(row=row_idx, column=col_idx, value=cell_value)
    
    # Save to temporary file
    temp_file = tempfile.NamedTemporaryFile(delete=False, suffix='.xlsx')
    wb.save(temp_file.name)
    temp_file.close()
    return temp_file.name

def test_health_check():
    """Test health endpoint"""
    print("\n🔍 Testing Health Check...")
    try:
        response = make_request('GET', '/health', expected_status=200)
        data = response.json()
        assert 'status' in data and data['status'] == 'ok'
        print("✅ Health check passed")
        return True
    except Exception as e:
        print(f"❌ Health check failed: {e}")
        return False

def test_auth_seed():
    """Test user seeding endpoint"""
    print("\n🔍 Testing User Seed...")
    try:
        response = make_request('POST', '/auth/seed')
        data = response.json()
        
        # Should either create users or return message that users exist
        if response.status_code == 200:
            if 'message' in data and ('Seeded' in data['message'] or 'already exist' in data['message']):
                print("✅ User seed endpoint working")
                return True
            else:
                print(f"❌ Unexpected response: {data}")
                return False
        else:
            print(f"❌ Seed failed with status {response.status_code}: {data}")
            return False
    except Exception as e:
        print(f"❌ Seed test failed: {e}")
        return False

def test_authentication():
    """Test login endpoints for all users"""
    print("\n🔍 Testing Authentication...")
    global auth_tokens
    
    success_count = 0
    
    for role, credentials in TEST_ACCOUNTS.items():
        try:
            print(f"  Testing login for {role}...")
            response = make_request('POST', '/auth/login', data=credentials, expected_status=200)
            data = response.json()
            
            # Verify response structure
            if 'token' in data and 'user' in data:
                auth_tokens[role] = data['token']
                user = data['user']
                
                # Verify user structure
                required_fields = ['id', 'email', 'name', 'role']
                if all(field in user for field in required_fields):
                    print(f"    ✅ {role} login successful")
                    success_count += 1
                else:
                    print(f"    ❌ {role} login missing fields: {user}")
                    
                # Verify JWT token format (basic check)
                if data['token'].count('.') != 2:
                    print(f"    ❌ {role} invalid JWT token format")
                    return False
            else:
                print(f"    ❌ {role} login missing token/user in response: {data}")
        except Exception as e:
            print(f"    ❌ {role} login failed: {e}")
    
    # Test invalid login
    try:
        print("  Testing invalid credentials...")
        response = make_request('POST', '/auth/login', 
                               data={'email': 'invalid@test.com', 'password': 'wrong'}, 
                               expected_status=401)
        print("    ✅ Invalid login properly rejected")
        success_count += 1
    except Exception as e:
        print(f"    ❌ Invalid login test failed: {e}")
    
    print(f"✅ Authentication tests passed: {success_count}/{len(TEST_ACCOUNTS) + 1}")
    return success_count >= len(TEST_ACCOUNTS)

def test_user_profile():
    """Test user profile endpoint"""
    print("\n🔍 Testing User Profile (/me)...")
    try:
        # Test with valid token
        ceo_token = auth_tokens.get('ceo')
        if not ceo_token:
            print("❌ No CEO token available for testing")
            return False
        
        response = make_request('GET', '/me', auth_token=ceo_token, expected_status=200)
        data = response.json()
        
        required_fields = ['id', 'email', 'name', 'role']
        if all(field in data for field in required_fields):
            # Should not include password
            if 'password' in data:
                print("❌ Password field exposed in user profile")
                return False
            print("✅ User profile endpoint working")
            return True
        else:
            print(f"❌ Missing required fields in profile: {data}")
            return False
    except Exception as e:
        print(f"❌ User profile test failed: {e}")
        return False

def test_file_upload():
    """Test Excel file upload functionality"""
    print("\n🔍 Testing File Upload...")
    global test_campaign_id
    
    # Create test Excel file
    excel_file = create_test_excel()
    
    try:
        # Test successful upload
        bd_token = auth_tokens.get('bd')
        if not bd_token:
            print("❌ No BD token available for upload testing")
            return False
        
        with open(excel_file, 'rb') as f:
            files = {'file': ('test_campaign.xlsx', f, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')}
            response = make_request('POST', '/upload', files=files, auth_token=bd_token, expected_status=200)
        
        data = response.json()
        
        # Verify response structure
        required_fields = ['campaign', 'cost_heads']
        if all(field in data for field in required_fields):
            campaign = data['campaign']
            test_campaign_id = campaign['id']  # Store for later tests
            
            # Verify campaign data types - money should be numbers, not strings
            if isinstance(campaign.get('invoice_amount'), (int, float)):
                print("✅ File upload successful, money values are numbers")
            else:
                print(f"❌ Invoice amount is not a number: {type(campaign.get('invoice_amount'))}")
                return False
            
            # Verify campaign status
            if campaign.get('approval_status') == 'pending_approval':
                print("✅ Campaign created with pending approval status")
            else:
                print(f"❌ Campaign has wrong status: {campaign.get('approval_status')}")
                return False
        else:
            print(f"❌ Upload response missing required fields: {data}")
            return False
        
        # Test duplicate file upload
        print("  Testing duplicate file detection...")
        with open(excel_file, 'rb') as f:
            files = {'file': ('test_campaign.xlsx', f, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')}
            response = make_request('POST', '/upload', files=files, auth_token=bd_token, expected_status=409)
        
        data = response.json()
        if 'error' in data and 'Duplicate file' in data['error']:
            print("    ✅ Duplicate file properly detected")
        else:
            print(f"    ❌ Duplicate detection failed: {data}")
            return False
        
        # Test invalid file type (simulating PDF upload)
        print("  Testing invalid file type...")
        try:
            # Create a dummy "PDF" file (just text file with .pdf extension)
            with tempfile.NamedTemporaryFile(delete=False, suffix='.pdf') as pdf_file:
                pdf_file.write(b"This is not a real PDF")
                pdf_file.flush()
                
                with open(pdf_file.name, 'rb') as f:
                    files = {'file': ('test.pdf', f, 'application/pdf')}
                    response = make_request('POST', '/upload', files=files, auth_token=bd_token, expected_status=400)
                
                data = response.json()
                if 'error' in data and 'Invalid file type' in data['error']:
                    print("    ✅ Invalid file type properly rejected")
                else:
                    print(f"    ❌ File type validation failed: {data}")
                    return False
                
                os.unlink(pdf_file.name)
        except Exception as e:
            print(f"    ❌ File type test failed: {e}")
            return False
        
        return True
        
    except Exception as e:
        print(f"❌ File upload test failed: {e}")
        return False
    finally:
        # Clean up
        if os.path.exists(excel_file):
            os.unlink(excel_file)

def test_campaign_operations():
    """Test campaign listing, retrieval, and filtering"""
    print("\n🔍 Testing Campaign Operations...")
    
    try:
        ceo_token = auth_tokens.get('ceo')
        if not ceo_token:
            print("❌ No CEO token available")
            return False
        
        # Test campaign listing
        print("  Testing campaign listing...")
        response = make_request('GET', '/campaigns', auth_token=ceo_token, expected_status=200)
        data = response.json()
        
        if 'campaigns' in data and isinstance(data['campaigns'], list):
            print("    ✅ Campaign listing working")
        else:
            print(f"    ❌ Campaign listing failed: {data}")
            return False
        
        # Test campaign listing with filters
        print("  Testing campaign filters...")
        response = make_request('GET', '/campaigns?approval_status=pending_approval&limit=10', 
                               auth_token=ceo_token, expected_status=200)
        data = response.json()
        
        if 'campaigns' in data:
            print("    ✅ Campaign filtering working")
        else:
            print(f"    ❌ Campaign filtering failed: {data}")
            return False
        
        # Test pending campaigns endpoint
        print("  Testing pending campaigns...")
        response = make_request('GET', '/campaigns/pending', auth_token=ceo_token, expected_status=200)
        data = response.json()
        
        if 'campaigns' in data:
            print("    ✅ Pending campaigns endpoint working")
        else:
            print(f"    ❌ Pending campaigns failed: {data}")
            return False
        
        # Test single campaign retrieval
        if test_campaign_id:
            print("  Testing single campaign retrieval...")
            response = make_request('GET', f'/campaigns/{test_campaign_id}', 
                                   auth_token=ceo_token, expected_status=200)
            data = response.json()
            
            if 'cost_heads' in data and isinstance(data['cost_heads'], list):
                print("    ✅ Single campaign retrieval with cost heads working")
            else:
                print(f"    ❌ Single campaign retrieval failed: {data}")
                return False
        
        return True
        
    except Exception as e:
        print(f"❌ Campaign operations test failed: {e}")
        return False

def test_approval_workflow():
    """Test campaign approval and rejection workflow"""
    print("\n🔍 Testing Approval Workflow...")
    
    if not test_campaign_id:
        print("❌ No test campaign available for approval testing")
        return False
    
    try:
        ceo_token = auth_tokens.get('ceo')
        sales_token = auth_tokens.get('sales')
        
        if not ceo_token or not sales_token:
            print("❌ Missing required tokens for approval testing")
            return False
        
        # Test unauthorized approval attempt
        print("  Testing unauthorized approval...")
        response = make_request('POST', f'/campaigns/{test_campaign_id}/approve', 
                               auth_token=sales_token, expected_status=403)
        data = response.json()
        
        if 'error' in data and 'CEO and Admin' in data['error']:
            print("    ✅ Unauthorized approval properly blocked")
        else:
            print(f"    ❌ Authorization check failed: {data}")
            return False
        
        # Create another campaign for rejection test FIRST (before approving the main one)
        excel_file = create_test_excel()
        try:
            with open(excel_file, 'rb') as f:
                # Modify filename to avoid duplicate detection
                files = {'file': (f'rejection_test_{uuid.uuid4()}.xlsx', f, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')}
                response = make_request('POST', '/upload', files=files, auth_token=auth_tokens.get('bd'), expected_status=200)
                rejection_campaign_id = response.json()['campaign']['id']
        finally:
            os.unlink(excel_file)
        
        # Test rejection without reason
        print("  Testing rejection without reason...")
        response = make_request('POST', f'/campaigns/{rejection_campaign_id}/reject', 
                               data={'reason': ''}, auth_token=ceo_token, expected_status=400)
        data = response.json()
        
        if 'error' in data and 'reason is required' in data['error']:
            print("    ✅ Rejection without reason properly blocked")
        else:
            print(f"    ❌ Rejection validation failed: {data}")
            return False
        
        # Test successful rejection
        print("  Testing campaign rejection...")
        rejection_reason = "Budget exceeds limit, please revise"
        response = make_request('POST', f'/campaigns/{rejection_campaign_id}/reject', 
                               data={'reason': rejection_reason}, auth_token=ceo_token, expected_status=200)
        data = response.json()
        
        if 'campaign' in data:
            campaign = data['campaign']
            if (campaign.get('approval_status') == 'rejected' and 
                campaign.get('rejection_reason') == rejection_reason):
                print("    ✅ Campaign rejection working correctly")
            else:
                print(f"    ❌ Rejection not properly recorded: {campaign}")
                return False
        else:
            print(f"    ❌ Rejection response missing campaign: {data}")
            return False
        
        # Test successful approval (now test with original campaign)
        print("  Testing campaign approval...")
        response = make_request('POST', f'/campaigns/{test_campaign_id}/approve', 
                               auth_token=ceo_token, expected_status=200)
        data = response.json()
        
        if 'campaign' in data and 'campaign_code' in data:
            campaign = data['campaign']
            campaign_code = data['campaign_code']
            
            # Verify approval status
            if campaign.get('approval_status') == 'approved':
                print(f"    ✅ Campaign approved with code: {campaign_code}")
                
                # Verify campaign code format (XXX-YYYY-NNN-XXXX)
                code_parts = campaign_code.split('-')
                if len(code_parts) == 4 and len(code_parts[0]) == 3 and len(code_parts[1]) == 4:
                    print("    ✅ Campaign code format is correct")
                else:
                    print(f"    ❌ Campaign code format is incorrect: {campaign_code}")
                    return False
            else:
                print(f"    ❌ Campaign not marked as approved: {campaign.get('approval_status')}")
                return False
        else:
            print(f"    ❌ Approval response missing required fields: {data}")
            return False
        
        return True
        
    except Exception as e:
        print(f"❌ Approval workflow test failed: {e}")
        return False

def test_notifications():
    """Test notification system"""
    print("\n🔍 Testing Notifications...")
    global test_notification_id
    
    try:
        ceo_token = auth_tokens.get('ceo')
        if not ceo_token:
            print("❌ No CEO token available")
            return False
        
        # Test notification listing
        print("  Testing notification listing...")
        response = make_request('GET', '/notifications', auth_token=ceo_token, expected_status=200)
        data = response.json()
        
        if 'notifications' in data and isinstance(data['notifications'], list):
            notifications = data['notifications']
            if notifications:
                test_notification_id = notifications[0]['id']
                print(f"    ✅ Notifications retrieved: {len(notifications)} notifications")
            else:
                print("    ✅ No notifications found (expected for new system)")
        else:
            print(f"    ❌ Notification listing failed: {data}")
            return False
        
        # Test notification marking as read (if we have notifications)
        if test_notification_id:
            print("  Testing mark notification as read...")
            response = make_request('PATCH', f'/notifications/{test_notification_id}/read', 
                                   auth_token=ceo_token, expected_status=200)
            data = response.json()
            
            if data.get('success'):
                print("    ✅ Notification marked as read")
            else:
                print(f"    ❌ Mark as read failed: {data}")
                return False
        
        # Test mark all as read
        print("  Testing mark all notifications as read...")
        response = make_request('PATCH', '/notifications/read-all', 
                               auth_token=ceo_token, expected_status=200)
        data = response.json()
        
        if 'success' in data and 'count' in data:
            print(f"    ✅ Mark all as read working, marked {data['count']} notifications")
        else:
            print(f"    ❌ Mark all as read failed: {data}")
            return False
        
        return True
        
    except Exception as e:
        print(f"❌ Notifications test failed: {e}")
        return False

def test_additional_endpoints():
    """Test additional endpoints like users, bd-owners"""
    print("\n🔍 Testing Additional Endpoints...")
    
    try:
        admin_token = auth_tokens.get('admin')
        if not admin_token:
            print("❌ No admin token available")
            return False
        
        # Test users endpoint
        print("  Testing users endpoint...")
        response = make_request('GET', '/users', auth_token=admin_token, expected_status=200)
        data = response.json()
        
        if 'users' in data and isinstance(data['users'], list):
            users = data['users']
            # Check that passwords are not exposed
            for user in users:
                if 'password' in user:
                    print("    ❌ Password exposed in users endpoint")
                    return False
            print(f"    ✅ Users endpoint working, {len(users)} users found")
        else:
            print(f"    ❌ Users endpoint failed: {data}")
            return False
        
        # Test BD owners endpoint
        print("  Testing BD owners endpoint...")
        response = make_request('GET', '/bd-owners', auth_token=admin_token, expected_status=200)
        data = response.json()
        
        if 'bd_owners' in data and isinstance(data['bd_owners'], list):
            print(f"    ✅ BD owners endpoint working, {len(data['bd_owners'])} owners found")
        else:
            print(f"    ❌ BD owners endpoint failed: {data}")
            return False
        
        return True
        
    except Exception as e:
        print(f"❌ Additional endpoints test failed: {e}")
        return False

def run_all_tests():
    """Run all backend tests"""
    print("🚀 Starting EIPI Finance Backend API Tests")
    print(f"Base URL: {BASE_URL}")
    
    test_results = {}
    
    # Health check first
    test_results['health'] = test_health_check()
    
    # Seed users
    test_results['seed'] = test_auth_seed()
    
    # Authentication
    test_results['auth'] = test_authentication()
    
    # User profile
    test_results['profile'] = test_user_profile()
    
    # File upload
    test_results['upload'] = test_file_upload()
    
    # Campaign operations
    test_results['campaigns'] = test_campaign_operations()
    
    # Approval workflow
    test_results['approval'] = test_approval_workflow()
    
    # Notifications
    test_results['notifications'] = test_notifications()
    
    # Additional endpoints
    test_results['additional'] = test_additional_endpoints()
    
    # Summary
    print("\n" + "="*60)
    print("📊 TEST SUMMARY")
    print("="*60)
    
    passed = 0
    total = len(test_results)
    
    for test_name, result in test_results.items():
        status = "✅ PASS" if result else "❌ FAIL"
        print(f"{test_name.upper():20} : {status}")
        if result:
            passed += 1
    
    print("-"*60)
    print(f"TOTAL: {passed}/{total} tests passed ({passed/total*100:.1f}%)")
    
    if passed == total:
        print("\n🎉 All backend tests passed successfully!")
        return True
    else:
        print(f"\n⚠️  {total - passed} tests failed. Check the output above for details.")
        return False

if __name__ == "__main__":
    try:
        success = run_all_tests()
        exit(0 if success else 1)
    except KeyboardInterrupt:
        print("\n⏹️  Tests interrupted by user")
        exit(1)
    except Exception as e:
        print(f"\n💥 Unexpected error: {e}")
        exit(1)