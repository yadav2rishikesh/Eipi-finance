'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Bell, Upload, LayoutDashboard, FileText, LogOut, ChevronDown, Check, X, Copy, AlertCircle, FileSpreadsheet, Clock, User, Building2, IndianRupee, Loader2, CheckCircle2, XCircle, AlertTriangle, Users, Eye, EyeOff, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { toast } from 'sonner';

// API helper
const api = async (url, options = {}) => {
  const token = localStorage.getItem('token');
  const headers = {
    ...options.headers,
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (options.body && !(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(options.body);
  }
  
  const response = await fetch(`/api/${url}`, { ...options, headers });
  const data = await response.json();
  
  if (response.status === 401) {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = '/?page=login&reason=session_expired';
    throw new Error('Session expired');
  }
  
  if (!response.ok) {
    throw new Error(data.error || 'Request failed');
  }
  
  return data;
};

// Format Indian Rupee
const formatINR = (amount) => {
  if (amount === null || amount === undefined) return '₹0';
  return '₹' + Number(amount).toLocaleString('en-IN', {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0
  });
};

// Format time ago
const formatTimeAgo = (date) => {
  if (!date) return '';
  const now = new Date();
  const diff = now - new Date(date);
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  
  if (days > 0) return `${days}d ago`;
  if (hours > 0) return `${hours}h ago`;
  if (minutes > 0) return `${minutes}m ago`;
  return 'Just now';
};

// Format date
const formatDate = (date) => {
  if (!date) return '-';
  return new Date(date).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
};

// Status Badge Component
const StatusBadge = ({ status }) => {
  const config = {
    pending_approval: { label: 'Pending', className: 'badge-pending' },
    approved: { label: 'Approved', className: 'badge-approved' },
    rejected: { label: 'Rejected', className: 'badge-rejected' }
  };
  const { label, className } = config[status] || config.pending_approval;
  return <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${className}`}>{label}</span>;
};

// Role Badge Component
const RoleBadge = ({ role }) => {
  const config = {
    ceo: { label: 'CEO', color: 'bg-indigo-500/20 text-indigo-400' },
    admin: { label: 'Admin', color: 'bg-purple-500/20 text-purple-400' },
    sales_manager: { label: 'Sales Manager', color: 'bg-blue-500/20 text-blue-400' },
    sales_team: { label: 'Sales', color: 'bg-cyan-500/20 text-cyan-400' },
    bd_team: { label: 'BD', color: 'bg-green-500/20 text-green-400' },
    finance: { label: 'Finance', color: 'bg-yellow-500/20 text-yellow-400' }
  };
  const { label, color } = config[role] || { label: role, color: 'bg-gray-500/20 text-gray-400' };
  return <span className={`px-2 py-0.5 rounded text-xs font-medium ${color}`}>{label}</span>;
};

// User Role Badge for table (larger, pill style)
const UserRoleBadge = ({ role }) => {
  const config = {
    ceo: { label: 'CEO', color: 'bg-indigo-500/20 text-indigo-400 border-indigo-500/30' },
    admin: { label: 'Admin', color: 'bg-purple-500/20 text-purple-400 border-purple-500/30' },
    sales_manager: { label: 'Sales Manager', color: 'bg-blue-500/20 text-blue-400 border-blue-500/30' },
    sales_team: { label: 'Sales', color: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30' },
    bd_team: { label: 'BD', color: 'bg-green-500/20 text-green-400 border-green-500/30' },
    finance: { label: 'Finance', color: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30' }
  };
  const { label, color } = config[role] || { label: role, color: 'bg-gray-500/20 text-gray-400 border-gray-500/30' };
  return <span className={`px-3 py-1 rounded-full text-xs font-medium border ${color}`}>{label}</span>;
};

// Login Page Component
const LoginPage = ({ onLogin, sessionExpired, onShowRegister, onShowForgotPassword }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    
    try {
      const data = await api('auth/login', {
        method: 'POST',
        body: { email, password }
      });
      
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      onLogin(data.user);
    } catch (err) {
      setError(err.message === 'Invalid email or password' ? err.message : 'Invalid email or password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-md bg-[#12121a] border-[rgba(255,255,255,0.06)]">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <div className="w-12 h-12 bg-[#6366f1] rounded-xl flex items-center justify-center">
              <Building2 className="w-6 h-6 text-white" />
            </div>
          </div>
          <CardTitle className="text-2xl">EIPI Finance</CardTitle>
          <CardDescription>Sign in to your account</CardDescription>
        </CardHeader>
        <CardContent>
          {sessionExpired && (
            <Alert className="mb-4 bg-yellow-500/10 border-yellow-500/30">
              <AlertTriangle className="h-4 w-4 text-yellow-500" />
              <AlertDescription className="text-yellow-500">
                Your session expired. Please log in again.
              </AlertDescription>
            </Alert>
          )}
          
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="bg-[#1a1a24] border-[rgba(255,255,255,0.06)]"
                required
                data-testid="login-email-input"
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                <button 
                  type="button"
                  onClick={onShowForgotPassword}
                  className="text-xs text-[#6366f1] hover:underline"
                  data-testid="forgot-password-link"
                >
                  Forgot Password?
                </button>
              </div>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="bg-[#1a1a24] border-[rgba(255,255,255,0.06)]"
                required
                data-testid="login-password-input"
              />
            </div>
            
            {error && (
              <Alert className="bg-red-500/10 border-red-500/30">
                <AlertCircle className="h-4 w-4 text-red-500" />
                <AlertDescription className="text-red-500">{error}</AlertDescription>
              </Alert>
            )}
            
            <Button type="submit" className="w-full bg-[#6366f1] hover:bg-[#5558e3]" disabled={loading} data-testid="login-submit-btn">
              {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Sign In
            </Button>
          </form>
          
          <div className="mt-6 text-center">
            <p className="text-sm text-muted-foreground">
              Don't have an account?{' '}
              <button 
                onClick={onShowRegister}
                className="text-[#6366f1] hover:underline font-medium"
                data-testid="register-link"
              >
                Register here
              </button>
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

// Forgot Password Page Component
const ForgotPasswordPage = ({ onShowLogin }) => {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    if (!email.trim()) {
      setError('Email is required');
      return;
    }
    
    setLoading(true);
    
    try {
      const response = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() })
      });
      
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Failed to send reset email');
      }
      
      setSuccess(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="w-full max-w-md bg-[#12121a] border-[rgba(255,255,255,0.06)]">
          <CardContent className="py-12 text-center">
            <CheckCircle2 className="w-16 h-16 mx-auto mb-4 text-green-500" />
            <h2 className="text-xl font-semibold mb-2">Check Your Email</h2>
            <p className="text-muted-foreground mb-6">
              We've sent a password reset link to <strong>{email}</strong>. Please check your inbox and click the link to reset your password.
            </p>
            <Button onClick={onShowLogin} className="bg-[#6366f1] hover:bg-[#5558e3]" data-testid="back-to-login-btn">
              Back to Login
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-md bg-[#12121a] border-[rgba(255,255,255,0.06)]">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <div className="w-12 h-12 bg-[#6366f1] rounded-xl flex items-center justify-center">
              <Building2 className="w-6 h-6 text-white" />
            </div>
          </div>
          <CardTitle className="text-2xl">Forgot Password</CardTitle>
          <CardDescription>Enter your email to receive a reset link</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="forgot-email">Email</Label>
              <Input
                id="forgot-email"
                type="email"
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="bg-[#1a1a24] border-[rgba(255,255,255,0.06)]"
                data-testid="forgot-email-input"
              />
            </div>
            
            {error && (
              <Alert className="bg-red-500/10 border-red-500/30">
                <AlertCircle className="h-4 w-4 text-red-500" />
                <AlertDescription className="text-red-500">{error}</AlertDescription>
              </Alert>
            )}
            
            <Button type="submit" className="w-full bg-[#6366f1] hover:bg-[#5558e3]" disabled={loading} data-testid="send-reset-btn">
              {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Send Reset Link
            </Button>
          </form>
          
          <div className="mt-6 text-center">
            <button 
              onClick={onShowLogin}
              className="text-sm text-[#6366f1] hover:underline font-medium"
              data-testid="back-to-login-link"
            >
              Back to Login
            </button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

// Reset Password Page Component (for when user clicks reset link in email)
const ResetPasswordPage = ({ onShowLogin, accessToken }) => {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    if (password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }
    
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    
    setLoading(true);
    
    try {
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ access_token: accessToken, password })
      });
      
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Failed to reset password');
      }
      
      setSuccess(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="w-full max-w-md bg-[#12121a] border-[rgba(255,255,255,0.06)]">
          <CardContent className="py-12 text-center">
            <CheckCircle2 className="w-16 h-16 mx-auto mb-4 text-green-500" />
            <h2 className="text-xl font-semibold mb-2">Password Reset Successful</h2>
            <p className="text-muted-foreground mb-6">
              Your password has been updated. You can now log in with your new password.
            </p>
            <Button onClick={onShowLogin} className="bg-[#6366f1] hover:bg-[#5558e3]" data-testid="login-after-reset-btn">
              Go to Login
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-md bg-[#12121a] border-[rgba(255,255,255,0.06)]">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <div className="w-12 h-12 bg-[#6366f1] rounded-xl flex items-center justify-center">
              <Building2 className="w-6 h-6 text-white" />
            </div>
          </div>
          <CardTitle className="text-2xl">Reset Password</CardTitle>
          <CardDescription>Enter your new password</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-password">New Password</Label>
              <div className="relative">
                <Input
                  id="new-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Minimum 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="bg-[#1a1a24] border-[rgba(255,255,255,0.06)] pr-10"
                  data-testid="new-password-input"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="confirm-new-password">Confirm Password</Label>
              <Input
                id="confirm-new-password"
                type="password"
                placeholder="Re-enter password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="bg-[#1a1a24] border-[rgba(255,255,255,0.06)]"
                data-testid="confirm-new-password-input"
              />
            </div>
            
            {error && (
              <Alert className="bg-red-500/10 border-red-500/30">
                <AlertCircle className="h-4 w-4 text-red-500" />
                <AlertDescription className="text-red-500">{error}</AlertDescription>
              </Alert>
            )}
            
            <Button type="submit" className="w-full bg-[#6366f1] hover:bg-[#5558e3]" disabled={loading} data-testid="reset-password-btn">
              {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Reset Password
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

// Registration Page Component
const RegisterPage = ({ onShowLogin }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const roleOptions = [
    { value: 'sales_manager', label: 'Sales Manager' },
    { value: 'finance', label: 'Finance' },
    { value: 'bd_team', label: 'BD Team' },
    { value: 'sales_team', label: 'Sales Team' }
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    // Validation
    if (!name.trim()) {
      setError('Full name is required');
      return;
    }
    
    if (!email.trim()) {
      setError('Email is required');
      return;
    }
    
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setError('Invalid email format');
      return;
    }
    
    if (!role) {
      setError('Please select a role');
      return;
    }
    
    if (password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }
    
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    
    setLoading(true);
    
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), password, role })
      });
      
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Registration failed');
      }
      
      setSuccess(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="w-full max-w-md bg-[#12121a] border-[rgba(255,255,255,0.06)]">
          <CardContent className="py-12 text-center">
            <CheckCircle2 className="w-16 h-16 mx-auto mb-4 text-green-500" />
            <h2 className="text-xl font-semibold mb-2">Registration Successful!</h2>
            <p className="text-muted-foreground mb-6">
              Your account is pending approval. You will be notified once an administrator approves your registration.
            </p>
            <Button onClick={onShowLogin} className="bg-[#6366f1] hover:bg-[#5558e3]">
              Back to Login
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-md bg-[#12121a] border-[rgba(255,255,255,0.06)]">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <div className="w-12 h-12 bg-[#6366f1] rounded-xl flex items-center justify-center">
              <Building2 className="w-6 h-6 text-white" />
            </div>
          </div>
          <CardTitle className="text-2xl">Create Account</CardTitle>
          <CardDescription>Register for EIPI Finance</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="reg-name">Full Name</Label>
              <Input
                id="reg-name"
                type="text"
                placeholder="John Doe"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="bg-[#1a1a24] border-[rgba(255,255,255,0.06)]"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="reg-email">Email</Label>
              <Input
                id="reg-email"
                type="email"
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="bg-[#1a1a24] border-[rgba(255,255,255,0.06)]"
              />
            </div>
            
            <div className="space-y-2">
              <Label>Role</Label>
              <Select value={role} onValueChange={setRole}>
                <SelectTrigger className="bg-[#1a1a24] border-[rgba(255,255,255,0.06)]">
                  <SelectValue placeholder="Select your role" />
                </SelectTrigger>
                <SelectContent className="bg-[#12121a] border-[rgba(255,255,255,0.06)]">
                  {roleOptions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="reg-password">Password</Label>
              <div className="relative">
                <Input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Minimum 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="bg-[#1a1a24] border-[rgba(255,255,255,0.06)] pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="reg-confirm">Confirm Password</Label>
              <Input
                id="reg-confirm"
                type="password"
                placeholder="Re-enter password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="bg-[#1a1a24] border-[rgba(255,255,255,0.06)]"
              />
            </div>
            
            {error && (
              <Alert className="bg-red-500/10 border-red-500/30">
                <AlertCircle className="h-4 w-4 text-red-500" />
                <AlertDescription className="text-red-500">{error}</AlertDescription>
              </Alert>
            )}
            
            <Button type="submit" className="w-full bg-[#6366f1] hover:bg-[#5558e3]" disabled={loading}>
              {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Register
            </Button>
          </form>
          
          <div className="mt-6 text-center">
            <p className="text-sm text-muted-foreground">
              Already have an account?{' '}
              <button 
                onClick={onShowLogin}
                className="text-[#6366f1] hover:underline font-medium"
              >
                Sign in
              </button>
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

// =============================================
// NOTIFICATION SOUND SYSTEM using Web Audio API
// =============================================

// Sound 1: New Registration - two short beeps (CEO/admin only)
const playRegistrationSound = () => {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    
    // First beep
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.frequency.value = 800;
    osc1.type = 'sine';
    gain1.gain.setValueAtTime(0.4, ctx.currentTime);
    gain1.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
    osc1.start(ctx.currentTime);
    osc1.stop(ctx.currentTime + 0.1);
    
    // Second beep
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.frequency.value = 800;
    osc2.type = 'sine';
    gain2.gain.setValueAtTime(0.4, ctx.currentTime + 0.15);
    gain2.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.25);
    osc2.start(ctx.currentTime + 0.15);
    osc2.stop(ctx.currentTime + 0.25);
    
    setTimeout(() => ctx.close(), 500);
  } catch (err) {
    console.error('Sound error:', err);
  }
};

// Sound 2: New Upload - three ascending beeps (CEO/admin only)
const playUploadSound = () => {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const notes = [523.25, 659.25, 783.99]; // C5, E5, G5
    
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = freq;
      osc.type = 'sine';
      const startTime = ctx.currentTime + i * 0.12;
      gain.gain.setValueAtTime(0.35, startTime);
      gain.gain.exponentialRampToValueAtTime(0.01, startTime + 0.1);
      osc.start(startTime);
      osc.stop(startTime + 0.1);
    });
    
    setTimeout(() => ctx.close(), 600);
  } catch (err) {
    console.error('Sound error:', err);
  }
};

// Sound 3: Campaign Approved - pleasant two tone ding (BD team/sales manager)
const playApprovedSound = () => {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    
    // First ding (higher)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.frequency.value = 880; // A5
    osc1.type = 'sine';
    gain1.gain.setValueAtTime(0.4, ctx.currentTime);
    gain1.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
    osc1.start(ctx.currentTime);
    osc1.stop(ctx.currentTime + 0.3);
    
    // Second ding (even higher, harmonious)
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.frequency.value = 1318.51; // E6
    osc2.type = 'sine';
    gain2.gain.setValueAtTime(0.3, ctx.currentTime + 0.1);
    gain2.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
    osc2.start(ctx.currentTime + 0.1);
    osc2.stop(ctx.currentTime + 0.5);
    
    setTimeout(() => ctx.close(), 700);
  } catch (err) {
    console.error('Sound error:', err);
  }
};

// Sound 4: Campaign Rejected - low single tone (uploader only)
const playRejectedSound = () => {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 220; // A3 (low tone)
    osc.type = 'sine';
    gain.gain.setValueAtTime(0.4, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.5);
    
    setTimeout(() => ctx.close(), 600);
  } catch (err) {
    console.error('Sound error:', err);
  }
};

// Sound 5: Campaign Code Generated - celebratory three tone (sales manager/sales team)
const playCampaignCodeSound = () => {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const notes = [523.25, 659.25, 1046.50]; // C5, E5, C6 (major chord arpeggio)
    
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = freq;
      osc.type = 'sine';
      const startTime = ctx.currentTime + i * 0.15;
      gain.gain.setValueAtTime(0.35, startTime);
      gain.gain.exponentialRampToValueAtTime(0.01, startTime + 0.25);
      osc.start(startTime);
      osc.stop(startTime + 0.25);
    });
    
    setTimeout(() => ctx.close(), 800);
  } catch (err) {
    console.error('Sound error:', err);
  }
};

// Default notification sound (fallback)
const playDefaultSound = () => {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 587.33; // D5
    osc.type = 'sine';
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.2);
    
    setTimeout(() => ctx.close(), 300);
  } catch (err) {
    console.error('Sound error:', err);
  }
};

// Play appropriate sound based on notification type and user role
const playNotificationSoundByType = (notificationType, userRole) => {
  switch (notificationType) {
    case 'user_registration':
      // Only CEO and Admin hear registration sounds
      if (['ceo', 'admin'].includes(userRole)) {
        playRegistrationSound();
      }
      break;
    case 'campaign_pending_approval':
      // Only CEO and Admin hear upload sounds
      if (['ceo', 'admin'].includes(userRole)) {
        playUploadSound();
      }
      break;
    case 'campaign_approved':
      // BD team and sales manager hear approved sounds
      if (['bd_team', 'sales_team', 'sales_manager', 'finance'].includes(userRole)) {
        playApprovedSound();
      } else if (['ceo', 'admin'].includes(userRole)) {
        playCampaignCodeSound(); // CEO/Admin hear campaign code sound
      }
      break;
    case 'campaign_rejected':
      // Everyone can hear rejected sound (but it's usually sent to uploader only)
      playRejectedSound();
      break;
    case 'registration_approved':
    case 'registration_rejected':
      // User approval notifications
      playDefaultSound();
      break;
    default:
      playDefaultSound();
      break;
  }
};

// Notification Bell Component with Supabase Realtime
const NotificationBell = ({ user }) => {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [isShaking, setIsShaking] = useState(false);
  const isInitialLoadRef = useRef(true);
  const processedIdsRef = useRef(new Set());
  const supabaseRef = useRef(null);

  // Initialize Supabase client for realtime
  useEffect(() => {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    
    if (supabaseUrl && supabaseAnonKey && typeof window !== 'undefined') {
      import('@supabase/supabase-js').then(({ createClient }) => {
        supabaseRef.current = createClient(supabaseUrl, supabaseAnonKey);
      });
    }
  }, []);

  // Fetch initial notifications
  const fetchNotifications = useCallback(async () => {
    try {
      const data = await api('notifications');
      const newNotifications = data.notifications || [];
      const newUnreadCount = data.unreadCount || 0;
      
      // On initial load, track all existing notification IDs
      if (isInitialLoadRef.current) {
        newNotifications.forEach(n => processedIdsRef.current.add(n.id));
        isInitialLoadRef.current = false;
      }
      
      setNotifications(newNotifications);
      setUnreadCount(newUnreadCount);
    } catch (err) {
      console.error('Failed to fetch notifications:', err);
    }
  }, []);

  // Handle new realtime notification
  const handleNewNotification = useCallback((payload) => {
    const newNotification = payload.new;
    
    // Only process if this notification is for current user and not already processed
    if (newNotification.user_id !== user.id) return;
    if (processedIdsRef.current.has(newNotification.id)) return;
    
    // Mark as processed
    processedIdsRef.current.add(newNotification.id);
    
    // Play sound based on notification type
    playNotificationSoundByType(newNotification.type, user.role);
    
    // Trigger bell animation
    setIsShaking(true);
    setTimeout(() => setIsShaking(false), 2000);
    
    // Show toast notification (stays for 5 seconds)
    toast(newNotification.title, {
      description: newNotification.message,
      duration: 5000,
      position: 'bottom-right',
    });
    
    // Update notifications list
    setNotifications(prev => [newNotification, ...prev.slice(0, 19)]);
    setUnreadCount(prev => prev + 1);
  }, [user.id, user.role]);

  // Subscribe to realtime notifications
  useEffect(() => {
    fetchNotifications();
    
    // Set up realtime subscription
    let channel = null;
    
    const setupRealtime = async () => {
      if (!supabaseRef.current) {
        // Fallback to polling if Supabase client not ready
        const interval = setInterval(fetchNotifications, 5000);
        return () => clearInterval(interval);
      }
      
      channel = supabaseRef.current
        .channel('notifications-channel')
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'notifications',
            filter: `user_id=eq.${user.id}`
          },
          handleNewNotification
        )
        .subscribe();
    };
    
    // Small delay to ensure supabase client is initialized
    const timeout = setTimeout(setupRealtime, 500);
    
    // Also poll as backup (every 10 seconds)
    const pollInterval = setInterval(fetchNotifications, 10000);
    
    return () => {
      clearTimeout(timeout);
      clearInterval(pollInterval);
      if (channel) {
        supabaseRef.current?.removeChannel(channel);
      }
    };
  }, [fetchNotifications, handleNewNotification, user.id]);

  const markAllRead = async () => {
    try {
      await api('notifications/read-all', { method: 'PATCH' });
      setUnreadCount(0);
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    } catch (err) {
      console.error('Failed to mark all as read:', err);
    }
  };

  const getNotificationIcon = (type) => {
    switch (type) {
      case 'campaign_approved': return <CheckCircle2 className="w-4 h-4 text-green-500" />;
      case 'campaign_rejected': return <XCircle className="w-4 h-4 text-red-500" />;
      case 'user_registration': return <User className="w-4 h-4 text-blue-500" />;
      case 'campaign_pending_approval': return <Clock className="w-4 h-4 text-yellow-500" />;
      case 'registration_approved': return <CheckCircle2 className="w-4 h-4 text-green-500" />;
      case 'registration_rejected': return <XCircle className="w-4 h-4 text-red-500" />;
      default: return <Bell className="w-4 h-4 text-yellow-500" />;
    }
  };

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button 
          variant="ghost" 
          size="icon" 
          className={`relative ${isShaking ? 'animate-bell-shake' : ''}`}
          data-testid="notification-bell"
        >
          <Bell className="w-5 h-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full text-[10px] font-bold flex items-center justify-center text-white notification-badge-pulse">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 bg-[#12121a] border-[rgba(255,255,255,0.06)]">
        <div className="p-3 border-b border-[rgba(255,255,255,0.06)] flex justify-between items-center">
          <h3 className="font-semibold">Notifications</h3>
          {unreadCount > 0 && (
            <span className="text-xs bg-red-500 text-white px-2 py-0.5 rounded-full">
              {unreadCount} new
            </span>
          )}
        </div>
        <div className="max-h-[300px] overflow-y-auto">
          {notifications.length === 0 ? (
            <div className="p-4 text-center text-muted-foreground">
              <Bell className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No notifications yet</p>
            </div>
          ) : (
            notifications.slice(0, 10).map((notification) => (
              <div
                key={notification.id}
                className={`p-3 border-b border-[rgba(255,255,255,0.06)] cursor-pointer hover:bg-[#1a1a24] transition-colors ${!notification.is_read ? 'bg-[#1a1a24] border-l-2 border-l-[#6366f1]' : ''}`}
              >
                <div className="flex gap-3">
                  {getNotificationIcon(notification.type)}
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm truncate ${!notification.is_read ? 'font-semibold' : 'font-medium'}`}>
                      {notification.title}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">{notification.message}</p>
                    <p className="text-xs text-muted-foreground mt-1">{formatTimeAgo(notification.created_at)}</p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
        {notifications.length > 0 && unreadCount > 0 && (
          <>
            <DropdownMenuSeparator />
            <div className="p-2">
              <Button variant="ghost" size="sm" className="w-full" onClick={markAllRead}>
                Mark all as read
              </Button>
            </div>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

// Sidebar Layout Component
const AppLayout = ({ user, currentPage, setCurrentPage, onLogout, children }) => {
  const canManageUsers = ['ceo', 'admin'].includes(user.role);
  
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'upload', label: 'Upload', icon: Upload },
    { id: 'campaigns', label: 'Campaigns', icon: FileText },
  ];
  
  // Add Users link for admin/ceo only
  if (canManageUsers) {
    navItems.push({ id: 'users', label: 'Users', icon: Users });
  }

  return (
    <div className="min-h-screen flex">
      {/* Sidebar */}
      <aside className="w-64 bg-[#12121a] border-r border-[rgba(255,255,255,0.06)] flex flex-col">
        <div className="p-4 border-b border-[rgba(255,255,255,0.06)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#6366f1] rounded-xl flex items-center justify-center">
              <Building2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-lg">EIPI Finance</h1>
              <p className="text-xs text-muted-foreground">Agency Portal</p>
            </div>
          </div>
        </div>
        
        <nav className="flex-1 p-4">
          <ul className="space-y-2">
            {navItems.map((item) => (
              <li key={item.id}>
                <button
                  onClick={() => setCurrentPage(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors ${
                    currentPage === item.id || currentPage.startsWith(item.id)
                      ? 'bg-[#6366f1] text-white'
                      : 'text-muted-foreground hover:bg-[#1a1a24] hover:text-white'
                  }`}
                >
                  <item.icon className="w-5 h-5" />
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        
        <div className="p-4 border-t border-[rgba(255,255,255,0.06)]">
          <div className="text-xs text-muted-foreground mb-2">Finance & Expenses</div>
          <div className="p-3 rounded-lg bg-[#1a1a24] text-center">
            <p className="text-xs text-muted-foreground">Coming in next step</p>
          </div>
        </div>
      </aside>
      
      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <header className="h-16 bg-[#12121a] border-b border-[rgba(255,255,255,0.06)] flex items-center justify-between px-6">
          <div></div>
          <div className="flex items-center gap-4">
            <NotificationBell user={user} />
            
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-3 hover:opacity-80">
                  <Avatar className="w-8 h-8 bg-[#6366f1]">
                    <AvatarFallback className="bg-[#6366f1] text-white text-sm">
                      {user.name?.charAt(0)?.toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="text-left">
                    <p className="text-sm font-medium">{user.name}</p>
                    <RoleBadge role={user.role} />
                  </div>
                  <ChevronDown className="w-4 h-4 text-muted-foreground" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="bg-[#12121a] border-[rgba(255,255,255,0.06)]">
                <DropdownMenuItem onClick={onLogout} className="text-red-400 focus:text-red-400">
                  <LogOut className="w-4 h-4 mr-2" />
                  Sign Out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        
        {/* Page Content */}
        <main className="flex-1 p-6 overflow-auto">
          {children}
        </main>
      </div>
    </div>
  );
};

// Dashboard Page Component
const DashboardPage = ({ user, setCurrentPage, setSelectedCampaignId }) => {
  const [pendingCampaigns, setPendingCampaigns] = useState([]);
  const [recentCampaigns, setRecentCampaigns] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [pendingData, campaignsData, notifData] = await Promise.all([
          api('campaigns/pending'),
          api('campaigns?limit=10'),
          api('notifications')
        ]);
        setPendingCampaigns(pendingData.campaigns || []);
        setRecentCampaigns(campaignsData.campaigns || []);
        setNotifications(notifData.notifications?.slice(0, 5) || []);
      } catch (err) {
        console.error('Failed to fetch dashboard data:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const canApprove = ['ceo', 'admin'].includes(user.role);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-[#6366f1]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground">Welcome back, {user.name}</p>
      </div>
      
      {/* Pending Approvals (CEO/Admin only) */}
      {canApprove && (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Clock className="w-5 h-5 text-yellow-500" />
            Pending Approvals
          </h2>
          
          {pendingCampaigns.length === 0 ? (
            <Card className="bg-[#12121a] border-[rgba(255,255,255,0.06)]">
              <CardContent className="py-8 text-center">
                <CheckCircle2 className="w-12 h-12 mx-auto mb-3 text-green-500 opacity-50" />
                <p className="text-lg font-medium text-green-500">✅ No pending approvals</p>
                <p className="text-sm text-muted-foreground mt-1">All campaigns have been reviewed</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {pendingCampaigns.map((campaign) => (
                <Card key={campaign.id} className="bg-[#12121a] border-[rgba(255,255,255,0.06)] card-hover">
                  <CardContent className="p-4">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <h3 className="font-semibold">{campaign.brand_name}</h3>
                        <p className="text-sm text-muted-foreground">BD: {campaign.bd_owner}</p>
                      </div>
                      <StatusBadge status={campaign.approval_status} />
                    </div>
                    <div className="space-y-2 mb-4">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Invoice</span>
                        <span className="font-medium">{formatINR(campaign.invoice_amount)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Uploaded</span>
                        <span>{formatTimeAgo(campaign.created_at)}</span>
                      </div>
                    </div>
                    <Button 
                      className="w-full bg-[#6366f1] hover:bg-[#5558e3]"
                      onClick={() => {
                        setSelectedCampaignId(campaign.id);
                        setCurrentPage('campaign-detail');
                      }}
                    >
                      View & Approve
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
      
      {/* Recent Campaigns */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold">Recent Campaigns</h2>
        
        {recentCampaigns.length === 0 ? (
          <Card className="bg-[#12121a] border-[rgba(255,255,255,0.06)]">
            <CardContent className="py-8 text-center">
              <FileText className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p className="font-medium">No campaigns yet</p>
              <p className="text-sm text-muted-foreground mt-1">Upload the first Commercial Approval sheet to get started</p>
              <Button className="mt-4 bg-[#6366f1] hover:bg-[#5558e3]" onClick={() => setCurrentPage('upload')}>
                <Upload className="w-4 h-4 mr-2" />
                Upload Sheet
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Card className="bg-[#12121a] border-[rgba(255,255,255,0.06)]">
            <Table>
              <TableHeader>
                <TableRow className="border-[rgba(255,255,255,0.06)] hover:bg-transparent">
                  <TableHead>Code</TableHead>
                  <TableHead>Brand</TableHead>
                  <TableHead>BD Owner</TableHead>
                  <TableHead>Invoice</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentCampaigns.map((campaign) => (
                  <TableRow 
                    key={campaign.id} 
                    className="border-[rgba(255,255,255,0.06)] cursor-pointer hover:bg-[#1a1a24]"
                    onClick={() => {
                      setSelectedCampaignId(campaign.id);
                      setCurrentPage('campaign-detail');
                    }}
                  >
                    <TableCell className="font-mono text-sm">{campaign.campaign_code || '-'}</TableCell>
                    <TableCell className="font-medium">{campaign.brand_name}</TableCell>
                    <TableCell>{campaign.bd_owner}</TableCell>
                    <TableCell>{formatINR(campaign.invoice_amount)}</TableCell>
                    <TableCell><StatusBadge status={campaign.approval_status} /></TableCell>
                    <TableCell className="text-muted-foreground">{formatDate(campaign.created_at)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>
      
      {/* Recent Notifications */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold">Recent Notifications</h2>
        
        {notifications.length === 0 ? (
          <Card className="bg-[#12121a] border-[rgba(255,255,255,0.06)]">
            <CardContent className="py-8 text-center">
              <Bell className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p className="text-muted-foreground">No notifications yet</p>
            </CardContent>
          </Card>
        ) : (
          <Card className="bg-[#12121a] border-[rgba(255,255,255,0.06)]">
            <CardContent className="p-0">
              {notifications.map((notification, idx) => (
                <div
                  key={notification.id}
                  className={`p-4 flex items-start gap-3 ${idx !== notifications.length - 1 ? 'border-b border-[rgba(255,255,255,0.06)]' : ''}`}
                >
                  {notification.type === 'campaign_approved' && <CheckCircle2 className="w-5 h-5 text-green-500 mt-0.5" />}
                  {notification.type === 'campaign_rejected' && <XCircle className="w-5 h-5 text-red-500 mt-0.5" />}
                  {notification.type === 'campaign_pending_approval' && <Bell className="w-5 h-5 text-yellow-500 mt-0.5" />}
                  <div className="flex-1">
                    <p className="font-medium">{notification.title}</p>
                    <p className="text-sm text-muted-foreground">{notification.message}</p>
                    <p className="text-xs text-muted-foreground mt-1">{formatTimeAgo(notification.created_at)}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};

// Upload Page Component
const UploadPage = ({ user, setCurrentPage }) => {
  const [step, setStep] = useState('idle'); // idle, reading, parsing, done, error
  const [parsedData, setParsedData] = useState(null);
  const [costHeads, setCostHeads] = useState([]);
  const [warnings, setWarnings] = useState([]);
  const [errorMessage, setErrorMessage] = useState('');
  const [duplicateInfo, setDuplicateInfo] = useState(null);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef(null);

  const handleFile = async (selectedFile) => {
    // Validate file type
    const fileName = selectedFile.name.toLowerCase();
    if (!fileName.endsWith('.xlsx') && !fileName.endsWith('.xls')) {
      setErrorMessage('Invalid file type. Only .xlsx or .xls files are allowed.');
      setStep('error');
      return;
    }
    
    // Validate file size
    if (selectedFile.size > 10 * 1024 * 1024) {
      setErrorMessage('File size exceeds 10MB limit.');
      setStep('error');
      return;
    }
    
    setStep('reading');
    
    await new Promise(r => setTimeout(r, 500));
    setStep('parsing');
    
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      
      const response = await fetch('/api/upload', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: formData
      });
      
      const data = await response.json();
      
      if (response.status === 409) {
        setDuplicateInfo(data);
        setStep('error');
        return;
      }
      
      if (!response.ok) {
        setErrorMessage(data.error || 'Failed to parse file');
        setStep('error');
        return;
      }
      
      // Success - campaign created
      setParsedData(data.campaign);
      setCostHeads(data.cost_heads || []);
      setWarnings(data.parse_warnings || []);
      setStep('done');
      toast.success('Campaign submitted for CEO approval');
      
    } catch (err) {
      setErrorMessage(err.message || 'Failed to upload file');
      setStep('error');
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) {
      handleFile(droppedFile);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setDragging(true);
  };

  const handleDragLeave = () => {
    setDragging(false);
  };

  const resetUpload = () => {
    setStep('idle');
    setParsedData(null);
    setCostHeads([]);
    setWarnings([]);
    setErrorMessage('');
    setDuplicateInfo(null);
  };

  // IDLE STATE - Just the drop zone, nothing else
  if (step === 'idle') {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Upload Commercial Sheet</h1>
          <p className="text-muted-foreground">Upload an Excel file to create a new campaign for approval</p>
        </div>
        
        <Card 
          className={`bg-[#12121a] border-[rgba(255,255,255,0.06)] upload-zone ${dragging ? 'dragging' : ''}`}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
        >
          <CardContent className="py-16 text-center">
            <FileSpreadsheet className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-medium mb-2">Drop your Commercial Approval Excel file here</h3>
            <p className="text-sm text-muted-foreground mb-4">Only .xlsx or .xls files up to 10MB</p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls"
              className="hidden"
              onChange={(e) => {
                const selectedFile = e.target.files?.[0];
                if (selectedFile) {
                  handleFile(selectedFile);
                }
                e.target.value = '';
              }}
            />
            <Button 
              variant="outline" 
              className="border-[rgba(255,255,255,0.1)]"
              onClick={() => fileInputRef.current?.click()}
            >
              Select File
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // LOADING STATE
  if (step === 'reading' || step === 'parsing') {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Upload Commercial Sheet</h1>
          <p className="text-muted-foreground">Upload an Excel file to create a new campaign for approval</p>
        </div>
        
        <Card className="bg-[#12121a] border-[rgba(255,255,255,0.06)]">
          <CardContent className="py-16 text-center">
            <Loader2 className="w-12 h-12 mx-auto mb-4 text-[#6366f1] animate-spin" />
            <p className="text-lg font-medium">
              {step === 'reading' ? 'Reading file...' : 'Extracting campaign data...'}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ERROR STATE
  if (step === 'error') {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Upload Commercial Sheet</h1>
          <p className="text-muted-foreground">Upload an Excel file to create a new campaign for approval</p>
        </div>
        
        {duplicateInfo ? (
          <Alert className="bg-yellow-500/10 border-yellow-500/30">
            <AlertTriangle className="h-4 w-4 text-yellow-500" />
            <AlertDescription className="text-yellow-500">
              <p className="font-medium">This exact file was already uploaded on {formatDate(duplicateInfo.existing_campaign?.created_at)}.</p>
              <p>It created campaign "{duplicateInfo.existing_campaign?.brand_name}".</p>
              <p className="mt-2">Did you mean to upload a different file?</p>
            </AlertDescription>
          </Alert>
        ) : (
          <Alert className="bg-red-500/10 border-red-500/30">
            <AlertCircle className="h-4 w-4 text-red-500" />
            <AlertDescription className="text-red-500">{errorMessage}</AlertDescription>
          </Alert>
        )}
        
        <Button variant="outline" className="border-[rgba(255,255,255,0.1)]" onClick={resetUpload}>
          Try Again
        </Button>
      </div>
    );
  }

  // SUCCESS STATE - Show parsed data preview
  if (step === 'done' && parsedData) {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Upload Commercial Sheet</h1>
          <p className="text-muted-foreground">Upload an Excel file to create a new campaign for approval</p>
        </div>
        
        <Card className="bg-[#12121a] border-[rgba(255,255,255,0.06)]">
          <CardContent className="py-8 text-center">
            <CheckCircle2 className="w-16 h-16 mx-auto mb-4 text-green-500" />
            <h3 className="text-xl font-semibold text-green-500">✅ Submitted for CEO approval</h3>
            <p className="text-muted-foreground mt-2">The campaign has been created and is pending approval</p>
          </CardContent>
        </Card>
        
        {warnings.length > 0 && (
          <Alert className="bg-yellow-500/10 border-yellow-500/30">
            <AlertTriangle className="h-4 w-4 text-yellow-500" />
            <AlertDescription>
              <p className="font-medium text-yellow-500 mb-2">Parse Warnings:</p>
              <ul className="text-sm text-yellow-500/80 space-y-1">
                {warnings.map((w, i) => <li key={i}>• {w}</li>)}
              </ul>
            </AlertDescription>
          </Alert>
        )}
        
        <Card className="bg-[#12121a] border-[rgba(255,255,255,0.06)]">
          <CardHeader>
            <CardTitle>Parsed Campaign Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-muted-foreground">Brand Name</Label>
                <p className="font-medium">{parsedData.brand_name}</p>
              </div>
              <div>
                <Label className="text-muted-foreground">BD Owner</Label>
                <p className="font-medium">{parsedData.bd_owner}</p>
              </div>
              <div>
                <Label className="text-muted-foreground">Deliverable</Label>
                <p className="font-medium">{parsedData.deliverable || '-'}</p>
              </div>
              <div>
                <Label className="text-muted-foreground">Status</Label>
                <StatusBadge status={parsedData.approval_status} />
              </div>
            </div>
            
            <div className="border-t border-[rgba(255,255,255,0.06)] pt-4 mt-4">
              <div className="grid grid-cols-3 gap-4">
                <div className="text-center p-4 rounded-lg bg-[#1a1a24]">
                  <p className="text-sm text-muted-foreground">Invoice Amount</p>
                  <p className="text-xl font-bold">{formatINR(parsedData.invoice_amount)}</p>
                </div>
                <div className="text-center p-4 rounded-lg bg-[#1a1a24]">
                  <p className="text-sm text-muted-foreground">GST (18%)</p>
                  <p className="text-xl font-bold text-green-500">+{formatINR(parsedData.gst_amount)}</p>
                </div>
                <div className="text-center p-4 rounded-lg bg-[#1a1a24]">
                  <p className="text-sm text-muted-foreground">TDS (10%)</p>
                  <p className="text-xl font-bold text-red-500">-{formatINR(parsedData.tds_amount)}</p>
                </div>
              </div>
              <div className="text-center mt-4 p-4 rounded-lg bg-[#6366f1]/10 border border-[#6366f1]/30">
                <p className="text-sm text-muted-foreground">Total Receivable</p>
                <p className="text-2xl font-bold text-[#6366f1]">{formatINR(parsedData.total_receivable)}</p>
              </div>
            </div>
            
            {costHeads.length > 0 && (
              <div className="border-t border-[rgba(255,255,255,0.06)] pt-4 mt-4">
                <h4 className="font-medium mb-3">Cost Heads</h4>
                <Table>
                  <TableHeader>
                    <TableRow className="border-[rgba(255,255,255,0.06)]">
                      <TableHead>Name</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {costHeads.map((head, idx) => (
                      <TableRow key={idx} className="border-[rgba(255,255,255,0.06)]">
                        <TableCell>{head.name}</TableCell>
                        <TableCell className="capitalize">{head.category?.replace('_', ' ')}</TableCell>
                        <TableCell className="text-right">{formatINR(head.budgeted_amount)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
        
        <div className="flex gap-4">
          <Button variant="outline" className="flex-1 border-[rgba(255,255,255,0.1)]" onClick={resetUpload}>
            Upload Another
          </Button>
          <Button className="flex-1 bg-[#6366f1] hover:bg-[#5558e3]" onClick={() => setCurrentPage('campaigns')}>
            View All Campaigns
          </Button>
        </div>
      </div>
    );
  }

  // Fallback
  return null;
};

// Campaigns List Page Component
const CampaignsPage = ({ user, setCurrentPage, setSelectedCampaignId }) => {
  const [campaigns, setCampaigns] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [bdOwnerFilter, setBdOwnerFilter] = useState('all');
  const [bdOwners, setBdOwners] = useState([]);
  const limit = 25;

  const fetchCampaigns = useCallback(async () => {
    setLoading(true);
    try {
      let url = `campaigns?page=${page}&limit=${limit}`;
      if (statusFilter !== 'all') {
        url += `&approval_status=${statusFilter}`;
      }
      if (bdOwnerFilter !== 'all') {
        url += `&bd_owner=${encodeURIComponent(bdOwnerFilter)}`;
      }
      
      const data = await api(url);
      setCampaigns(data.campaigns || []);
      setTotal(data.total || 0);
    } catch (err) {
      console.error('Failed to fetch campaigns:', err);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, bdOwnerFilter]);

  useEffect(() => {
    fetchCampaigns();
  }, [fetchCampaigns]);

  useEffect(() => {
    const fetchBdOwners = async () => {
      try {
        const data = await api('bd-owners');
        setBdOwners(data.bd_owners || []);
      } catch (err) {
        console.error('Failed to fetch BD owners:', err);
      }
    };
    fetchBdOwners();
  }, []);

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Campaigns</h1>
          <p className="text-muted-foreground">{total} total campaigns</p>
        </div>
        <Button className="bg-[#6366f1] hover:bg-[#5558e3]" onClick={() => setCurrentPage('upload')}>
          <Upload className="w-4 h-4 mr-2" />
          Upload New
        </Button>
      </div>
      
      {/* Filters */}
      <div className="flex gap-4">
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-48 bg-[#12121a] border-[rgba(255,255,255,0.06)]">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent className="bg-[#12121a] border-[rgba(255,255,255,0.06)]">
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="pending_approval">Pending</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
          </SelectContent>
        </Select>
        
        <Select value={bdOwnerFilter} onValueChange={setBdOwnerFilter}>
          <SelectTrigger className="w-48 bg-[#12121a] border-[rgba(255,255,255,0.06)]">
            <SelectValue placeholder="Filter by BD Owner" />
          </SelectTrigger>
          <SelectContent className="bg-[#12121a] border-[rgba(255,255,255,0.06)]">
            <SelectItem value="all">All BD Owners</SelectItem>
            {bdOwners.map((owner) => (
              <SelectItem key={owner} value={owner}>{owner}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      
      {/* Table */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 animate-spin text-[#6366f1]" />
        </div>
      ) : campaigns.length === 0 ? (
        <Card className="bg-[#12121a] border-[rgba(255,255,255,0.06)]">
          <CardContent className="py-16 text-center">
            <FileText className="w-16 h-16 mx-auto mb-4 opacity-30" />
            <h3 className="text-lg font-medium mb-2">No campaigns yet</h3>
            <p className="text-muted-foreground mb-4">Upload the first Commercial Approval sheet to get started.</p>
            <Button className="bg-[#6366f1] hover:bg-[#5558e3]" onClick={() => setCurrentPage('upload')}>
              <Upload className="w-4 h-4 mr-2" />
              Upload Sheet
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card className="bg-[#12121a] border-[rgba(255,255,255,0.06)]">
          <Table>
            <TableHeader>
              <TableRow className="border-[rgba(255,255,255,0.06)] hover:bg-transparent">
                <TableHead className="w-12">Sr No</TableHead>
                <TableHead>Code</TableHead>
                <TableHead>Brand</TableHead>
                <TableHead>BD Owner</TableHead>
                <TableHead>Invoice Amount</TableHead>
                <TableHead>Approval Status</TableHead>
                <TableHead>Created</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {campaigns.map((campaign, idx) => (
                <TableRow 
                  key={campaign.id} 
                  className="border-[rgba(255,255,255,0.06)] cursor-pointer hover:bg-[#1a1a24]"
                  onClick={() => {
                    setSelectedCampaignId(campaign.id);
                    setCurrentPage('campaign-detail');
                  }}
                >
                  <TableCell>{(page - 1) * limit + idx + 1}</TableCell>
                  <TableCell className="font-mono text-sm">{campaign.campaign_code || '-'}</TableCell>
                  <TableCell className="font-medium">{campaign.brand_name}</TableCell>
                  <TableCell>{campaign.bd_owner}</TableCell>
                  <TableCell>{formatINR(campaign.invoice_amount)}</TableCell>
                  <TableCell><StatusBadge status={campaign.approval_status} /></TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(campaign.created_at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
      
      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Showing {(page - 1) * limit + 1} - {Math.min(page * limit, total)} of {total}
          </p>
          <div className="flex gap-2">
            <Button 
              variant="outline" 
              size="sm" 
              className="border-[rgba(255,255,255,0.1)]"
              disabled={page === 1}
              onClick={() => setPage(p => p - 1)}
            >
              Previous
            </Button>
            <Button 
              variant="outline" 
              size="sm" 
              className="border-[rgba(255,255,255,0.1)]"
              disabled={page === totalPages}
              onClick={() => setPage(p => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

// Campaign Detail Page Component
const CampaignDetailPage = ({ user, campaignId, setCurrentPage }) => {
  const [campaign, setCampaign] = useState(null);
  const [loading, setLoading] = useState(true);
  const [approving, setApproving] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  useEffect(() => {
    const fetchCampaign = async () => {
      try {
        const data = await api(`campaigns/${campaignId}`);
        setCampaign(data);
      } catch (err) {
        console.error('Failed to fetch campaign:', err);
        toast.error('Campaign not found');
        setCurrentPage('campaigns');
      } finally {
        setLoading(false);
      }
    };
    fetchCampaign();
  }, [campaignId, setCurrentPage]);

  const handleApprove = async () => {
    setApproving(true);
    try {
      const data = await api(`campaigns/${campaignId}/approve`, { method: 'POST' });
      setCampaign(data.campaign);
      toast.success('Campaign approved!');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setApproving(false);
    }
  };

  const handleReject = async () => {
    if (!rejectReason.trim()) return;
    
    setRejecting(true);
    try {
      const data = await api(`campaigns/${campaignId}/reject`, { 
        method: 'POST',
        body: { reason: rejectReason.trim() }
      });
      setCampaign(data.campaign);
      setRejectModalOpen(false);
      setRejectReason('');
      toast.success('Campaign rejected');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRejecting(false);
    }
  };

  const copyCode = () => {
    if (campaign?.campaign_code) {
      navigator.clipboard.writeText(campaign.campaign_code);
      toast.success('Campaign code copied!');
    }
  };

  const canApprove = ['ceo', 'admin'].includes(user.role);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-[#6366f1]" />
      </div>
    );
  }

  if (!campaign) {
    return (
      <Card className="bg-[#12121a] border-[rgba(255,255,255,0.06)]">
        <CardContent className="py-16 text-center">
          <AlertCircle className="w-16 h-16 mx-auto mb-4 opacity-30" />
          <h3 className="text-lg font-medium">Campaign not found</h3>
          <Button className="mt-4" variant="outline" onClick={() => setCurrentPage('campaigns')}>
            Back to Campaigns
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-2xl font-bold">{campaign.brand_name}</h1>
            <StatusBadge status={campaign.approval_status} />
          </div>
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <span>BD: {campaign.bd_owner}</span>
            <span>•</span>
            <span>{campaign.deliverable || 'No deliverable specified'}</span>
            <span>•</span>
            <span>{campaign.source_file_name}</span>
          </div>
        </div>
        <Button variant="outline" className="border-[rgba(255,255,255,0.1)]" onClick={() => setCurrentPage('campaigns')}>
          Back
        </Button>
      </div>
      
      {/* Campaign Code (if approved) */}
      {campaign.approval_status === 'approved' && campaign.campaign_code && (
        <Card className="bg-[#12121a] border-[rgba(255,255,255,0.06)]">
          <CardContent className="py-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Campaign Code</p>
                <p className="text-3xl font-mono font-bold text-[#6366f1]">{campaign.campaign_code}</p>
              </div>
              <Button variant="outline" className="border-[rgba(255,255,255,0.1)]" onClick={copyCode}>
                <Copy className="w-4 h-4 mr-2" />
                Copy
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
      
      {/* Rejection Info (if rejected) */}
      {campaign.approval_status === 'rejected' && (
        <Card className="bg-red-500/10 border-red-500/30">
          <CardContent className="py-6">
            <div className="flex items-start gap-4">
              <XCircle className="w-8 h-8 text-red-500 flex-shrink-0" />
              <div>
                <h3 className="text-lg font-semibold text-red-500">❌ Campaign Rejected</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Rejected by {campaign.rejecter_name || 'Unknown'} on {formatDate(campaign.rejected_at)}
                </p>
                <div className="mt-3 p-3 rounded bg-[#0a0a0f]">
                  <p className="text-sm font-medium mb-1">Rejection Reason:</p>
                  <p className="text-sm text-muted-foreground">{campaign.rejection_reason}</p>
                </div>
                <Button className="mt-4 bg-[#6366f1] hover:bg-[#5558e3]" onClick={() => setCurrentPage('upload')}>
                  <Upload className="w-4 h-4 mr-2" />
                  Upload Corrected File
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
      
      {/* Approval Box (for CEO/Admin when pending) */}
      {campaign.approval_status === 'pending_approval' && canApprove && (
        <Card className="bg-yellow-500/10 border-yellow-500/30">
          <CardHeader>
            <CardTitle className="text-yellow-500">⏳ Pending Approval</CardTitle>
            <CardDescription>Review the campaign details and approve or reject</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Financial Summary */}
            <div className="grid grid-cols-4 gap-4">
              <div className="p-4 rounded-lg bg-[#0a0a0f] text-center">
                <p className="text-xs text-muted-foreground">Invoice</p>
                <p className="text-lg font-bold">{formatINR(campaign.invoice_amount)}</p>
              </div>
              <div className="p-4 rounded-lg bg-[#0a0a0f] text-center">
                <p className="text-xs text-muted-foreground">GST ({campaign.gst_rate}%)</p>
                <p className="text-lg font-bold text-green-500">+{formatINR(campaign.gst_amount)}</p>
              </div>
              <div className="p-4 rounded-lg bg-[#0a0a0f] text-center">
                <p className="text-xs text-muted-foreground">TDS ({campaign.tds_rate}%)</p>
                <p className="text-lg font-bold text-red-500">-{formatINR(campaign.tds_amount)}</p>
              </div>
              <div className="p-4 rounded-lg bg-[#6366f1]/20 text-center border border-[#6366f1]/30">
                <p className="text-xs text-muted-foreground">Total Receivable</p>
                <p className="text-lg font-bold text-[#6366f1]">{formatINR(campaign.total_receivable)}</p>
              </div>
            </div>
            
            {/* Cost Heads */}
            {campaign.cost_heads && campaign.cost_heads.length > 0 && (
              <div>
                <h4 className="text-sm font-medium mb-2">Cost Heads</h4>
                <Table>
                  <TableHeader>
                    <TableRow className="border-[rgba(255,255,255,0.06)]">
                      <TableHead>Name</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {campaign.cost_heads.map((head) => (
                      <TableRow key={head.id} className="border-[rgba(255,255,255,0.06)]">
                        <TableCell>{head.name}</TableCell>
                        <TableCell className="capitalize">{head.category?.replace('_', ' ')}</TableCell>
                        <TableCell className="text-right">{formatINR(head.budgeted_amount)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
            
            {/* Action Buttons - ONLY for CEO and Admin */}
            <div className="flex gap-4 pt-4">
              <Button 
                className="flex-1 bg-green-600 hover:bg-green-700"
                onClick={handleApprove}
                disabled={approving}
              >
                {approving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Check className="w-4 h-4 mr-2" />}
                ✅ Approve Campaign
              </Button>
              <Button 
                variant="destructive"
                className="flex-1"
                onClick={() => setRejectModalOpen(true)}
              >
                <X className="w-4 h-4 mr-2" />
                ❌ Reject Campaign
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
      
      {/* Read-only Pending View (for non-CEO/Admin users) */}
      {campaign.approval_status === 'pending_approval' && !canApprove && (
        <Card className="bg-yellow-500/10 border-yellow-500/30">
          <CardHeader>
            <CardTitle className="text-yellow-500">⏳ Pending Approval</CardTitle>
            <CardDescription>This campaign is awaiting CEO/Admin approval. You will receive a notification once approved.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Financial Summary - Read Only */}
            <div className="grid grid-cols-4 gap-4">
              <div className="p-4 rounded-lg bg-[#0a0a0f] text-center">
                <p className="text-xs text-muted-foreground">Invoice</p>
                <p className="text-lg font-bold">{formatINR(campaign.invoice_amount)}</p>
              </div>
              <div className="p-4 rounded-lg bg-[#0a0a0f] text-center">
                <p className="text-xs text-muted-foreground">GST ({campaign.gst_rate}%)</p>
                <p className="text-lg font-bold text-green-500">+{formatINR(campaign.gst_amount)}</p>
              </div>
              <div className="p-4 rounded-lg bg-[#0a0a0f] text-center">
                <p className="text-xs text-muted-foreground">TDS ({campaign.tds_rate}%)</p>
                <p className="text-lg font-bold text-red-500">-{formatINR(campaign.tds_amount)}</p>
              </div>
              <div className="p-4 rounded-lg bg-[#6366f1]/20 text-center border border-[#6366f1]/30">
                <p className="text-xs text-muted-foreground">Total Receivable</p>
                <p className="text-lg font-bold text-[#6366f1]">{formatINR(campaign.total_receivable)}</p>
              </div>
            </div>
            
            {/* Cost Heads - Read Only */}
            {campaign.cost_heads && campaign.cost_heads.length > 0 && (
              <div>
                <h4 className="text-sm font-medium mb-2">Cost Heads</h4>
                <Table>
                  <TableHeader>
                    <TableRow className="border-[rgba(255,255,255,0.06)]">
                      <TableHead>Name</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {campaign.cost_heads.map((head) => (
                      <TableRow key={head.id} className="border-[rgba(255,255,255,0.06)]">
                        <TableCell>{head.name}</TableCell>
                        <TableCell className="capitalize">{head.category?.replace('_', ' ')}</TableCell>
                        <TableCell className="text-right">{formatINR(head.budgeted_amount)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
            
            {/* No action buttons for non-CEO/Admin users */}
          </CardContent>
        </Card>
      )}
      
      {/* Financial Summary (for approved campaigns) */}
      {campaign.approval_status === 'approved' && (
        <Card className="bg-[#12121a] border-[rgba(255,255,255,0.06)]">
          <CardHeader>
            <CardTitle>Financial Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-4 mb-4">
              <div className="p-4 rounded-lg bg-[#1a1a24] text-center">
                <p className="text-sm text-muted-foreground">Invoice Amount</p>
                <p className="text-2xl font-bold">{formatINR(campaign.invoice_amount)}</p>
              </div>
              <div className="p-4 rounded-lg bg-[#1a1a24] text-center">
                <p className="text-sm text-muted-foreground">GST ({campaign.gst_rate}%)</p>
                <p className="text-2xl font-bold text-green-500">+{formatINR(campaign.gst_amount)}</p>
              </div>
              <div className="p-4 rounded-lg bg-[#1a1a24] text-center">
                <p className="text-sm text-muted-foreground">TDS ({campaign.tds_rate}%)</p>
                <p className="text-2xl font-bold text-red-500">-{formatINR(campaign.tds_amount)}</p>
              </div>
            </div>
            <div className="p-4 rounded-lg bg-[#6366f1]/10 border border-[#6366f1]/30 text-center">
              <p className="text-sm text-muted-foreground">Total Receivable</p>
              <p className="text-3xl font-bold text-[#6366f1]">{formatINR(campaign.total_receivable)}</p>
            </div>
          </CardContent>
        </Card>
      )}
      
      {/* Cost Heads Table (for approved campaigns) */}
      {campaign.approval_status === 'approved' && campaign.cost_heads && campaign.cost_heads.length > 0 && (
        <Card className="bg-[#12121a] border-[rgba(255,255,255,0.06)]">
          <CardHeader>
            <CardTitle>Cost Heads</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow className="border-[rgba(255,255,255,0.06)]">
                  <TableHead>Name</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-right">Budgeted Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {campaign.cost_heads.map((head) => (
                  <TableRow key={head.id} className="border-[rgba(255,255,255,0.06)]">
                    <TableCell className="font-medium">{head.name}</TableCell>
                    <TableCell className="capitalize">{head.category?.replace('_', ' ')}</TableCell>
                    <TableCell className="text-right">{formatINR(head.budgeted_amount)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
      
      {/* Reject Modal */}
      <Dialog open={rejectModalOpen} onOpenChange={setRejectModalOpen}>
        <DialogContent className="bg-[#12121a] border-[rgba(255,255,255,0.06)]">
          <DialogHeader>
            <DialogTitle>Reject Campaign</DialogTitle>
            <DialogDescription>
              Rejecting campaign for: <strong>{campaign.brand_name}</strong>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="reason">Rejection Reason *</Label>
              <Textarea
                id="reason"
                placeholder="Please provide a reason for rejection..."
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                className="mt-2 bg-[#1a1a24] border-[rgba(255,255,255,0.06)]"
                rows={4}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectModalOpen(false)}>
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              onClick={handleReject}
              disabled={!rejectReason.trim() || rejecting}
            >
              {rejecting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
              Confirm Rejection
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

// Users Management Page Component
const UsersPage = ({ user }) => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [approvingId, setApprovingId] = useState(null);
  const [rejectingId, setRejectingId] = useState(null);
  
  // Form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  
  // Form errors
  const [errors, setErrors] = useState({});

  const fetchUsers = useCallback(async () => {
    try {
      const data = await api('admin/users');
      setUsers(data.users || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  // Separate users by status
  const pendingUsers = users.filter(u => u.status === 'pending_approval');
  const approvedUsers = users.filter(u => u.status === 'approved' || !u.status);
  const rejectedUsers = users.filter(u => u.status === 'rejected');

  const validateForm = () => {
    const newErrors = {};
    
    if (!name.trim()) {
      newErrors.name = 'Full name is required';
    }
    
    if (!email.trim()) {
      newErrors.email = 'Email is required';
    } else {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        newErrors.email = 'Invalid email format';
      }
    }
    
    if (!role) {
      newErrors.role = 'Please select a role';
    }
    
    if (!password) {
      newErrors.password = 'Password is required';
    } else if (password.length < 8) {
      newErrors.password = 'Password must be at least 8 characters';
    }
    
    if (!confirmPassword) {
      newErrors.confirmPassword = 'Please confirm your password';
    } else if (password !== confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }
    
    setCreating(true);
    try {
      await api('admin/users', {
        method: 'POST',
        body: { name: name.trim(), email: email.trim(), role, password }
      });
      
      toast.success('User created successfully');
      
      setName('');
      setEmail('');
      setRole('');
      setPassword('');
      setConfirmPassword('');
      setErrors({});
      
      fetchUsers();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCreating(false);
    }
  };

  const handleApproveUser = async (userId) => {
    setApprovingId(userId);
    try {
      await api(`admin/users/${userId}/approve`, { method: 'POST' });
      toast.success('User approved successfully');
      fetchUsers();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setApprovingId(null);
    }
  };

  const handleRejectUser = async (userId) => {
    setRejectingId(userId);
    try {
      await api(`admin/users/${userId}/reject`, { 
        method: 'POST',
        body: { reason: 'Registration not approved by administrator' }
      });
      toast.success('User rejected');
      fetchUsers();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRejectingId(null);
    }
  };

  const handleDeleteUser = async () => {
    if (!userToDelete) return;
    
    setDeleting(true);
    try {
      await api(`admin/users/${userToDelete.id}`, { method: 'DELETE' });
      toast.success('User deleted successfully');
      setDeleteModalOpen(false);
      setUserToDelete(null);
      fetchUsers();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const openDeleteModal = (targetUser) => {
    setUserToDelete(targetUser);
    setDeleteModalOpen(true);
  };

  const roleOptions = [
    { value: 'ceo', label: 'CEO' },
    { value: 'admin', label: 'Admin' },
    { value: 'sales_manager', label: 'Sales Manager' },
    { value: 'sales_team', label: 'Sales Team' },
    { value: 'bd_team', label: 'BD Team' },
    { value: 'finance', label: 'Finance' }
  ];

  // User status badge
  const UserStatusBadge = ({ status }) => {
    const config = {
      pending_approval: { label: 'Pending', className: 'badge-pending' },
      approved: { label: 'Approved', className: 'badge-approved' },
      rejected: { label: 'Rejected', className: 'badge-rejected' }
    };
    const { label, className } = config[status] || config.approved;
    return <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${className}`}>{label}</span>;
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">User Management</h1>
        <p className="text-muted-foreground">Approve registrations and manage user accounts</p>
      </div>
      
      {/* Pending Registrations Section */}
      {pendingUsers.length > 0 && (
        <Card className="bg-yellow-500/10 border-yellow-500/30">
          <CardHeader>
            <CardTitle className="text-lg text-yellow-500 flex items-center gap-2">
              <Clock className="w-5 h-5" />
              Pending Registrations ({pendingUsers.length})
            </CardTitle>
            <CardDescription>Review and approve or reject new user registrations</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {pendingUsers.map((u) => (
                <div key={u.id} className="flex items-center justify-between p-4 rounded-lg bg-[#0a0a0f] border border-[rgba(255,255,255,0.06)]">
                  <div className="flex-1">
                    <p className="font-medium">{u.name}</p>
                    <p className="text-sm text-muted-foreground">{u.email}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <UserRoleBadge role={u.role} />
                      <span className="text-xs text-muted-foreground">• Registered {formatTimeAgo(u.created_at)}</span>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      className="bg-green-600 hover:bg-green-700"
                      onClick={() => handleApproveUser(u.id)}
                      disabled={approvingId === u.id}
                    >
                      {approvingId === u.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4 mr-1" />}
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => handleRejectUser(u.id)}
                      disabled={rejectingId === u.id}
                    >
                      {rejectingId === u.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <X className="w-4 h-4 mr-1" />}
                      Reject
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
      
      {/* Create User Form */}
      <Card className="bg-[#12121a] border-[rgba(255,255,255,0.06)]">
        <CardHeader>
          <CardTitle className="text-lg">Create New User</CardTitle>
          <CardDescription>Add a new user directly (auto-approved)</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateUser} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">Full Name</Label>
                <Input
                  id="name"
                  type="text"
                  placeholder="John Doe"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (errors.name) setErrors(prev => ({ ...prev, name: '' }));
                  }}
                  className={`bg-[#1a1a24] border-[rgba(255,255,255,0.06)] ${errors.name ? 'border-red-500' : ''}`}
                />
                {errors.name && <p className="text-xs text-red-500">{errors.name}</p>}
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="user-email">Email</Label>
                <Input
                  id="user-email"
                  type="email"
                  placeholder="john@eipi.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errors.email) setErrors(prev => ({ ...prev, email: '' }));
                  }}
                  className={`bg-[#1a1a24] border-[rgba(255,255,255,0.06)] ${errors.email ? 'border-red-500' : ''}`}
                />
                {errors.email && <p className="text-xs text-red-500">{errors.email}</p>}
              </div>
              
              <div className="space-y-2">
                <Label>Role</Label>
                <Select value={role} onValueChange={(value) => {
                  setRole(value);
                  if (errors.role) setErrors(prev => ({ ...prev, role: '' }));
                }}>
                  <SelectTrigger className={`bg-[#1a1a24] border-[rgba(255,255,255,0.06)] ${errors.role ? 'border-red-500' : ''}`}>
                    <SelectValue placeholder="Select a role" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#12121a] border-[rgba(255,255,255,0.06)]">
                    {roleOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.role && <p className="text-xs text-red-500">{errors.role}</p>}
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="user-password">Password</Label>
                <div className="relative">
                  <Input
                    id="user-password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Minimum 8 characters"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errors.password) setErrors(prev => ({ ...prev, password: '' }));
                    }}
                    className={`bg-[#1a1a24] border-[rgba(255,255,255,0.06)] pr-10 ${errors.password ? 'border-red-500' : ''}`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {errors.password && <p className="text-xs text-red-500">{errors.password}</p>}
              </div>
              
              <div className="space-y-2 md:col-span-2 md:w-1/2">
                <Label htmlFor="confirm-password">Confirm Password</Label>
                <div className="relative">
                  <Input
                    id="confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    placeholder="Re-enter password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (errors.confirmPassword) setErrors(prev => ({ ...prev, confirmPassword: '' }));
                    }}
                    className={`bg-[#1a1a24] border-[rgba(255,255,255,0.06)] pr-10 ${errors.confirmPassword ? 'border-red-500' : ''}`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {errors.confirmPassword && <p className="text-xs text-red-500">{errors.confirmPassword}</p>}
              </div>
            </div>
            
            <div className="pt-2">
              <Button type="submit" className="bg-[#6366f1] hover:bg-[#5558e3]" disabled={creating}>
                {creating ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <User className="w-4 h-4 mr-2" />}
                Create User
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
      
      {/* Approved Users List */}
      <Card className="bg-[#12121a] border-[rgba(255,255,255,0.06)]">
        <CardHeader>
          <CardTitle className="text-lg">Active Users</CardTitle>
          <CardDescription>{approvedUsers.length} approved users</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-8 h-8 animate-spin text-[#6366f1]" />
            </div>
          ) : approvedUsers.length === 0 ? (
            <div className="py-12 text-center">
              <Users className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p className="font-medium">No users yet</p>
              <p className="text-sm text-muted-foreground mt-1">Create your first user using the form above</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="border-[rgba(255,255,255,0.06)] hover:bg-transparent">
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Created Date</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {approvedUsers.map((u) => (
                  <TableRow key={u.id} className="border-[rgba(255,255,255,0.06)]">
                    <TableCell className="font-medium">{u.name}</TableCell>
                    <TableCell className="text-muted-foreground">{u.email}</TableCell>
                    <TableCell><UserRoleBadge role={u.role} /></TableCell>
                    <TableCell className="text-muted-foreground">{formatDate(u.created_at)}</TableCell>
                    <TableCell className="text-right">
                      {u.id !== user.id ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
                          onClick={() => openDeleteModal(u)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">(You)</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
      
      {/* Rejected Users (if any) */}
      {rejectedUsers.length > 0 && (
        <Card className="bg-[#12121a] border-[rgba(255,255,255,0.06)]">
          <CardHeader>
            <CardTitle className="text-lg text-red-400">Rejected Registrations</CardTitle>
            <CardDescription>{rejectedUsers.length} rejected users</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow className="border-[rgba(255,255,255,0.06)] hover:bg-transparent">
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Rejected Date</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rejectedUsers.map((u) => (
                  <TableRow key={u.id} className="border-[rgba(255,255,255,0.06)]">
                    <TableCell className="font-medium">{u.name}</TableCell>
                    <TableCell className="text-muted-foreground">{u.email}</TableCell>
                    <TableCell><UserRoleBadge role={u.role} /></TableCell>
                    <TableCell className="text-muted-foreground">{formatDate(u.rejected_at)}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
                        onClick={() => openDeleteModal(u)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
      
      {/* Delete Confirmation Modal */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="bg-[#12121a] border-[rgba(255,255,255,0.06)]">
          <DialogHeader>
            <DialogTitle>Delete User</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{userToDelete?.name}</strong> ({userToDelete?.email})?
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteModalOpen(false)}>
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              onClick={handleDeleteUser}
              disabled={deleting}
            >
              {deleting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Trash2 className="w-4 h-4 mr-2" />}
              Delete User
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

// Main App Component
export default function App() {
  const [user, setUser] = useState(null);
  const [currentPage, setCurrentPage] = useState('dashboard');
  const [selectedCampaignId, setSelectedCampaignId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [uploadKey, setUploadKey] = useState(0);
  const [showRegister, setShowRegister] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [resetPasswordToken, setResetPasswordToken] = useState(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const hash = window.location.hash;
    const page = params.get('page');
    const reason = params.get('reason');
    
    if (reason === 'session_expired') {
      setSessionExpired(true);
    }
    
    // Check for reset password token in URL (from Supabase email link)
    // Supabase redirects with hash like #access_token=xxx&type=recovery
    if (hash && hash.includes('access_token') && hash.includes('type=recovery')) {
      const hashParams = new URLSearchParams(hash.substring(1));
      const accessToken = hashParams.get('access_token');
      if (accessToken) {
        setResetPasswordToken(accessToken);
        setLoading(false);
        return;
      }
    }
    
    if (page === 'login') {
      setLoading(false);
      return;
    }
    
    if (page === 'register') {
      setShowRegister(true);
      setLoading(false);
      return;
    }
    
    if (page === 'forgot-password') {
      setShowForgotPassword(true);
      setLoading(false);
      return;
    }
    
    const token = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');
    
    if (token && storedUser) {
      try {
        setUser(JSON.parse(storedUser));
      } catch (e) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
      }
    }
    
    setLoading(false);
  }, []);

  useEffect(() => {
    const seedUsers = async () => {
      try {
        await fetch('/api/auth/seed', { method: 'POST' });
      } catch (e) {
        // Ignore errors
      }
    };
    seedUsers();
  }, []);

  const handleLogin = (userData) => {
    setUser(userData);
    setSessionExpired(false);
    setShowRegister(false);
    setShowForgotPassword(false);
    setResetPasswordToken(null);
    window.history.replaceState({}, '', '/');
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    setCurrentPage('dashboard');
  };

  const handleShowLogin = () => {
    setShowRegister(false);
    setShowForgotPassword(false);
    setResetPasswordToken(null);
    window.history.replaceState({}, '', '/');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0a0a0f]">
        <Loader2 className="w-8 h-8 animate-spin text-[#6366f1]" />
      </div>
    );
  }

  // Show reset password page if token is present
  if (resetPasswordToken) {
    return <ResetPasswordPage onShowLogin={handleShowLogin} accessToken={resetPasswordToken} />;
  }

  if (!user) {
    if (showForgotPassword) {
      return <ForgotPasswordPage onShowLogin={handleShowLogin} />;
    }
    if (showRegister) {
      return <RegisterPage onShowLogin={handleShowLogin} />;
    }
    return (
      <LoginPage 
        onLogin={handleLogin} 
        sessionExpired={sessionExpired} 
        onShowRegister={() => setShowRegister(true)}
        onShowForgotPassword={() => setShowForgotPassword(true)}
      />
    );
  }

  const handleSetCurrentPage = (page) => {
    if (page === 'upload') {
      setUploadKey(prev => prev + 1);
    }
    setCurrentPage(page);
  };

  return (
    <AppLayout
      user={user}
      currentPage={currentPage}
      setCurrentPage={handleSetCurrentPage}
      onLogout={handleLogout}
    >
      {currentPage === 'dashboard' && (
        <DashboardPage 
          user={user} 
          setCurrentPage={handleSetCurrentPage}
          setSelectedCampaignId={setSelectedCampaignId}
        />
      )}
      {currentPage === 'upload' && (
        <UploadPage key={`upload-${uploadKey}`} user={user} setCurrentPage={handleSetCurrentPage} />
      )}
      {currentPage === 'campaigns' && (
        <CampaignsPage 
          user={user} 
          setCurrentPage={handleSetCurrentPage}
          setSelectedCampaignId={setSelectedCampaignId}
        />
      )}
      {currentPage === 'campaign-detail' && selectedCampaignId && (
        <CampaignDetailPage 
          user={user}
          campaignId={selectedCampaignId}
          setCurrentPage={handleSetCurrentPage}
        />
      )}
      {currentPage === 'users' && ['ceo', 'admin'].includes(user.role) && (
        <UsersPage user={user} />
      )}
    </AppLayout>
  );
}
