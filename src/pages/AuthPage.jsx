import { ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiClient, extractApiError } from '../services/api';
import { SERVICE_AREAS } from '../utils/types';

export function AuthPage() {
  const {
    login,
    register: registerUser,
    adminSignup,
    adminLogin,
    bootstrapAdmin,
    startDemoSession,
  } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [statusInfo, setStatusInfo] = useState(null);
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loginForm = useForm({
    defaultValues: { email: '', password: '' },
  });

  const registerForm = useForm({
    defaultValues: {
      name: '',
      email: '',
      password: '',
      role: 'customer',
      phone: '',
      area: 'Gulberg',
    },
  });

  const adminSignupForm = useForm({
    defaultValues: {
      name: '',
      email: '',
      password: '',
      inviteCode: '',
    },
  });

  const adminLoginForm = useForm({
    defaultValues: { email: '', password: '' },
  });

  const bootstrapForm = useForm({
    defaultValues: { name: '', email: '', password: '' },
  });

  useEffect(() => {
    let active = true;
    apiClient
      .get('/auth/bootstrap-status')
      .then((res) => {
        if (active) setStatusInfo(res.data);
      })
      .catch(() => {
        // Ignore status check errors
      });
    return () => {
      active = false;
    };
  }, []);

  const redirectByRole = (role) => {
    if (role === 'admin') navigate('/admin');
    else if (role === 'provider') navigate('/provider');
    else navigate('/customer');
  };

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setServerError('');
  };

  const onLoginSubmit = async (values) => {
    setServerError('');
    setSubmitting(true);
    try {
      const loggedInUser = await login(values.email, values.password);
      if (!loggedInUser || !loggedInUser.role) {
        throw new Error('Sign in succeeded but user role was missing in response.');
      }
      redirectByRole(loggedInUser.role);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const onRegisterSubmit = async (values) => {
    setServerError('');
    setSubmitting(true);
    try {
      const registeredUser = await registerUser(values);
      if (!registeredUser || !registeredUser.role) {
        throw new Error('Account created but user role was missing in response.');
      }
      redirectByRole(registeredUser.role);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const onAdminSignupSubmit = async (values) => {
    setServerError('');
    setSubmitting(true);
    try {
      const adminUser = await adminSignup(values);
      if (!adminUser || adminUser.role !== 'admin') {
        throw new Error('Admin account created but admin role was missing in response.');
      }
      navigate('/admin');
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Admin signup failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const onAdminLoginSubmit = async (values) => {
    setServerError('');
    setSubmitting(true);
    try {
      const adminUser = await adminLogin(values.email, values.password);
      if (!adminUser || adminUser.role !== 'admin') {
        throw new Error('Admin sign in failed: account lacks administrator privileges.');
      }
      navigate('/admin');
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Unable to sign in as admin.');
    } finally {
      setSubmitting(false);
    }
  };

  const onBootstrapAdminSubmit = async (values) => {
    setServerError('');
    setSubmitting(true);
    try {
      const adminUser = await bootstrapAdmin(values);
      if (!adminUser || !adminUser.role) {
        throw new Error('Admin account claimed but user role was missing in response.');
      }
      redirectByRole(adminUser.role);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Admin setup failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoSession = async (role) => {
    setServerError('');
    setSubmitting(true);
    try {
      const demoUser = await startDemoSession(role);
      if (!demoUser || !demoUser.role) {
        throw new Error('Demo session started but user role was missing in response.');
      }
      redirectByRole(demoUser.role);
    } catch (err) {
      setServerError(extractApiError(err) || 'Demo sign-in unavailable.');
    } finally {
      setSubmitting(false);
    }
  };

  const canShowFirstRunAdmin =
    statusInfo && !statusInfo.adminClaimed && !statusInfo.inviteCodeConfigured;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Auth Card */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`px-3.5 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`px-3.5 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => switchMode('admin-login')}
              className={`px-3.5 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'admin-login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Admin Login
            </button>
            <button
              type="button"
              onClick={() => switchMode('admin-signup')}
              className={`px-3.5 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'admin-signup' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Admin Signup
            </button>
            {canShowFirstRunAdmin && (
              <button
                type="button"
                onClick={() => switchMode('claim-admin')}
                className={`px-3.5 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'claim-admin'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-teal-700'
                }`}
              >
                First-Run Admin Setup
              </button>
            )}
          </div>

          {serverError && (
            <div className="mt-5 p-3.5 bg-rose-50 border border-rose-200 rounded-lg text-sm text-rose-800">
              {serverError}
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={loginForm.handleSubmit(onLoginSubmit)} className="mt-6 space-y-4">
              <div>
                <h1 className="text-xl font-bold text-slate-900">Sign in to Sahulat</h1>
                <p className="text-sm text-slate-600 mt-1">
                  Access your Customer or Service Provider workspace via JWT authentication.
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  {...loginForm.register('email', { required: 'Email is required' })}
                  placeholder="name@example.com"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
                {loginForm.formState.errors.email && (
                  <p className="text-xs text-rose-700 mt-1">
                    {loginForm.formState.errors.email.message}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Password
                </label>
                <input
                  type="password"
                  {...loginForm.register('password', { required: 'Password is required' })}
                  placeholder="Enter your password"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
                {loginForm.formState.errors.password && (
                  <p className="text-xs text-rose-700 mt-1">
                    {loginForm.formState.errors.password.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                {submitting ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={registerForm.handleSubmit(onRegisterSubmit)} className="mt-6 space-y-4">
              <div>
                <h1 className="text-xl font-bold text-slate-900">Create a Sahulat account</h1>
                <p className="text-sm text-slate-600 mt-1">
                  Register as a Customer or Service Provider. Customers receive PKR 15,000 simulated wallet credits.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    {...registerForm.register('name', {
                      required: 'Full name is required',
                      minLength: { value: 2, message: 'At least 2 characters' },
                    })}
                    placeholder="e.g. Hamza Khan"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  {registerForm.formState.errors.name && (
                    <p className="text-xs text-rose-700 mt-1">
                      {registerForm.formState.errors.name.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Account Role
                  </label>
                  <select
                    {...registerForm.register('role')}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    <option value="customer">Customer</option>
                    <option value="provider">Service Provider</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    {...registerForm.register('email', { required: 'Email is required' })}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  {registerForm.formState.errors.email && (
                    <p className="text-xs text-rose-700 mt-1">
                      {registerForm.formState.errors.email.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Password
                  </label>
                  <input
                    type="password"
                    {...registerForm.register('password', {
                      required: 'Password is required',
                      minLength: { value: 6, message: 'At least 6 characters' },
                    })}
                    placeholder="Minimum 6 characters"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  {registerForm.formState.errors.password && (
                    <p className="text-xs text-rose-700 mt-1">
                      {registerForm.formState.errors.password.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Phone Number
                  </label>
                  <input
                    type="text"
                    {...registerForm.register('phone')}
                    placeholder="0300-1234567"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Neighborhood / Area
                  </label>
                  <select
                    {...registerForm.register('area')}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    {SERVICE_AREAS.map((area) => (
                      <option key={area} value={area}>
                        {area}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                {submitting ? 'Creating account...' : 'Create Account'}
              </button>
            </form>
          )}

          {mode === 'admin-login' && (
            <form
              onSubmit={adminLoginForm.handleSubmit(onAdminLoginSubmit)}
              className="mt-6 space-y-4"
            >
              <div>
                <h1 className="text-xl font-bold text-slate-900">Administrator Sign In</h1>
                <p className="text-sm text-slate-600 mt-1">
                  Sign in with an Admin account to access the Sahulat Admin Dashboard.
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Admin Email Address
                </label>
                <input
                  type="email"
                  {...adminLoginForm.register('email', { required: 'Admin email is required' })}
                  placeholder="admin@example.com"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
                {adminLoginForm.formState.errors.email && (
                  <p className="text-xs text-rose-700 mt-1">
                    {adminLoginForm.formState.errors.email.message}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Password
                </label>
                <input
                  type="password"
                  {...adminLoginForm.register('password', { required: 'Password is required' })}
                  placeholder="Enter your admin password"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
                {adminLoginForm.formState.errors.password && (
                  <p className="text-xs text-rose-700 mt-1">
                    {adminLoginForm.formState.errors.password.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                {submitting ? 'Verifying Admin Access...' : 'Sign In to Admin Dashboard'}
              </button>

              <p className="text-xs text-slate-600 text-center">
                Need an administrator account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('admin-signup')}
                  className="font-semibold text-teal-700 hover:underline cursor-pointer"
                >
                  Use Admin Signup with an invite code
                </button>
              </p>
            </form>
          )}

          {mode === 'admin-signup' && (
            <form
              onSubmit={adminSignupForm.handleSubmit(onAdminSignupSubmit)}
              className="mt-6 space-y-4"
            >
              <div>
                <h1 className="text-xl font-bold text-slate-900">Admin Account Signup</h1>
                <p className="text-sm text-slate-600 mt-1">
                  Administrator registration requires a valid backend invite code.
                </p>
              </div>

              {statusInfo && !statusInfo.inviteCodeConfigured && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
                  Admin signup is currently unavailable because <span className="font-mono">ADMIN_INVITE_CODE</span> is not set on the backend server.
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  {...adminSignupForm.register('name', {
                    required: 'Full name is required',
                    minLength: { value: 2, message: 'At least 2 characters' },
                  })}
                  placeholder="e.g. Operations Administrator"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
                {adminSignupForm.formState.errors.name && (
                  <p className="text-xs text-rose-700 mt-1">
                    {adminSignupForm.formState.errors.name.message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Admin Email Address
                  </label>
                  <input
                    type="email"
                    {...adminSignupForm.register('email', { required: 'Email is required' })}
                    placeholder="admin@example.com"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                  {adminSignupForm.formState.errors.email && (
                    <p className="text-xs text-rose-700 mt-1">
                      {adminSignupForm.formState.errors.email.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Password
                  </label>
                  <input
                    type="password"
                    {...adminSignupForm.register('password', {
                      required: 'Password is required',
                      minLength: { value: 6, message: 'At least 6 characters' },
                    })}
                    placeholder="Minimum 6 characters"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                  {adminSignupForm.formState.errors.password && (
                    <p className="text-xs text-rose-700 mt-1">
                      {adminSignupForm.formState.errors.password.message}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Admin Invite Code
                </label>
                <input
                  type="password"
                  autoComplete="off"
                  {...adminSignupForm.register('inviteCode', {
                    required: 'Admin invite code is required',
                  })}
                  placeholder="Enter your administrator invite code"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
                {adminSignupForm.formState.errors.inviteCode && (
                  <p className="text-xs text-rose-700 mt-1">
                    {adminSignupForm.formState.errors.inviteCode.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                {submitting ? 'Validating Invite Code...' : 'Create Admin Account'}
              </button>

              <p className="text-xs text-slate-600 text-center">
                Already have an admin account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('admin-login')}
                  className="font-semibold text-teal-700 hover:underline cursor-pointer"
                >
                  Admin Login
                </button>
              </p>
            </form>
          )}

          {mode === 'claim-admin' && canShowFirstRunAdmin && (
            <form
              onSubmit={bootstrapForm.handleSubmit(onBootstrapAdminSubmit)}
              className="mt-6 space-y-4"
            >
              <div>
                <h1 className="text-xl font-bold text-slate-900">First-Run Admin Setup</h1>
                <p className="text-sm text-slate-600 mt-1">
                  No admin account exists yet and <span className="font-mono">ADMIN_INVITE_CODE</span> is unset. Create the initial Admin account now—this setup locks automatically after claiming.
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Administrator Name
                </label>
                <input
                  type="text"
                  {...bootstrapForm.register('name', { required: 'Name is required' })}
                  placeholder="e.g. Sahulat Operations Admin"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Admin Email
                </label>
                <input
                  type="email"
                  {...bootstrapForm.register('email', { required: 'Email is required' })}
                  placeholder="admin@sahulat.local"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Choose Admin Password
                </label>
                <input
                  type="password"
                  {...bootstrapForm.register('password', {
                    required: 'Password is required',
                    minLength: { value: 6, message: 'At least 6 characters' },
                  })}
                  placeholder="Minimum 6 characters"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                {submitting ? 'Claiming Admin Account...' : 'Claim Admin Account'}
              </button>
            </form>
          )}
        </div>

        {/* Right Quick-Test & Security Notes Panel */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-base font-semibold text-slate-900">Quick Evaluation Sessions</h2>
            <p className="text-sm text-slate-600 mt-1 leading-relaxed">
              Test the Customer booking &amp; wallet flow or the Verified Provider job alert workflow
              immediately using pre-seeded demo profiles.
            </p>

            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDemoSession('customer')}
                className="w-full py-2.5 px-4 text-sm font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors text-left flex items-center justify-between cursor-pointer"
              >
                <span>Continue as Demo Customer</span>
                <span className="text-xs font-normal text-teal-700">Zainab Tariq</span>
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDemoSession('provider')}
                className="w-full py-2.5 px-4 text-sm font-semibold text-slate-800 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors text-left flex items-center justify-between cursor-pointer"
              >
                <span>Continue as Demo Provider</span>
                <span className="text-xs font-normal text-slate-600">Tariq Mahmood (Verified)</span>
              </button>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-200 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Administrator Access
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => switchMode('admin-login')}
                  className="py-2 px-3 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  Admin Login
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('admin-signup')}
                  className="py-2 px-3 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                >
                  Admin Signup
                </button>
              </div>

              {canShowFirstRunAdmin && (
                <button
                  type="button"
                  onClick={() => switchMode('claim-admin')}
                  className="w-full py-2 px-3 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors text-left flex items-center justify-between cursor-pointer"
                >
                  <span>Claim First-Run Admin Access</span>
                  <span className="font-normal text-teal-700">One-time setup</span>
                </button>
              )}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <ShieldCheck className="w-4 h-4 text-teal-700" />
              <span>Security &amp; Session Architecture</span>
            </div>
            <ul className="mt-3 space-y-2 text-xs text-slate-600 leading-relaxed">
              <li>
                JWT Bearer tokens are held in React memory rather than localStorage and verified on
                every protected API endpoint.
              </li>
              <li>
                Passwords are salted and hashed with bcryptjs before storage.
              </li>
              <li>
                Storage mode:{' '}
                <span className="font-mono text-slate-800">
                  {statusInfo?.databaseMode || 'checking...'}
                </span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
