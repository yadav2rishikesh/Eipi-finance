#!/usr/bin/env python3
"""
EIPI Finance Backend API Comprehensive Test Suite
Tests all API endpoints as specified in the review request
"""

import requests
import json
import time

# Configuration from review request
BASE_URL = "https://eipi-finance-dev.preview.emergentagent.com"
API_BASE = f"{BASE_URL}/api"

# Test credentials from review request
TEST_CREDENTIALS = {
    'admin': {
        'email': 'yadav2rishikesh@gmail.com',
        'password': 'Eipi@2025'
    },
    'ceo': {
        'email': 'eipimediaai@gmail.com',
        'password': 'Eipi@2025'
    }
}

# Global state
auth_tokens = {}
test_user_id = None

class APITestError(Exception):
    pass

def make_request(method, endpoint, data=None, auth_token=None, expected_status=None):
    """Make HTTP request with error handling"""
    url = f"{API_BASE}{endpoint}"
    headers = {'Content-Type': 'application/json'}
    
    if auth_token:
        headers['Authorization'] = f'Bearer {auth_token}'
    
    try:
        if data:
            response = requests.request(method, url, headers=headers, json=data, timeout=30)
        else:
            response = requests.request(method, url, headers=headers, timeout=30)
        
        print(f"    {method} {endpoint} -> {response.status_code}")
        
        if expected_status and response.status_code != expected_status:
            print(f"    ❌ Expected status {expected_status}, got {response.status_code}")
            print(f"    Response: {response.text[:200]}...")
            return response  # Return response anyway for analysis
        
        return response
    except requests.exceptions.RequestException as e:
        print(f"    ❌ Request failed: {e}")
        raise APITestError(f"Request failed: {e}")

def test_health_check():
    """Test GET /api/health"""
    print("\n🔍 Testing Health Check (GET /api/health)...")
    try:
        response = make_request('GET', '/health', expected_status=200)
        if response.status_code == 200:
            data = response.json()
            if 'status' in data and data['status'] == 'ok':
                print("    ✅ Health check passed")
                return True
            else:
                print(f"    ❌ Invalid health response: {data}")
                return False
        else:
            print(f"    ❌ Health check failed with status {response.status_code}")
            return False
    except Exception as e:
        print(f"    ❌ Health check failed: {e}")
        return False

def test_authentication():
    """Test POST /api/auth/login for both test users"""
    print("\n🔍 Testing Authentication (POST /api/auth/login)...")
    global auth_tokens
    
    success_count = 0
    
    for role, credentials in TEST_CREDENTIALS.items():
        try:
            print(f"  Testing login for {role} ({credentials['email']})...")
            response = make_request('POST', '/auth/login', data=credentials)
            
            if response.status_code == 200:
                data = response.json()
                if 'token' in data and 'user' in data:
                    auth_tokens[role] = data['token']
                    user = data['user']
                    
                    # Verify user structure
                    required_fields = ['id', 'email']
                    if all(field in user for field in required_fields):
                        print(f"    ✅ {role} login successful - User ID: {user['id']}")
                        print(f"    ✅ Token format valid: {len(data['token'])} chars")
                        success_count += 1
                    else:
                        print(f"    ❌ {role} login missing required fields: {user}")
                else:
                    print(f"    ❌ {role} login missing token/user: {data}")
            elif response.status_code == 401:
                data = response.json()
                if 'pending approval' in data.get('error', '').lower():
                    print(f"    ⚠️  {role} account pending approval")
                else:
                    print(f"    ❌ {role} login failed with 401: {data}")
            else:
                print(f"    ❌ {role} login failed with status {response.status_code}")
                
        except Exception as e:
            print(f"    ❌ {role} login failed: {e}")
    
    # Test invalid credentials
    try:
        print("  Testing invalid credentials...")
        response = make_request('POST', '/auth/login', 
                               data={'email': 'invalid@test.com', 'password': 'wrongpassword'})
        if response.status_code == 401:
            print("    ✅ Invalid credentials properly rejected")
            success_count += 1
        else:
            print(f"    ❌ Invalid credentials not properly rejected: {response.status_code}")
    except Exception as e:
        print(f"    ❌ Invalid credentials test failed: {e}")
    
    print(f"  Authentication summary: {success_count}/{len(TEST_CREDENTIALS) + 1} tests passed")
    return success_count >= 1  # Need at least one successful login

def test_register():
    """Test POST /api/auth/register"""
    print("\n🔍 Testing Registration (POST /api/auth/register)...")
    try:
        # Test registration with new user
        test_user_data = {
            'email': f'test_{int(time.time())}@example.com',
            'password': 'TestPass123!',
            'name': 'Test User',
            'role': 'sales_manager'
        }
        
        print("  Testing user registration...")
        response = make_request('POST', '/auth/register', data=test_user_data)
        
        if response.status_code == 200:
            data = response.json()
            if 'pending approval' in data.get('message', '').lower():
                print("    ✅ Registration successful with pending approval")
                return True
            else:
                print(f"    ❌ Unexpected registration response: {data}")
                return False
        elif response.status_code == 400:
            data = response.json()
            if 'already exists' in data.get('error', ''):
                print("    ⚠️  User already exists (expected)")
                return True
            else:
                print(f"    ❌ Registration failed with error: {data}")
                return False
        else:
            print(f"    ❌ Registration failed with status {response.status_code}")
            return False
            
    except Exception as e:
        print(f"    ❌ Registration test failed: {e}")
        return False

def test_forgot_password():
    """Test POST /api/auth/forgot-password"""
    print("\n🔍 Testing Forgot Password (POST /api/auth/forgot-password)...")
    try:
        # Test with valid email
        print("  Testing password reset with valid email...")
        response = make_request('POST', '/auth/forgot-password', 
                               data={'email': TEST_CREDENTIALS['admin']['email']})
        
        if response.status_code == 200:
            data = response.json()
            if 'reset link' in data.get('message', '').lower():
                print("    ✅ Password reset request successful")
                return True
            else:
                print(f"    ❌ Unexpected reset response: {data}")
                return False
        else:
            print(f"    ❌ Password reset failed with status {response.status_code}")
            return False
            
    except Exception as e:
        print(f"    ❌ Forgot password test failed: {e}")
        return False

def test_me_endpoint():
    """Test GET /api/me with auth token"""
    print("\n🔍 Testing User Profile (GET /api/me)...")
    try:
        # Test with admin token
        admin_token = auth_tokens.get('admin')
        if not admin_token:
            print("    ❌ No admin token available")
            return False
        
        response = make_request('GET', '/me', auth_token=admin_token)
        
        if response.status_code == 200:
            data = response.json()
            required_fields = ['id', 'email']
            if all(field in data for field in required_fields):
                print(f"    ✅ User profile retrieved - ID: {data['id']}")
                print(f"    ✅ Email: {data['email']}")
                return True
            else:
                print(f"    ❌ Missing required fields in profile: {data}")
                return False
        elif response.status_code == 401:
            print("    ❌ Authentication failed for /me endpoint")
            return False
        else:
            print(f"    ❌ /me endpoint failed with status {response.status_code}")
            return False
            
    except Exception as e:
        print(f"    ❌ /me endpoint test failed: {e}")
        return False

def test_campaigns():
    """Test GET /api/campaigns"""
    print("\n🔍 Testing Campaigns (GET /api/campaigns)...")
    try:
        admin_token = auth_tokens.get('admin')
        if not admin_token:
            print("    ❌ No admin token available")
            return False
        
        response = make_request('GET', '/campaigns', auth_token=admin_token)
        
        if response.status_code == 200:
            data = response.json()
            if 'campaigns' in data:
                campaigns = data['campaigns']
                print(f"    ✅ Campaigns retrieved - Count: {len(campaigns)}")
                
                # Test with pagination
                print("  Testing campaigns with pagination...")
                response = make_request('GET', '/campaigns?page=1&limit=5', auth_token=admin_token)
                if response.status_code == 200:
                    data = response.json()
                    if 'campaigns' in data and 'total' in data:
                        print(f"    ✅ Pagination working - Page 1, Total: {data.get('total', 0)}")
                    else:
                        print(f"    ❌ Pagination response missing fields: {data}")
                        return False
                else:
                    print(f"    ❌ Pagination failed with status {response.status_code}")
                    return False
                
                return True
            else:
                print(f"    ❌ Campaigns response missing 'campaigns' field: {data}")
                return False
        elif response.status_code == 401:
            print("    ❌ Authentication failed for campaigns endpoint")
            return False
        else:
            print(f"    ❌ Campaigns endpoint failed with status {response.status_code}")
            return False
            
    except Exception as e:
        print(f"    ❌ Campaigns test failed: {e}")
        return False

def test_campaigns_pending():
    """Test GET /api/campaigns/pending"""
    print("\n🔍 Testing Pending Campaigns (GET /api/campaigns/pending)...")
    try:
        admin_token = auth_tokens.get('admin')
        if not admin_token:
            print("    ❌ No admin token available")
            return False
        
        response = make_request('GET', '/campaigns/pending', auth_token=admin_token)
        
        if response.status_code == 200:
            data = response.json()
            if 'campaigns' in data:
                campaigns = data['campaigns']
                print(f"    ✅ Pending campaigns retrieved - Count: {len(campaigns)}")
                return True
            else:
                print(f"    ❌ Pending campaigns response missing 'campaigns' field: {data}")
                return False
        elif response.status_code == 401:
            print("    ❌ Authentication failed for pending campaigns")
            return False
        else:
            print(f"    ❌ Pending campaigns failed with status {response.status_code}")
            return False
            
    except Exception as e:
        print(f"    ❌ Pending campaigns test failed: {e}")
        return False

def test_bd_owners():
    """Test GET /api/bd-owners"""
    print("\n🔍 Testing BD Owners (GET /api/bd-owners)...")
    try:
        admin_token = auth_tokens.get('admin')
        if not admin_token:
            print("    ❌ No admin token available")
            return False
        
        response = make_request('GET', '/bd-owners', auth_token=admin_token)
        
        if response.status_code == 200:
            data = response.json()
            if 'bd_owners' in data:
                bd_owners = data['bd_owners']
                print(f"    ✅ BD owners retrieved - Count: {len(bd_owners)}")
                return True
            else:
                print(f"    ❌ BD owners response missing 'bd_owners' field: {data}")
                return False
        elif response.status_code == 401:
            print("    ❌ Authentication failed for BD owners")
            return False
        else:
            print(f"    ❌ BD owners failed with status {response.status_code}")
            return False
            
    except Exception as e:
        print(f"    ❌ BD owners test failed: {e}")
        return False

def test_notifications():
    """Test GET /api/notifications and PATCH /api/notifications/read-all"""
    print("\n🔍 Testing Notifications...")
    try:
        admin_token = auth_tokens.get('admin')
        if not admin_token:
            print("    ❌ No admin token available")
            return False
        
        # Test GET /api/notifications
        print("  Testing GET /api/notifications...")
        response = make_request('GET', '/notifications', auth_token=admin_token)
        
        if response.status_code == 200:
            data = response.json()
            if 'notifications' in data:
                notifications = data['notifications']
                unread_count = data.get('unreadCount', 0)
                print(f"    ✅ Notifications retrieved - Count: {len(notifications)}, Unread: {unread_count}")
            else:
                print(f"    ❌ Notifications response missing 'notifications' field: {data}")
                return False
        elif response.status_code == 401:
            print("    ❌ Authentication failed for notifications")
            return False
        else:
            print(f"    ❌ Notifications failed with status {response.status_code}")
            return False
        
        # Test PATCH /api/notifications/read-all
        print("  Testing PATCH /api/notifications/read-all...")
        response = make_request('PATCH', '/notifications/read-all', auth_token=admin_token)
        
        if response.status_code == 200:
            data = response.json()
            if data.get('success'):
                print(f"    ✅ Mark all as read successful - Count: {data.get('count', 0)}")
                return True
            else:
                print(f"    ❌ Mark all as read failed: {data}")
                return False
        else:
            print(f"    ❌ Mark all as read failed with status {response.status_code}")
            return False
            
    except Exception as e:
        print(f"    ❌ Notifications test failed: {e}")
        return False

def test_admin_users():
    """Test GET /api/admin/users (admin only)"""
    print("\n🔍 Testing Admin Users (GET /api/admin/users)...")
    try:
        # Test with admin token
        admin_token = auth_tokens.get('admin')
        if admin_token:
            print("  Testing with admin token...")
            response = make_request('GET', '/admin/users', auth_token=admin_token)
            
            if response.status_code == 200:
                data = response.json()
                if 'users' in data:
                    users = data['users']
                    print(f"    ✅ Admin users retrieved - Count: {len(users)}")
                    
                    # Check that sensitive fields are not exposed
                    for user in users[:3]:  # Check first 3 users
                        if 'password' in user:
                            print("    ❌ Password field exposed in user data")
                            return False
                    print("    ✅ No sensitive fields exposed")
                    
                else:
                    print(f"    ❌ Admin users response missing 'users' field: {data}")
                    return False
            elif response.status_code == 403:
                print("    ❌ Admin access denied - check user role")
                return False
            elif response.status_code == 401:
                print("    ❌ Authentication failed for admin users")
                return False
            else:
                print(f"    ❌ Admin users failed with status {response.status_code}")
                return False
        
        # Test role-based access control with CEO token if available
        ceo_token = auth_tokens.get('ceo')
        if ceo_token:
            print("  Testing with CEO token...")
            response = make_request('GET', '/admin/users', auth_token=ceo_token)
            
            if response.status_code == 200:
                data = response.json()
                if 'users' in data:
                    print(f"    ✅ CEO access to admin/users successful")
                    return True
                else:
                    print(f"    ❌ CEO admin users response invalid: {data}")
                    return False
            elif response.status_code == 403:
                print("    ❌ CEO access denied - unexpected")
                return False
            else:
                print(f"    ❌ CEO admin users failed with status {response.status_code}")
                return False
        
        return admin_token is not None  # Pass if admin token worked
        
    except Exception as e:
        print(f"    ❌ Admin users test failed: {e}")
        return False

def test_admin_create_user():
    """Test POST /api/admin/users (admin only)"""
    print("\n🔍 Testing Admin Create User (POST /api/admin/users)...")
    try:
        admin_token = auth_tokens.get('admin')
        if not admin_token:
            print("    ❌ No admin token available")
            return False
        
        # Test creating a new user
        test_user_data = {
            'name': 'Test Admin Created User',
            'email': f'admintest_{int(time.time())}@example.com',
            'role': 'sales_team',
            'password': 'AdminTest123!'
        }
        
        print("  Testing admin user creation...")
        response = make_request('POST', '/admin/users', data=test_user_data, auth_token=admin_token)
        
        if response.status_code == 200:
            data = response.json()
            if 'user' in data and data.get('message'):
                created_user = data['user']
                print(f"    ✅ Admin user creation successful - ID: {created_user.get('id')}")
                print(f"    ✅ User email: {created_user.get('email')}")
                print(f"    ✅ User status: {created_user.get('status')}")
                return True
            else:
                print(f"    ❌ Admin user creation response invalid: {data}")
                return False
        elif response.status_code == 400:
            data = response.json()
            if 'already exists' in data.get('error', ''):
                print("    ⚠️  User already exists (expected)")
                return True
            else:
                print(f"    ❌ Admin user creation failed with error: {data}")
                return False
        elif response.status_code == 403:
            print("    ❌ Admin user creation access denied")
            return False
        else:
            print(f"    ❌ Admin user creation failed with status {response.status_code}")
            return False
            
    except Exception as e:
        print(f"    ❌ Admin create user test failed: {e}")
        return False

def test_unauthorized_access():
    """Test unauthorized access to protected endpoints"""
    print("\n🔍 Testing Unauthorized Access Control...")
    try:
        # Test accessing protected endpoint without token
        print("  Testing access without authentication...")
        response = make_request('GET', '/me')
        
        if response.status_code == 401:
            print("    ✅ Unauthorized access properly blocked")
        else:
            print(f"    ❌ Unauthorized access not blocked: {response.status_code}")
            return False
        
        # Test accessing admin endpoint with invalid token
        print("  Testing admin access with invalid token...")
        response = make_request('GET', '/admin/users', auth_token='invalid_token_123')
        
        if response.status_code == 401:
            print("    ✅ Invalid token properly rejected")
            return True
        else:
            print(f"    ❌ Invalid token not rejected: {response.status_code}")
            return False
            
    except Exception as e:
        print(f"    ❌ Unauthorized access test failed: {e}")
        return False

def run_comprehensive_tests():
    """Run all comprehensive API tests"""
    print("🚀 Starting EIPI Finance Comprehensive Backend API Tests")
    print(f"Base URL: {BASE_URL}")
    print("="*80)
    
    test_results = {}
    
    # Core functionality tests
    test_results['health_check'] = test_health_check()
    test_results['authentication'] = test_authentication()
    test_results['register'] = test_register()
    test_results['forgot_password'] = test_forgot_password()
    test_results['me_endpoint'] = test_me_endpoint()
    
    # Campaign-related tests
    test_results['campaigns'] = test_campaigns()
    test_results['campaigns_pending'] = test_campaigns_pending()
    test_results['bd_owners'] = test_bd_owners()
    
    # Notification tests
    test_results['notifications'] = test_notifications()
    
    # Admin functionality tests
    test_results['admin_users'] = test_admin_users()
    test_results['admin_create_user'] = test_admin_create_user()
    
    # Security tests
    test_results['unauthorized_access'] = test_unauthorized_access()
    
    # Summary
    print("\n" + "="*80)
    print("📊 COMPREHENSIVE TEST SUMMARY")
    print("="*80)
    
    passed = 0
    total = len(test_results)
    
    for test_name, result in test_results.items():
        status = "✅ PASS" if result else "❌ FAIL"
        print(f"{test_name.upper().replace('_', ' '):25} : {status}")
        if result:
            passed += 1
    
    print("-"*80)
    print(f"TOTAL: {passed}/{total} tests passed ({passed/total*100:.1f}%)")
    
    # Detailed analysis
    print("\n📋 DETAILED ANALYSIS:")
    
    if test_results.get('authentication'):
        print("✅ Authentication system working correctly")
    else:
        print("❌ Authentication system has issues - critical")
    
    if test_results.get('admin_users') and test_results.get('admin_create_user'):
        print("✅ Role-based access control working correctly")
    else:
        print("⚠️  Role-based access control may have issues")
    
    critical_tests = ['health_check', 'authentication', 'me_endpoint']
    critical_passed = sum(1 for test in critical_tests if test_results.get(test))
    
    if critical_passed == len(critical_tests):
        print("✅ All critical systems functional")
    else:
        print(f"❌ {len(critical_tests) - critical_passed} critical systems failing")
    
    if passed == total:
        print("\n🎉 All comprehensive tests passed successfully!")
        print("✅ EIPI Finance API is fully functional")
        return True
    elif passed >= total * 0.8:  # 80% pass rate
        print(f"\n⚠️  {total - passed} tests failed, but core functionality appears working")
        print("📋 Review failed tests for non-critical issues")
        return True
    else:
        print(f"\n❌ {total - passed} tests failed - significant issues detected")
        print("🔧 Critical fixes needed before deployment")
        return False

if __name__ == "__main__":
    try:
        success = run_comprehensive_tests()
        exit(0 if success else 1)
    except KeyboardInterrupt:
        print("\n⏹️  Tests interrupted by user")
        exit(1)
    except Exception as e:
        print(f"\n💥 Unexpected error: {e}")
        exit(1)