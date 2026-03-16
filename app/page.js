'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { 
  Bell, Upload, LayoutDashboard, FileText, LogOut, ChevronDown, Check, X, Copy, 
  AlertCircle, FileSpreadsheet, Clock, User, Building2, IndianRupee, Loader2, 
  CheckCircle2, XCircle, AlertTriangle, Users, Eye, EyeOff, Trash2, Search,
  Download, TrendingUp, TrendingDown, DollarSign, Wallet, MoreHorizontal,
  ArrowUpRight, CreditCard, PieChart, BarChart3, ChevronRight
} from 'lucide-react';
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

// API helper - UNCHANGED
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

// Format Indian Rupee with JetBrains Mono styling
const formatINR = (amount) => {
  if (amount === null || amount === undefined) return '₹0';
  return '₹' + Number(amount).toLocaleString('en-IN', {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0
  });
};

// Format time ago - UNCHANGED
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

// Format date - UNCHANGED
const formatDate = (date) => {
  if (!date) return '-';
  return new Date(date).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
};

// Status Badge Component - Fiscalis Style
const StatusBadge = ({ status }) => {
  const config = {
    pending_approval: { label: 'Pending', className: 'bg-[#fef9c3] text-[#ca8a04]' },
    approved: { label: 'Approved', className: 'bg-[#dcfce7] text-[#16a34a]' },
    rejected: { label: 'Rejected', className: 'bg-[#fee2e2] text-[#dc2626]' },
    paid: { label: 'Paid', className: 'bg-[#dcfce7] text-[#16a34a]' },
    unpaid: { label: 'Unpaid', className: 'bg-[#fee2e2] text-[#dc2626]' },
    partial: { label: 'Partial', className: 'bg-[#ffedd5] text-[#ea580c]' }
  };
  const { label, className } = config[status] || config.pending_approval;
  return <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${className}`}>{label}</span>;
};

// Role Badge Component - Fiscalis Style
const RoleBadge = ({ role }) => {
  const config = {
    ceo: { label: 'CEO', color: 'bg-emerald-100 text-emerald-700' },
    admin: { label: 'Admin', color: 'bg-violet-100 text-violet-700' },
    sales_manager: { label: 'Sales Manager', color: 'bg-blue-100 text-blue-700' },
    sales_team: { label: 'Sales', color: 'bg-cyan-100 text-cyan-700' },
    bd_team: { label: 'BD', color: 'bg-green-100 text-green-700' },
    finance: { label: 'Finance', color: 'bg-amber-100 text-amber-700' }
  };
  const { label, color } = config[role] || { label: role, color: 'bg-gray-100 text-gray-700' };
  return <span className={`px-2 py-0.5 rounded text-xs font-medium ${color}`}>{label}</span>;
};

// User Role Badge for table
const UserRoleBadge = ({ role }) => {
  const config = {
    ceo: { label: 'CEO', color: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
    admin: { label: 'Admin', color: 'bg-violet-100 text-violet-700 border-violet-200' },
    sales_manager: { label: 'Sales Manager', color: 'bg-blue-100 text-blue-700 border-blue-200' },
    sales_team: { label: 'Sales', color: 'bg-cyan-100 text-cyan-700 border-cyan-200' },
    bd_team: { label: 'BD', color: 'bg-green-100 text-green-700 border-green-200' },
    finance: { label: 'Finance', color: 'bg-amber-100 text-amber-700 border-amber-200' }
  };
  const { label, color } = config[role] || { label: role, color: 'bg-gray-100 text-gray-700 border-gray-200' };
  return <span className={`px-3 py-1 rounded-full text-xs font-medium border ${color}`}>{label}</span>;
};

// =============================================
// NOTIFICATION SOUND SYSTEM - UNCHANGED
// =============================================
const playRegistrationSound = () => {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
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
  } catch (err) { console.error('Sound error:', err); }
};

const playUploadSound = () => {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const notes = [523.25, 659.25, 783.99];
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
  } catch (err) { console.error('Sound error:', err); }
};

const playApprovedSound = () => {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.frequency.value = 880;
    osc1.type = 'sine';
    gain1.gain.setValueAtTime(0.4, ctx.currentTime);
    gain1.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
    osc1.start(ctx.currentTime);
    osc1.stop(ctx.currentTime + 0.3);
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.frequency.value = 1318.51;
    osc2.type = 'sine';
    gain2.gain.setValueAtTime(0.3, ctx.currentTime + 0.1);
    gain2.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
    osc2.start(ctx.currentTime + 0.1);
    osc2.stop(ctx.currentTime + 0.5);
    setTimeout(() => ctx.close(), 700);
  } catch (err) { console.error('Sound error:', err); }
};

const playRejectedSound = () => {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 220;
    osc.type = 'sine';
    gain.gain.setValueAtTime(0.4, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.5);
    setTimeout(() => ctx.close(), 600);
  } catch (err) { console.error('Sound error:', err); }
};

const playCampaignCodeSound = () => {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const notes = [523.25, 659.25, 1046.50];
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
  } catch (err) { console.error('Sound error:', err); }
};

const playDefaultSound = () => {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 587.33;
    osc.type = 'sine';
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.2);
    setTimeout(() => ctx.close(), 300);
  } catch (err) { console.error('Sound error:', err); }
};

const playNotificationSoundByType = (notificationType, userRole) => {
  switch (notificationType) {
    case 'user_registration':
      if (['ceo', 'admin'].includes(userRole)) playRegistrationSound();
      break;
    case 'campaign_pending_approval':
      if (['ceo', 'admin'].includes(userRole)) playUploadSound();
      break;
    case 'campaign_approved':
      if (['bd_team', 'sales_team', 'sales_manager', 'finance'].includes(userRole)) playApprovedSound();
      else if (['ceo', 'admin'].includes(userRole)) playCampaignCodeSound();
      break;
    case 'campaign_rejected':
      playRejectedSound();
      break;
    default:
      playDefaultSound();
      break;
  }
};

// =============================================
// LOGIN PAGE - FISCALIS STYLE
// =============================================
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
      const data = await api('auth/login', { method: 'POST', body: { email, password } });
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
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      <div className="login-card">
        <div className="text-center mb-8">
          <div className="w-14 h-14 bg-[#22c55e] rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-green-500/20">
            <DollarSign className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">EIPI Finance</h1>
          <p className="text-slate-500 mt-1">Sign in to your account</p>
        </div>
        
        {sessionExpired && (
          <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            <span className="text-amber-700 text-sm">Your session expired. Please log in again.</span>
          </div>
        )}
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email" className="text-slate-700 font-medium">Email</Label>
            <Input
              id="email"
              type="email"
              placeholder="you@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-11 bg-white border-slate-200 focus:border-[#22c55e] focus:ring-[#22c55e]/20 text-slate-900 placeholder:text-slate-400"
              required
              data-testid="login-email-input"
            />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="password" className="text-slate-700 font-medium">Password</Label>
              <button 
                type="button"
                onClick={onShowForgotPassword}
                className="text-xs text-[#22c55e] hover:underline font-medium"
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
              className="h-11 bg-white border-slate-200 focus:border-[#22c55e] focus:ring-[#22c55e]/20 text-slate-900 placeholder:text-slate-400"
              required
              data-testid="login-password-input"
            />
          </div>
          
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-red-600" />
              <span className="text-red-700 text-sm">{error}</span>
            </div>
          )}
          
          <Button 
            type="submit" 
            className="w-full h-11 bg-[#22c55e] hover:bg-[#16a34a] text-white font-medium shadow-lg shadow-green-500/20" 
            disabled={loading} 
            data-testid="login-submit-btn"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
            Sign In
          </Button>
        </form>
        
        <div className="mt-6 text-center">
          <p className="text-sm text-slate-500">
            Don't have an account?{' '}
            <button onClick={onShowRegister} className="text-[#22c55e] hover:underline font-medium" data-testid="register-link">
              Register here
            </button>
          </p>
        </div>
      </div>
    </div>
  );
};

// =============================================
// FORGOT PASSWORD PAGE - FISCALIS STYLE
// =============================================
const ForgotPasswordPage = ({ onShowLogin }) => {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim()) { setError('Email is required'); return; }
    setLoading(true);
    try {
      const response = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to send reset email');
      setSuccess(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
        <div className="login-card text-center">
          <CheckCircle2 className="w-16 h-16 mx-auto mb-4 text-[#22c55e]" />
          <h2 className="text-xl font-bold text-slate-900 mb-2">Check Your Email</h2>
          <p className="text-slate-500 mb-6">
            We've sent a password reset link to <strong className="text-slate-700">{email}</strong>.
          </p>
          <Button onClick={onShowLogin} className="bg-[#22c55e] hover:bg-[#16a34a] text-white" data-testid="back-to-login-btn">
            Back to Login
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      <div className="login-card">
        <div className="text-center mb-8">
          <div className="w-14 h-14 bg-[#22c55e] rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-green-500/20">
            <DollarSign className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Forgot Password</h1>
          <p className="text-slate-500 mt-1">Enter your email to receive a reset link</p>
        </div>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="forgot-email" className="text-slate-700 font-medium">Email</Label>
            <Input
              id="forgot-email"
              type="email"
              placeholder="you@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-11 bg-white border-slate-200 focus:border-[#22c55e] focus:ring-[#22c55e]/20 text-slate-900 placeholder:text-slate-400"
              data-testid="forgot-email-input"
            />
          </div>
          
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-red-600" />
              <span className="text-red-700 text-sm">{error}</span>
            </div>
          )}
          
          <Button type="submit" className="w-full h-11 bg-[#22c55e] hover:bg-[#16a34a] text-white font-medium" disabled={loading} data-testid="send-reset-btn">
            {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
            Send Reset Link
          </Button>
        </form>
        
        <div className="mt-6 text-center">
          <button onClick={onShowLogin} className="text-sm text-[#22c55e] hover:underline font-medium" data-testid="back-to-login-link">
            Back to Login
          </button>
        </div>
      </div>
    </div>
  );
};

// =============================================
// RESET PASSWORD PAGE - FISCALIS STYLE
// =============================================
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
    if (password.length < 8) { setError('Password must be at least 8 characters'); return; }
    if (password !== confirmPassword) { setError('Passwords do not match'); return; }
    setLoading(true);
    try {
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ access_token: accessToken, password })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to reset password');
      setSuccess(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
        <div className="login-card text-center">
          <CheckCircle2 className="w-16 h-16 mx-auto mb-4 text-[#22c55e]" />
          <h2 className="text-xl font-bold text-slate-900 mb-2">Password Reset Successful</h2>
          <p className="text-slate-500 mb-6">You can now log in with your new password.</p>
          <Button onClick={onShowLogin} className="bg-[#22c55e] hover:bg-[#16a34a] text-white" data-testid="login-after-reset-btn">
            Go to Login
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      <div className="login-card">
        <div className="text-center mb-8">
          <div className="w-14 h-14 bg-[#22c55e] rounded-2xl flex items-center justify-center mx-auto mb-4">
            <DollarSign className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Reset Password</h1>
          <p className="text-slate-500 mt-1">Enter your new password</p>
        </div>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="new-password" className="text-slate-700 font-medium">New Password</Label>
            <div className="relative">
              <Input
                id="new-password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Minimum 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 bg-white border-slate-200 focus:border-[#22c55e] pr-10 text-slate-900"
                data-testid="new-password-input"
              />
              <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="confirm-new-password" className="text-slate-700 font-medium">Confirm Password</Label>
            <Input
              id="confirm-new-password"
              type="password"
              placeholder="Re-enter password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="h-11 bg-white border-slate-200 focus:border-[#22c55e] text-slate-900"
              data-testid="confirm-new-password-input"
            />
          </div>
          
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-red-600" />
              <span className="text-red-700 text-sm">{error}</span>
            </div>
          )}
          
          <Button type="submit" className="w-full h-11 bg-[#22c55e] hover:bg-[#16a34a] text-white font-medium" disabled={loading} data-testid="reset-password-btn">
            {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
            Reset Password
          </Button>
        </form>
      </div>
    </div>
  );
};

// =============================================
// REGISTER PAGE - FISCALIS STYLE
// =============================================
const RegisterPage = ({ onShowLogin }) => {
  const [formData, setFormData] = useState({ name: '', email: '', password: '', confirmPassword: '', role: '' });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!formData.name || !formData.email || !formData.password || !formData.role) {
      setError('All fields are required'); return;
    }
    if (formData.password.length < 8) { setError('Password must be at least 8 characters'); return; }
    if (formData.password !== formData.confirmPassword) { setError('Passwords do not match'); return; }
    setLoading(true);
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: formData.name, email: formData.email, password: formData.password, role: formData.role })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Registration failed');
      setSuccess(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
        <div className="login-card text-center">
          <CheckCircle2 className="w-16 h-16 mx-auto mb-4 text-[#22c55e]" />
          <h2 className="text-xl font-bold text-slate-900 mb-2">Registration Submitted</h2>
          <p className="text-slate-500 mb-6">Your account is pending approval. You'll be notified when approved.</p>
          <Button onClick={onShowLogin} className="bg-[#22c55e] hover:bg-[#16a34a] text-white">
            Back to Login
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      <div className="login-card">
        <div className="text-center mb-8">
          <div className="w-14 h-14 bg-[#22c55e] rounded-2xl flex items-center justify-center mx-auto mb-4">
            <DollarSign className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Create Account</h1>
          <p className="text-slate-500 mt-1">Register for EIPI Finance</p>
        </div>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label className="text-slate-700 font-medium">Full Name</Label>
            <Input
              placeholder="Your full name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="h-11 bg-white border-slate-200 focus:border-[#22c55e] text-slate-900"
            />
          </div>
          
          <div className="space-y-2">
            <Label className="text-slate-700 font-medium">Email</Label>
            <Input
              type="email"
              placeholder="you@company.com"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="h-11 bg-white border-slate-200 focus:border-[#22c55e] text-slate-900"
            />
          </div>
          
          <div className="space-y-2">
            <Label className="text-slate-700 font-medium">Role</Label>
            <Select value={formData.role} onValueChange={(value) => setFormData({ ...formData, role: value })}>
              <SelectTrigger className="h-11 bg-white border-slate-200 focus:border-[#22c55e] text-slate-900">
                <SelectValue placeholder="Select your role" />
              </SelectTrigger>
              <SelectContent className="bg-white border-slate-200">
                <SelectItem value="sales_manager">Sales Manager</SelectItem>
                <SelectItem value="sales_team">Sales Team</SelectItem>
                <SelectItem value="bd_team">BD Team</SelectItem>
                <SelectItem value="finance">Finance</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <div className="space-y-2">
            <Label className="text-slate-700 font-medium">Password</Label>
            <Input
              type="password"
              placeholder="Minimum 8 characters"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              className="h-11 bg-white border-slate-200 focus:border-[#22c55e] text-slate-900"
            />
          </div>
          
          <div className="space-y-2">
            <Label className="text-slate-700 font-medium">Confirm Password</Label>
            <Input
              type="password"
              placeholder="Re-enter password"
              value={formData.confirmPassword}
              onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
              className="h-11 bg-white border-slate-200 focus:border-[#22c55e] text-slate-900"
            />
          </div>
          
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-red-600" />
              <span className="text-red-700 text-sm">{error}</span>
            </div>
          )}
          
          <Button type="submit" className="w-full h-11 bg-[#22c55e] hover:bg-[#16a34a] text-white font-medium" disabled={loading}>
            {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
            Register
          </Button>
        </form>
        
        <div className="mt-6 text-center">
          <p className="text-sm text-slate-500">
            Already have an account?{' '}
            <button onClick={onShowLogin} className="text-[#22c55e] hover:underline font-medium">
              Sign in
            </button>
          </p>
        </div>
      </div>
    </div>
  );
};

// =============================================
// NOTIFICATION BELL - FISCALIS STYLE
// =============================================
const NotificationBell = ({ user }) => {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [isShaking, setIsShaking] = useState(false);
  const isInitialLoadRef = useRef(true);
  const processedIdsRef = useRef(new Set());
  const supabaseRef = useRef(null);

  useEffect(() => {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (supabaseUrl && supabaseAnonKey && typeof window !== 'undefined') {
      import('@supabase/supabase-js').then(({ createClient }) => {
        supabaseRef.current = createClient(supabaseUrl, supabaseAnonKey);
      });
    }
  }, []);

  const fetchNotifications = useCallback(async () => {
    try {
      const data = await api('notifications');
      const newNotifications = data.notifications || [];
      const newUnreadCount = data.unreadCount || 0;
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

  const handleNewNotification = useCallback((payload) => {
    const newNotification = payload.new;
    if (newNotification.user_id !== user.id) return;
    if (processedIdsRef.current.has(newNotification.id)) return;
    processedIdsRef.current.add(newNotification.id);
    playNotificationSoundByType(newNotification.type, user.role);
    setIsShaking(true);
    setTimeout(() => setIsShaking(false), 2000);
    toast(newNotification.title, { description: newNotification.message, duration: 5000, position: 'bottom-right' });
    setNotifications(prev => [newNotification, ...prev.slice(0, 19)]);
    setUnreadCount(prev => prev + 1);
  }, [user.id, user.role]);

  useEffect(() => {
    fetchNotifications();
    let channel = null;
    const setupRealtime = async () => {
      if (!supabaseRef.current) {
        const interval = setInterval(fetchNotifications, 5000);
        return () => clearInterval(interval);
      }
      channel = supabaseRef.current
        .channel('notifications-channel')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` }, handleNewNotification)
        .subscribe();
    };
    const timeout = setTimeout(setupRealtime, 500);
    const pollInterval = setInterval(fetchNotifications, 10000);
    return () => {
      clearTimeout(timeout);
      clearInterval(pollInterval);
      if (channel) supabaseRef.current?.removeChannel(channel);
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
      case 'campaign_approved': return <CheckCircle2 className="w-4 h-4 text-[#22c55e]" />;
      case 'campaign_rejected': return <XCircle className="w-4 h-4 text-[#ef4444]" />;
      case 'user_registration': return <User className="w-4 h-4 text-blue-500" />;
      case 'campaign_pending_approval': return <Clock className="w-4 h-4 text-[#f59e0b]" />;
      default: return <Bell className="w-4 h-4 text-[#f59e0b]" />;
    }
  };

  const getNotificationBorderClass = (type) => {
    switch (type) {
      case 'campaign_approved': return 'border-l-[#22c55e]';
      case 'campaign_rejected': return 'border-l-[#ef4444]';
      case 'campaign_pending_approval': return 'border-l-[#f59e0b]';
      default: return 'border-l-slate-300';
    }
  };

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className={`relative text-slate-600 hover:text-slate-900 hover:bg-slate-100 ${isShaking ? 'animate-bell-shake' : ''}`} data-testid="notification-bell">
          <Bell className="w-5 h-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 w-5 h-5 bg-[#ef4444] rounded-full text-[10px] font-bold flex items-center justify-center text-white notification-badge-pulse">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 bg-white border-slate-200 shadow-lg rounded-xl">
        <div className="p-3 border-b border-slate-100 flex justify-between items-center">
          <h3 className="font-semibold text-slate-900">Notifications</h3>
          {unreadCount > 0 && (
            <span className="text-xs bg-[#ef4444] text-white px-2 py-0.5 rounded-full">{unreadCount} new</span>
          )}
        </div>
        <div className="max-h-[300px] overflow-y-auto">
          {notifications.length === 0 ? (
            <div className="p-8 text-center">
              <Bell className="w-12 h-12 mx-auto mb-3 text-slate-300" />
              <p className="text-sm text-slate-500 font-medium">No notifications yet</p>
            </div>
          ) : (
            notifications.slice(0, 10).map((notification) => (
              <div
                key={notification.id}
                className={`p-3 border-b border-slate-100 border-l-4 hover:bg-slate-50 transition-colors cursor-pointer ${!notification.is_read ? 'bg-green-50/50' : ''} ${getNotificationBorderClass(notification.type)}`}
              >
                <div className="flex gap-3">
                  {getNotificationIcon(notification.type)}
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm text-slate-900 truncate ${!notification.is_read ? 'font-semibold' : 'font-medium'}`}>
                      {notification.title}
                    </p>
                    <p className="text-xs text-slate-500 truncate">{notification.message}</p>
                    <p className="text-xs text-slate-400 mt-1">{formatTimeAgo(notification.created_at)}</p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
        {notifications.length > 0 && unreadCount > 0 && (
          <>
            <DropdownMenuSeparator className="bg-slate-100" />
            <div className="p-2">
              <Button variant="ghost" size="sm" className="w-full text-[#22c55e] hover:text-[#16a34a] hover:bg-green-50" onClick={markAllRead}>
                Mark all as read
              </Button>
            </div>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

// =============================================
// APP LAYOUT - FISCALIS STYLE SIDEBAR
// =============================================
const AppLayout = ({ children, user, currentPage, setCurrentPage, onLogout }) => {
  const navItems = [
    { section: 'Overview', items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }
    ]},
    { section: 'Management', items: [
      { id: 'upload', label: 'Upload', icon: Upload },
      { id: 'campaigns', label: 'Campaigns', icon: FileText },
      ...(['ceo', 'admin'].includes(user.role) ? [{ id: 'users', label: 'Users', icon: Users }] : [])
    ]},
  ];

  return (
    <div className="min-h-screen bg-[#f8fafb] flex">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-slate-200 flex flex-col fixed h-full">
        {/* Logo */}
        <div className="p-5 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#22c55e] rounded-xl flex items-center justify-center shadow-lg shadow-green-500/20">
              <DollarSign className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-lg text-slate-900">EIPI Finance</span>
          </div>
        </div>
        
        {/* Navigation */}
        <nav className="flex-1 p-4 space-y-6 overflow-y-auto">
          {navItems.map((section) => (
            <div key={section.section}>
              <p className="sidebar-section-label mb-3">{section.section}</p>
              <div className="space-y-1">
                {section.items.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setCurrentPage(item.id)}
                    className={`sidebar-nav-item w-full ${currentPage === item.id ? 'active' : ''}`}
                  >
                    <item.icon className="w-5 h-5" />
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </nav>
        
        {/* User Profile Card */}
        <div className="p-4 border-t border-slate-100">
          <div className="user-profile-card">
            <Avatar className="h-10 w-10 bg-[#22c55e] text-white">
              <AvatarFallback className="bg-[#22c55e] text-white font-semibold">
                {user.name?.charAt(0)?.toUpperCase() || 'U'}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-slate-900 truncate">{user.name}</p>
              <RoleBadge role={user.role} />
            </div>
            <Button variant="ghost" size="icon" onClick={onLogout} className="text-slate-400 hover:text-slate-600 hover:bg-slate-200">
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </aside>
      
      {/* Main Content */}
      <main className="flex-1 ml-64">
        {/* Header */}
        <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
          <div className="flex items-center justify-between px-6 py-4">
            <div>
              <h1 className="text-xl font-bold text-slate-900 capitalize">{currentPage === 'campaign-detail' ? 'Campaign Details' : currentPage}</h1>
              <p className="text-sm text-slate-500">Track your finance and goal with full control</p>
            </div>
            
            <div className="flex items-center gap-4">
              {/* Search */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search here..."
                  className="search-input"
                />
                <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1 text-xs text-slate-400">
                  <span className="px-1.5 py-0.5 bg-slate-100 rounded">⌘</span>
                  <span className="px-1.5 py-0.5 bg-slate-100 rounded">F</span>
                </div>
              </div>
              
              {/* Month Filter */}
              <Select defaultValue="monthly">
                <SelectTrigger className="w-32 bg-white border-slate-200 text-slate-700">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-white border-slate-200">
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="yearly">Yearly</SelectItem>
                </SelectContent>
              </Select>
              
              {/* Export Button */}
              <Button className="bg-[#22c55e] hover:bg-[#16a34a] text-white gap-2">
                <Download className="w-4 h-4" />
                Export
              </Button>
              
              {/* Notification Bell */}
              <NotificationBell user={user} />
              
              {/* User Avatar */}
              <Avatar className="h-9 w-9 bg-[#22c55e] text-white cursor-pointer">
                <AvatarFallback className="bg-[#22c55e] text-white font-semibold text-sm">
                  {user.name?.charAt(0)?.toUpperCase() || 'U'}
                </AvatarFallback>
              </Avatar>
            </div>
          </div>
        </header>
        
        {/* Page Content */}
        <div className="p-6">
          {children}
        </div>
      </main>
    </div>
  );
};

// =============================================
// STAT CARD COMPONENT - FISCALIS STYLE
// =============================================
const StatCard = ({ title, value, change, changeType, icon: Icon, variant = 'default' }) => {
  const isPositive = changeType === 'positive';
  const isGreen = variant === 'green';
  
  return (
    <div className={`rounded-2xl p-5 ${isGreen ? 'bg-gradient-to-br from-[#22c55e] to-[#16a34a] text-white' : 'bg-white border border-slate-200 shadow-sm'}`}>
      <div className="flex items-start justify-between">
        <div className={`icon-box ${isGreen ? 'bg-white/20' : variant === 'teal' ? 'bg-[#115e59] text-white' : 'bg-amber-100 text-amber-600'}`}>
          <Icon className="w-5 h-5" />
        </div>
        <button className={`p-1 rounded hover:bg-black/10 ${isGreen ? 'text-white/70' : 'text-slate-400'}`}>
          <ArrowUpRight className="w-4 h-4" />
        </button>
      </div>
      
      <div className="mt-4">
        <p className={`text-sm font-medium ${isGreen ? 'text-white/80' : 'text-slate-500'}`}>{title}</p>
        <div className="flex items-baseline gap-2 mt-1">
          <span className={`text-2xl font-bold font-mono ${isGreen ? 'text-white' : 'text-slate-900'}`}>{value}</span>
          {change && (
            <span className={`change-badge ${isPositive ? 'positive' : 'negative'}`}>
              {isPositive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
              {change}
            </span>
          )}
        </div>
        <p className={`text-xs mt-2 ${isGreen ? 'text-white/60' : 'text-slate-400'}`}>
          {isPositive ? '+' : '-'} from last month
        </p>
      </div>
    </div>
  );
};

// =============================================
// DASHBOARD PAGE - FISCALIS STYLE
// =============================================
const DashboardPage = ({ user, setCurrentPage, setSelectedCampaignId }) => {
  const [stats, setStats] = useState({ totalReceivable: 0, totalExpenses: 0, pendingCount: 0 });
  const [campaigns, setCampaigns] = useState([]);
  const [pendingCampaigns, setPendingCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [campaignsData, pendingData] = await Promise.all([
          api('campaigns?limit=10'),
          api('campaigns/pending')
        ]);
        
        setCampaigns(campaignsData.campaigns || []);
        setPendingCampaigns(pendingData.campaigns || []);
        
        const allCampaigns = campaignsData.campaigns || [];
        const totalReceivable = allCampaigns.reduce((sum, c) => sum + (c.total_receivable || 0), 0);
        const totalExpenses = allCampaigns.reduce((sum, c) => {
          const costHeads = c.cost_heads || [];
          return sum + costHeads.reduce((s, ch) => s + (ch.budgeted_amount || 0), 0);
        }, 0);
        
        setStats({
          totalReceivable,
          totalExpenses,
          pendingCount: pendingData.campaigns?.length || 0
        });
      } catch (err) {
        console.error('Failed to fetch dashboard data:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleViewCampaign = (id) => {
    setSelectedCampaignId(id);
    setCurrentPage('campaign-detail');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-[#22c55e]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StatCard
          title="Total Receivable"
          value={formatINR(stats.totalReceivable)}
          change="12%"
          changeType="positive"
          icon={Wallet}
          variant="green"
        />
        <StatCard
          title="Total Expenses"
          value={formatINR(stats.totalExpenses)}
          change="17%"
          changeType="positive"
          icon={CreditCard}
          variant="teal"
        />
        <StatCard
          title="Pending Approvals"
          value={stats.pendingCount.toString()}
          change={stats.pendingCount > 0 ? `${stats.pendingCount} awaiting` : '0'}
          changeType={stats.pendingCount > 0 ? 'negative' : 'positive'}
          icon={Clock}
          variant="orange"
        />
      </div>

      {/* Pending Approvals Section */}
      {['ceo', 'admin'].includes(user.role) && pendingCampaigns.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-amber-100 rounded-lg flex items-center justify-center">
                <Clock className="w-4 h-4 text-amber-600" />
              </div>
              <h2 className="font-semibold text-slate-900">Pending Approvals</h2>
              <span className="bg-amber-100 text-amber-700 text-xs font-medium px-2 py-0.5 rounded-full">
                {pendingCampaigns.length}
              </span>
            </div>
            <Button variant="ghost" size="icon" className="text-slate-400">
              <MoreHorizontal className="w-5 h-5" />
            </Button>
          </div>
          <div className="divide-y divide-slate-100">
            {pendingCampaigns.slice(0, 5).map((campaign) => (
              <div
                key={campaign.id}
                onClick={() => handleViewCampaign(campaign.id)}
                className="p-4 hover:bg-slate-50 cursor-pointer transition-colors flex items-center justify-between"
              >
                <div className="flex items-center gap-4">
                  <Avatar className="h-10 w-10 bg-slate-100">
                    <AvatarFallback className="bg-slate-100 text-slate-600 font-medium">
                      {campaign.brand_name?.charAt(0)?.toUpperCase() || 'C'}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="font-medium text-slate-900">{campaign.brand_name}</p>
                    <p className="text-sm text-slate-500">{campaign.campaign_title || 'Campaign'}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-semibold font-mono text-slate-900">{formatINR(campaign.invoice_amount)}</p>
                  <StatusBadge status={campaign.approval_status} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Campaigns */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center">
              <FileText className="w-4 h-4 text-emerald-600" />
            </div>
            <h2 className="font-semibold text-slate-900">Recent Campaigns</h2>
          </div>
          <Button variant="ghost" size="icon" className="text-slate-400">
            <MoreHorizontal className="w-5 h-5" />
          </Button>
        </div>
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50 hover:bg-slate-50">
              <TableHead className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Brand</TableHead>
              <TableHead className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Value</TableHead>
              <TableHead className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Date</TableHead>
              <TableHead className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {campaigns.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="text-center py-12">
                  <FileText className="w-12 h-12 mx-auto mb-3 text-slate-300" />
                  <p className="text-slate-500 font-medium">No campaigns yet</p>
                  <Button onClick={() => setCurrentPage('upload')} className="mt-4 bg-[#22c55e] hover:bg-[#16a34a] text-white">
                    Upload First Campaign
                  </Button>
                </TableCell>
              </TableRow>
            ) : (
              campaigns.slice(0, 5).map((campaign) => (
                <TableRow key={campaign.id} onClick={() => handleViewCampaign(campaign.id)} className="cursor-pointer hover:bg-slate-50">
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar className="h-9 w-9 bg-slate-100">
                        <AvatarFallback className="bg-slate-100 text-slate-600 text-sm font-medium">
                          {campaign.brand_name?.charAt(0)?.toUpperCase() || 'C'}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-medium text-slate-900">{campaign.brand_name}</p>
                        <p className="text-xs text-slate-500">{campaign.bd_owner || 'Not assigned'}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="font-mono font-semibold text-slate-900">{formatINR(campaign.invoice_amount)}</TableCell>
                  <TableCell className="text-slate-500">{formatDate(campaign.created_at)}</TableCell>
                  <TableCell><StatusBadge status={campaign.approval_status} /></TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        {campaigns.length > 5 && (
          <div className="p-4 border-t border-slate-100 text-center">
            <Button variant="ghost" onClick={() => setCurrentPage('campaigns')} className="text-[#22c55e] hover:text-[#16a34a] hover:bg-green-50">
              See all campaigns <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

// =============================================
// UPLOAD PAGE - FISCALIS STYLE
// =============================================
const UploadPage = ({ user, setCurrentPage }) => {
  const [state, setState] = useState('idle');
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [parsedData, setParsedData] = useState(null);
  const [warnings, setWarnings] = useState([]);
  const [currentStep, setCurrentStep] = useState(0);

  const steps = ['Upload', 'Reading', 'Parsing', 'Saving', 'Done'];

  const handleFileSelect = async (e) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;
    
    if (!selectedFile.name.endsWith('.xlsx') && !selectedFile.name.endsWith('.xls')) {
      setError('Please upload an Excel file (.xlsx or .xls)');
      return;
    }
    
    setFile(selectedFile);
    setError('');
    setState('uploading');
    setCurrentStep(1);
    
    const formData = new FormData();
    formData.append('file', selectedFile);
    
    try {
      setCurrentStep(2);
      const response = await api('upload', { method: 'POST', body: formData });
      
      if (response.warnings?.length > 0) {
        setWarnings(response.warnings);
      }
      
      setParsedData(response.campaign);
      setState('preview');
      setCurrentStep(3);
    } catch (err) {
      setError(err.message);
      setState('error');
    }
  };

  const handleConfirm = async () => {
    setState('saving');
    setCurrentStep(4);
    
    setTimeout(() => {
      setState('success');
      toast.success('Campaign uploaded successfully!');
    }, 1000);
  };

  const handleReset = () => {
    setState('idle');
    setFile(null);
    setError('');
    setParsedData(null);
    setWarnings([]);
    setCurrentStep(0);
  };

  return (
    <div className="max-w-3xl mx-auto">
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
        {/* Step Progress */}
        <div className="p-6 border-b border-slate-100">
          <div className="flex items-center justify-between">
            {steps.map((step, index) => (
              <div key={step} className="flex items-center">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                  index < currentStep ? 'bg-[#22c55e] text-white' :
                  index === currentStep ? 'bg-[#22c55e] text-white' :
                  'bg-slate-100 text-slate-400'
                }`}>
                  {index < currentStep ? <Check className="w-4 h-4" /> : index + 1}
                </div>
                {index < steps.length - 1 && (
                  <div className={`w-16 h-0.5 mx-2 ${index < currentStep ? 'bg-[#22c55e]' : 'bg-slate-200'}`} />
                )}
              </div>
            ))}
          </div>
          <div className="flex justify-between mt-2">
            {steps.map((step, index) => (
              <span key={step} className={`text-xs font-medium ${index <= currentStep ? 'text-slate-900' : 'text-slate-400'}`}>
                {step}
              </span>
            ))}
          </div>
        </div>

        <div className="p-6">
          {state === 'idle' && (
            <label className="upload-zone flex flex-col items-center justify-center p-12 cursor-pointer">
              <input type="file" accept=".xlsx,.xls" onChange={handleFileSelect} className="hidden" />
              <div className="w-16 h-16 bg-green-100 rounded-2xl flex items-center justify-center mb-4">
                <FileSpreadsheet className="w-8 h-8 text-[#22c55e]" />
              </div>
              <p className="text-lg font-semibold text-slate-900 mb-1">Drop your Excel file here</p>
              <p className="text-sm text-slate-500 mb-4">or click to browse</p>
              <Button className="bg-[#22c55e] hover:bg-[#16a34a] text-white">
                <Upload className="w-4 h-4 mr-2" />
                Select File
              </Button>
            </label>
          )}

          {state === 'uploading' && (
            <div className="text-center py-12">
              <Loader2 className="w-12 h-12 animate-spin text-[#22c55e] mx-auto mb-4" />
              <p className="text-lg font-semibold text-slate-900">Processing your file...</p>
              <p className="text-sm text-slate-500 mt-1">This may take a moment</p>
            </div>
          )}

          {state === 'error' && (
            <div className="text-center py-12">
              <div className="w-16 h-16 bg-red-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <XCircle className="w-8 h-8 text-red-500" />
              </div>
              <p className="text-lg font-semibold text-slate-900 mb-2">Upload Failed</p>
              <p className="text-sm text-red-600 mb-4">{error}</p>
              <Button onClick={handleReset} className="bg-[#22c55e] hover:bg-[#16a34a] text-white">
                Try Again
              </Button>
            </div>
          )}

          {state === 'preview' && parsedData && (
            <div className="space-y-6">
              {warnings.length > 0 && (
                <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
                  <div className="flex items-center gap-2 text-amber-700 font-medium mb-2">
                    <AlertTriangle className="w-4 h-4" />
                    Warnings
                  </div>
                  <ul className="text-sm text-amber-600 space-y-1">
                    {warnings.map((w, i) => (
                      <li key={i}>• {w}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-slate-700 font-medium">Brand Name</Label>
                  <Input value={parsedData.brand_name || ''} readOnly className="bg-slate-50 border-slate-200 text-slate-900" />
                </div>
                <div className="space-y-2">
                  <Label className="text-slate-700 font-medium">BD Owner</Label>
                  <Input value={parsedData.bd_owner || ''} readOnly className="bg-slate-50 border-slate-200 text-slate-900" />
                </div>
                <div className="space-y-2">
                  <Label className="text-slate-700 font-medium">Invoice Amount</Label>
                  <Input value={formatINR(parsedData.invoice_amount)} readOnly className="bg-slate-50 border-slate-200 text-slate-900 font-mono" />
                </div>
                <div className="space-y-2">
                  <Label className="text-slate-700 font-medium">Total Receivable</Label>
                  <Input value={formatINR(parsedData.total_receivable)} readOnly className="bg-slate-50 border-slate-200 text-slate-900 font-mono" />
                </div>
              </div>

              {parsedData.cost_heads?.length > 0 && (
                <div>
                  <Label className="text-slate-700 font-medium mb-3 block">Cost Heads ({parsedData.cost_heads.length})</Label>
                  <div className="border border-slate-200 rounded-lg overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-slate-50">
                          <TableHead className="text-xs font-semibold text-slate-500 uppercase">Name</TableHead>
                          <TableHead className="text-xs font-semibold text-slate-500 uppercase">Category</TableHead>
                          <TableHead className="text-xs font-semibold text-slate-500 uppercase text-right">Amount</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {parsedData.cost_heads.slice(0, 5).map((ch, i) => (
                          <TableRow key={i}>
                            <TableCell className="text-slate-900">{ch.name}</TableCell>
                            <TableCell className="text-slate-500 capitalize">{ch.category}</TableCell>
                            <TableCell className="text-right font-mono text-slate-900">{formatINR(ch.budgeted_amount)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              )}

              <div className="flex gap-3 pt-4">
                <Button variant="outline" onClick={handleReset} className="flex-1 border-slate-200 text-slate-700 hover:bg-slate-50">
                  Cancel
                </Button>
                <Button onClick={handleConfirm} className="flex-1 bg-[#22c55e] hover:bg-[#16a34a] text-white">
                  <Check className="w-4 h-4 mr-2" />
                  Confirm Upload
                </Button>
              </div>
            </div>
          )}

          {state === 'saving' && (
            <div className="text-center py-12">
              <Loader2 className="w-12 h-12 animate-spin text-[#22c55e] mx-auto mb-4" />
              <p className="text-lg font-semibold text-slate-900">Saving campaign...</p>
            </div>
          )}

          {state === 'success' && (
            <div className="text-center py-12">
              <div className="w-16 h-16 bg-green-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <CheckCircle2 className="w-8 h-8 text-[#22c55e]" />
              </div>
              <p className="text-lg font-semibold text-slate-900 mb-2">Upload Successful!</p>
              <p className="text-sm text-slate-500 mb-6">Your campaign has been submitted for approval</p>
              <div className="flex gap-3 justify-center">
                <Button variant="outline" onClick={handleReset} className="border-slate-200 text-slate-700">
                  Upload Another
                </Button>
                <Button onClick={() => setCurrentPage('campaigns')} className="bg-[#22c55e] hover:bg-[#16a34a] text-white">
                  View Campaigns
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// =============================================
// CAMPAIGNS PAGE - FISCALIS STYLE
// =============================================
const CampaignsPage = ({ user, setCurrentPage, setSelectedCampaignId }) => {
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [bdOwnerFilter, setBdOwnerFilter] = useState('all');
  const [bdOwners, setBdOwners] = useState([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [campaignsData, ownersData] = await Promise.all([
          api('campaigns'),
          api('bd-owners')
        ]);
        setCampaigns(campaignsData.campaigns || []);
        setBdOwners(ownersData.bdOwners || []);
      } catch (err) {
        console.error('Failed to fetch campaigns:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const filteredCampaigns = campaigns.filter(c => {
    if (statusFilter !== 'all' && c.approval_status !== statusFilter) return false;
    if (bdOwnerFilter !== 'all' && c.bd_owner !== bdOwnerFilter) return false;
    return true;
  });

  const handleViewCampaign = (id) => {
    setSelectedCampaignId(id);
    setCurrentPage('campaign-detail');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-[#22c55e]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="flex gap-4">
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-48 bg-white border-slate-200 text-slate-700">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent className="bg-white border-slate-200">
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="pending_approval">Pending</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
          </SelectContent>
        </Select>
        
        <Select value={bdOwnerFilter} onValueChange={setBdOwnerFilter}>
          <SelectTrigger className="w-48 bg-white border-slate-200 text-slate-700">
            <SelectValue placeholder="Filter by BD Owner" />
          </SelectTrigger>
          <SelectContent className="bg-white border-slate-200">
            <SelectItem value="all">All BD Owners</SelectItem>
            {bdOwners.map((owner) => (
              <SelectItem key={owner} value={owner}>{owner}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Campaigns Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center">
              <FileText className="w-4 h-4 text-emerald-600" />
            </div>
            <h2 className="font-semibold text-slate-900">All Campaigns</h2>
            <span className="bg-slate-100 text-slate-600 text-xs font-medium px-2 py-0.5 rounded-full">
              {filteredCampaigns.length}
            </span>
          </div>
          <Button variant="ghost" size="icon" className="text-slate-400">
            <MoreHorizontal className="w-5 h-5" />
          </Button>
        </div>
        
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50 hover:bg-slate-50">
              <TableHead className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Brand</TableHead>
              <TableHead className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Campaign Code</TableHead>
              <TableHead className="text-xs font-semibold text-slate-500 uppercase tracking-wider">BD Owner</TableHead>
              <TableHead className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Value</TableHead>
              <TableHead className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Date</TableHead>
              <TableHead className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredCampaigns.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-12">
                  <FileText className="w-12 h-12 mx-auto mb-3 text-slate-300" />
                  <p className="text-slate-500 font-medium">No campaigns found</p>
                </TableCell>
              </TableRow>
            ) : (
              filteredCampaigns.map((campaign) => (
                <TableRow key={campaign.id} onClick={() => handleViewCampaign(campaign.id)} className="cursor-pointer hover:bg-slate-50">
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar className="h-9 w-9 bg-slate-100">
                        <AvatarFallback className="bg-slate-100 text-slate-600 text-sm font-medium">
                          {campaign.brand_name?.charAt(0)?.toUpperCase() || 'C'}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-medium text-slate-900">{campaign.brand_name}</p>
                        <p className="text-xs text-slate-500">{campaign.campaign_title || 'Campaign'}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    {campaign.campaign_code ? (
                      <span className="font-mono text-sm bg-green-100 text-green-700 px-2 py-1 rounded">
                        {campaign.campaign_code}
                      </span>
                    ) : (
                      <span className="text-slate-400">-</span>
                    )}
                  </TableCell>
                  <TableCell className="text-slate-600">{campaign.bd_owner || '-'}</TableCell>
                  <TableCell className="font-mono font-semibold text-slate-900">{formatINR(campaign.invoice_amount)}</TableCell>
                  <TableCell className="text-slate-500">{formatDate(campaign.created_at)}</TableCell>
                  <TableCell><StatusBadge status={campaign.approval_status} /></TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
};

// =============================================
// CAMPAIGN DETAIL PAGE - FISCALIS STYLE
// =============================================
const CampaignDetailPage = ({ user, campaignId, setCurrentPage }) => {
  const [campaign, setCampaign] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  useEffect(() => {
    const fetchCampaign = async () => {
      try {
        const data = await api(`campaigns/${campaignId}`);
        setCampaign(data.campaign);
      } catch (err) {
        console.error('Failed to fetch campaign:', err);
        toast.error('Failed to load campaign');
      } finally {
        setLoading(false);
      }
    };
    fetchCampaign();
  }, [campaignId]);

  const handleApprove = async () => {
    setActionLoading(true);
    try {
      const data = await api(`campaigns/${campaignId}/approve`, { method: 'POST' });
      setCampaign(data.campaign);
      toast.success('Campaign approved!');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    if (!rejectReason.trim()) {
      toast.error('Please provide a rejection reason');
      return;
    }
    setActionLoading(true);
    try {
      const data = await api(`campaigns/${campaignId}/reject`, { 
        method: 'POST', 
        body: { reason: rejectReason }
      });
      setCampaign(data.campaign);
      setRejectModalOpen(false);
      toast.success('Campaign rejected');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-[#22c55e]" />
      </div>
    );
  }

  if (!campaign) {
    return (
      <div className="text-center py-20">
        <XCircle className="w-12 h-12 mx-auto mb-3 text-slate-300" />
        <p className="text-slate-500 font-medium">Campaign not found</p>
        <Button onClick={() => setCurrentPage('campaigns')} className="mt-4 bg-[#22c55e] hover:bg-[#16a34a] text-white">
          Back to Campaigns
        </Button>
      </div>
    );
  }

  const costHeads = campaign.cost_heads || [];
  const totalBudget = costHeads.reduce((sum, ch) => sum + (ch.budgeted_amount || 0), 0);

  return (
    <div className="space-y-6">
      {/* Back Button */}
      <Button variant="ghost" onClick={() => setCurrentPage('campaigns')} className="text-slate-600 hover:text-slate-900 -ml-2">
        <ChevronDown className="w-4 h-4 mr-1 rotate-90" />
        Back to Campaigns
      </Button>

      {/* Header */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-4">
            <Avatar className="h-14 w-14 bg-slate-100">
              <AvatarFallback className="bg-slate-100 text-slate-600 text-xl font-semibold">
                {campaign.brand_name?.charAt(0)?.toUpperCase() || 'C'}
              </AvatarFallback>
            </Avatar>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">{campaign.brand_name}</h1>
              <div className="flex items-center gap-3 mt-2">
                {campaign.campaign_code && (
                  <span className="font-mono text-sm bg-green-100 text-green-700 px-3 py-1 rounded-lg font-medium">
                    {campaign.campaign_code}
                  </span>
                )}
                <StatusBadge status={campaign.approval_status} />
                {campaign.bd_owner && (
                  <span className="text-sm text-slate-500 flex items-center gap-1">
                    <User className="w-4 h-4" />
                    {campaign.bd_owner}
                  </span>
                )}
              </div>
            </div>
          </div>
          
          {['ceo', 'admin'].includes(user.role) && campaign.approval_status === 'pending_approval' && (
            <div className="flex gap-3">
              <Button 
                onClick={() => setRejectModalOpen(true)} 
                variant="outline" 
                className="border-red-200 text-red-600 hover:bg-red-50"
                disabled={actionLoading}
              >
                <X className="w-4 h-4 mr-2" />
                Reject
              </Button>
              <Button 
                onClick={handleApprove} 
                className="bg-[#22c55e] hover:bg-[#16a34a] text-white"
                disabled={actionLoading}
              >
                {actionLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Check className="w-4 h-4 mr-2" />}
                Approve
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Financial Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <h3 className="text-sm font-medium text-slate-500 mb-3">Invoice Details</h3>
          <div className="space-y-3">
            <div className="flex justify-between">
              <span className="text-slate-600">Invoice Amount</span>
              <span className="font-mono font-semibold text-slate-900">{formatINR(campaign.invoice_amount)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">GST ({campaign.gst_rate || 18}%)</span>
              <span className="font-mono text-slate-900">{formatINR(campaign.gst_amount)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">TDS ({campaign.tds_rate || 10}%)</span>
              <span className="font-mono text-red-600">-{formatINR(campaign.tds_amount)}</span>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <h3 className="text-sm font-medium text-slate-500 mb-3">Receivables</h3>
          <div className="space-y-3">
            <div className="flex justify-between">
              <span className="text-slate-600">Total Receivable</span>
              <span className="font-mono font-semibold text-[#22c55e]">{formatINR(campaign.total_receivable)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Received</span>
              <span className="font-mono text-slate-900">{formatINR(0)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Outstanding</span>
              <span className="font-mono text-amber-600">{formatINR(campaign.total_receivable)}</span>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <h3 className="text-sm font-medium text-slate-500 mb-3">Budget Summary</h3>
          <div className="space-y-3">
            <div className="flex justify-between">
              <span className="text-slate-600">Total Budget</span>
              <span className="font-mono font-semibold text-slate-900">{formatINR(totalBudget)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Actual Spend</span>
              <span className="font-mono text-slate-900">{formatINR(0)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Margin</span>
              <span className="font-mono text-[#22c55e]">
                {campaign.invoice_amount ? ((campaign.invoice_amount - totalBudget) / campaign.invoice_amount * 100).toFixed(1) : 0}%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Cost Heads */}
      {costHeads.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-violet-100 rounded-lg flex items-center justify-center">
                <PieChart className="w-4 h-4 text-violet-600" />
              </div>
              <h2 className="font-semibold text-slate-900">Cost Heads</h2>
              <span className="bg-slate-100 text-slate-600 text-xs font-medium px-2 py-0.5 rounded-full">
                {costHeads.length}
              </span>
            </div>
          </div>
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50 hover:bg-slate-50">
                <TableHead className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Name</TableHead>
                <TableHead className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Category</TableHead>
                <TableHead className="text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Budget</TableHead>
                <TableHead className="text-xs font-semibold text-slate-500 uppercase tracking-wider w-48">Progress</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {costHeads.map((ch, index) => {
                const percentage = totalBudget > 0 ? (ch.budgeted_amount / totalBudget * 100) : 0;
                return (
                  <TableRow key={index}>
                    <TableCell className="font-medium text-slate-900">{ch.name}</TableCell>
                    <TableCell className="text-slate-500 capitalize">{ch.category}</TableCell>
                    <TableCell className="text-right font-mono text-slate-900">{formatINR(ch.budgeted_amount)}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="flex-1 progress-bar-track">
                          <div className="progress-bar-fill bg-[#22c55e]" style={{ width: `${percentage}%` }} />
                        </div>
                        <span className="text-xs text-slate-500 w-10">{percentage.toFixed(0)}%</span>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Reject Modal */}
      <Dialog open={rejectModalOpen} onOpenChange={setRejectModalOpen}>
        <DialogContent className="bg-white border-slate-200">
          <DialogHeader>
            <DialogTitle className="text-slate-900">Reject Campaign</DialogTitle>
            <DialogDescription className="text-slate-500">
              Please provide a reason for rejecting this campaign.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            placeholder="Enter rejection reason..."
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            className="bg-white border-slate-200 text-slate-900"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectModalOpen(false)} className="border-slate-200">
              Cancel
            </Button>
            <Button onClick={handleReject} className="bg-red-600 hover:bg-red-700 text-white" disabled={actionLoading}>
              {actionLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
              Reject Campaign
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

// =============================================
// USERS PAGE - FISCALIS STYLE
// =============================================
const UsersPage = ({ user }) => {
  const [users, setUsers] = useState([]);
  const [pendingUsers, setPendingUsers] = useState([]);
  const [rejectedUsers, setRejectedUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState(null);
  const [newUser, setNewUser] = useState({ name: '', email: '', password: '', role: '' });
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [actionLoading, setActionLoading] = useState({});

  const fetchUsers = useCallback(async () => {
    try {
      const data = await api('admin/users');
      const allUsers = data.users || [];
      setUsers(allUsers.filter(u => u.status === 'approved'));
      setPendingUsers(allUsers.filter(u => u.status === 'pending_approval'));
      setRejectedUsers(allUsers.filter(u => u.status === 'rejected'));
    } catch (err) {
      console.error('Failed to fetch users:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  const handleCreateUser = async () => {
    if (!newUser.name || !newUser.email || !newUser.password || !newUser.role) {
      toast.error('All fields are required');
      return;
    }
    setCreating(true);
    try {
      await api('admin/users', { method: 'POST', body: newUser });
      toast.success('User created successfully');
      setCreateModalOpen(false);
      setNewUser({ name: '', email: '', password: '', role: '' });
      fetchUsers();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCreating(false);
    }
  };

  const handleApproveUser = async (userId) => {
    setActionLoading(prev => ({ ...prev, [userId]: true }));
    try {
      await api(`admin/users/${userId}/approve`, { method: 'POST' });
      toast.success('User approved');
      fetchUsers();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setActionLoading(prev => ({ ...prev, [userId]: false }));
    }
  };

  const handleRejectUser = async (userId) => {
    setActionLoading(prev => ({ ...prev, [userId]: true }));
    try {
      await api(`admin/users/${userId}/reject`, { method: 'POST', body: { reason: 'Rejected by admin' } });
      toast.success('User rejected');
      fetchUsers();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setActionLoading(prev => ({ ...prev, [userId]: false }));
    }
  };

  const openDeleteModal = (u) => {
    setUserToDelete(u);
    setDeleteModalOpen(true);
  };

  const handleDeleteUser = async () => {
    if (!userToDelete) return;
    setDeleting(true);
    try {
      await api(`admin/users/${userToDelete.id}`, { method: 'DELETE' });
      toast.success('User deleted');
      setDeleteModalOpen(false);
      setUserToDelete(null);
      fetchUsers();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-[#22c55e]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-900">User Management</h1>
        <Button onClick={() => setCreateModalOpen(true)} className="bg-[#22c55e] hover:bg-[#16a34a] text-white">
          <Users className="w-4 h-4 mr-2" />
          Create User
        </Button>
      </div>

      {/* Pending Approvals */}
      {pendingUsers.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
          <div className="p-5 border-b border-slate-100 flex items-center gap-3">
            <div className="w-8 h-8 bg-amber-100 rounded-lg flex items-center justify-center">
              <Clock className="w-4 h-4 text-amber-600" />
            </div>
            <h2 className="font-semibold text-slate-900">Pending Approvals</h2>
            <span className="bg-amber-100 text-amber-700 text-xs font-medium px-2 py-0.5 rounded-full">
              {pendingUsers.length}
            </span>
          </div>
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50 hover:bg-slate-50">
                <TableHead className="text-xs font-semibold text-slate-500 uppercase">Name</TableHead>
                <TableHead className="text-xs font-semibold text-slate-500 uppercase">Email</TableHead>
                <TableHead className="text-xs font-semibold text-slate-500 uppercase">Role</TableHead>
                <TableHead className="text-xs font-semibold text-slate-500 uppercase text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pendingUsers.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="font-medium text-slate-900">{u.name}</TableCell>
                  <TableCell className="text-slate-500">{u.email}</TableCell>
                  <TableCell><UserRoleBadge role={u.role} /></TableCell>
                  <TableCell className="text-right">
                    <div className="flex gap-2 justify-end">
                      <Button
                        size="sm"
                        className="bg-[#22c55e] hover:bg-[#16a34a] text-white"
                        onClick={() => handleApproveUser(u.id)}
                        disabled={actionLoading[u.id]}
                      >
                        {actionLoading[u.id] ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-red-200 text-red-600 hover:bg-red-50"
                        onClick={() => handleRejectUser(u.id)}
                        disabled={actionLoading[u.id]}
                      >
                        <X className="w-3 h-3" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Active Users */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
        <div className="p-5 border-b border-slate-100 flex items-center gap-3">
          <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center">
            <Users className="w-4 h-4 text-emerald-600" />
          </div>
          <h2 className="font-semibold text-slate-900">Active Users</h2>
          <span className="bg-emerald-100 text-emerald-700 text-xs font-medium px-2 py-0.5 rounded-full">
            {users.length}
          </span>
        </div>
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50 hover:bg-slate-50">
              <TableHead className="text-xs font-semibold text-slate-500 uppercase">Name</TableHead>
              <TableHead className="text-xs font-semibold text-slate-500 uppercase">Email</TableHead>
              <TableHead className="text-xs font-semibold text-slate-500 uppercase">Role</TableHead>
              <TableHead className="text-xs font-semibold text-slate-500 uppercase">Status</TableHead>
              <TableHead className="text-xs font-semibold text-slate-500 uppercase text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-12">
                  <Users className="w-12 h-12 mx-auto mb-3 text-slate-300" />
                  <p className="text-slate-500 font-medium">No active users</p>
                </TableCell>
              </TableRow>
            ) : (
              users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="font-medium text-slate-900">{u.name}</TableCell>
                  <TableCell className="text-slate-500">{u.email}</TableCell>
                  <TableCell><UserRoleBadge role={u.role} /></TableCell>
                  <TableCell><StatusBadge status="approved" /></TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-red-500 hover:text-red-700 hover:bg-red-50"
                      onClick={() => openDeleteModal(u)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Rejected Users */}
      {rejectedUsers.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
          <div className="p-5 border-b border-slate-100 flex items-center gap-3">
            <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center">
              <XCircle className="w-4 h-4 text-red-600" />
            </div>
            <h2 className="font-semibold text-slate-900">Rejected Users</h2>
            <span className="bg-red-100 text-red-700 text-xs font-medium px-2 py-0.5 rounded-full">
              {rejectedUsers.length}
            </span>
          </div>
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50 hover:bg-slate-50">
                <TableHead className="text-xs font-semibold text-slate-500 uppercase">Name</TableHead>
                <TableHead className="text-xs font-semibold text-slate-500 uppercase">Email</TableHead>
                <TableHead className="text-xs font-semibold text-slate-500 uppercase">Role</TableHead>
                <TableHead className="text-xs font-semibold text-slate-500 uppercase">Rejected Date</TableHead>
                <TableHead className="text-xs font-semibold text-slate-500 uppercase text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rejectedUsers.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="font-medium text-slate-900">{u.name}</TableCell>
                  <TableCell className="text-slate-500">{u.email}</TableCell>
                  <TableCell><UserRoleBadge role={u.role} /></TableCell>
                  <TableCell className="text-slate-500">{formatDate(u.rejected_at)}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-red-500 hover:text-red-700 hover:bg-red-50"
                      onClick={() => openDeleteModal(u)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Create User Modal */}
      <Dialog open={createModalOpen} onOpenChange={setCreateModalOpen}>
        <DialogContent className="bg-white border-slate-200">
          <DialogHeader>
            <DialogTitle className="text-slate-900">Create New User</DialogTitle>
            <DialogDescription className="text-slate-500">
              Add a new user to the system. They will be auto-approved.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label className="text-slate-700">Full Name</Label>
              <Input
                value={newUser.name}
                onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                className="bg-white border-slate-200 text-slate-900"
                placeholder="Enter full name"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-slate-700">Email</Label>
              <Input
                type="email"
                value={newUser.email}
                onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                className="bg-white border-slate-200 text-slate-900"
                placeholder="user@company.com"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-slate-700">Role</Label>
              <Select value={newUser.role} onValueChange={(value) => setNewUser({ ...newUser, role: value })}>
                <SelectTrigger className="bg-white border-slate-200 text-slate-900">
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent className="bg-white border-slate-200">
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="sales_manager">Sales Manager</SelectItem>
                  <SelectItem value="sales_team">Sales Team</SelectItem>
                  <SelectItem value="bd_team">BD Team</SelectItem>
                  <SelectItem value="finance">Finance</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-slate-700">Password</Label>
              <Input
                type="password"
                value={newUser.password}
                onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                className="bg-white border-slate-200 text-slate-900"
                placeholder="Minimum 8 characters"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateModalOpen(false)} className="border-slate-200">
              Cancel
            </Button>
            <Button onClick={handleCreateUser} className="bg-[#22c55e] hover:bg-[#16a34a] text-white" disabled={creating}>
              {creating ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
              Create User
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Modal */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="bg-white border-slate-200">
          <DialogHeader>
            <DialogTitle className="text-slate-900">Delete User</DialogTitle>
            <DialogDescription className="text-slate-500">
              Are you sure you want to delete <strong>{userToDelete?.name}</strong> ({userToDelete?.email})?
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteModalOpen(false)} className="border-slate-200">
              Cancel
            </Button>
            <Button onClick={handleDeleteUser} className="bg-red-600 hover:bg-red-700 text-white" disabled={deleting}>
              {deleting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Trash2 className="w-4 h-4 mr-2" />}
              Delete User
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

// =============================================
// MAIN APP COMPONENT - UNCHANGED LOGIC
// =============================================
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
    
    if (reason === 'session_expired') setSessionExpired(true);
    
    if (hash && hash.includes('access_token') && hash.includes('type=recovery')) {
      const hashParams = new URLSearchParams(hash.substring(1));
      const accessToken = hashParams.get('access_token');
      if (accessToken) { setResetPasswordToken(accessToken); setLoading(false); return; }
    }
    
    if (page === 'login') { setLoading(false); return; }
    if (page === 'register') { setShowRegister(true); setLoading(false); return; }
    if (page === 'forgot-password') { setShowForgotPassword(true); setLoading(false); return; }
    
    const token = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');
    
    if (token && storedUser) {
      try { setUser(JSON.parse(storedUser)); } 
      catch (e) { localStorage.removeItem('token'); localStorage.removeItem('user'); }
    }
    
    setLoading(false);
  }, []);

  useEffect(() => {
    const seedUsers = async () => {
      try { await fetch('/api/auth/seed', { method: 'POST' }); } catch (e) {}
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
      <div className="min-h-screen flex items-center justify-center bg-[#f8fafb]">
        <Loader2 className="w-8 h-8 animate-spin text-[#22c55e]" />
      </div>
    );
  }

  if (resetPasswordToken) return <ResetPasswordPage onShowLogin={handleShowLogin} accessToken={resetPasswordToken} />;
  
  if (!user) {
    if (showForgotPassword) return <ForgotPasswordPage onShowLogin={handleShowLogin} />;
    if (showRegister) return <RegisterPage onShowLogin={handleShowLogin} />;
    return <LoginPage onLogin={handleLogin} sessionExpired={sessionExpired} onShowRegister={() => setShowRegister(true)} onShowForgotPassword={() => setShowForgotPassword(true)} />;
  }

  const handleSetCurrentPage = (page) => {
    if (page === 'upload') setUploadKey(prev => prev + 1);
    setCurrentPage(page);
  };

  return (
    <AppLayout user={user} currentPage={currentPage} setCurrentPage={handleSetCurrentPage} onLogout={handleLogout}>
      {currentPage === 'dashboard' && <DashboardPage user={user} setCurrentPage={handleSetCurrentPage} setSelectedCampaignId={setSelectedCampaignId} />}
      {currentPage === 'upload' && <UploadPage key={`upload-${uploadKey}`} user={user} setCurrentPage={handleSetCurrentPage} />}
      {currentPage === 'campaigns' && <CampaignsPage user={user} setCurrentPage={handleSetCurrentPage} setSelectedCampaignId={setSelectedCampaignId} />}
      {currentPage === 'campaign-detail' && selectedCampaignId && <CampaignDetailPage user={user} campaignId={selectedCampaignId} setCurrentPage={handleSetCurrentPage} />}
      {currentPage === 'users' && ['ceo', 'admin'].includes(user.role) && <UsersPage user={user} />}
    </AppLayout>
  );
}
