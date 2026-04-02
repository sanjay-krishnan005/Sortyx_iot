import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Card } from '../components/Card';
import { LogIn, Shield, User } from 'lucide-react';
import { Logo } from '../components/Logo';

export const Login: React.FC = () => {
  const { login, loginAsMock } = useAuth();
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setError(null);
    try {
      await login();
    } catch (error: any) {
      console.error("Login failed", error);
      if (error.code === 'auth/popup-closed-by-user') {
        setError("Login cancelled. Please try again.");
      } else {
        setError(error.message || "Login failed. Please check if popups are blocked.");
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleMockLogin = async (role: 'admin' | 'customer') => {
    setIsLoggingIn(true);
    setError(null);
    try {
      await loginAsMock(role);
    } catch (error: any) {
      console.error("Mock login failed", error);
      if (error.code === 'auth/admin-restricted-operation') {
        setError("Anonymous Auth is disabled. Please enable it in Firebase Console (Authentication > Sign-in method > Anonymous) to use preview roles.");
      } else {
        setError(error.message || "Mock login failed.");
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-brand-purple flex items-center justify-center p-6 relative overflow-hidden">
      {/* Decorative background elements */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-brand-primary/20 rounded-full blur-[120px]" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-brand-accent/20 rounded-full blur-[120px]" />

      <div className="max-w-md w-full space-y-8 relative z-10">
        <div className="text-center flex flex-col items-center">
          <Logo variant="full" className="mb-6 w-full max-w-xs h-20" />
          <p className="text-slate-400 mt-2">Smart Bin Monitoring System</p>
        </div>

        <Card className="border-none shadow-2xl bg-white/5 backdrop-blur-xl border border-white/10">
          <div className="space-y-6">
            <div className="text-center">
              <h2 className="text-xl font-semibold text-white">Welcome Back</h2>
              <p className="text-sm text-slate-400">Access your IoT monitoring dashboard</p>
            </div>

            {error && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-lg text-rose-400 text-xs text-center">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4">
              <button
                onClick={handleLogin}
                disabled={isLoggingIn}
                className="flex items-center justify-center gap-4 p-4 rounded-xl bg-gradient-to-r from-brand-gradient-start to-brand-gradient-end hover:opacity-90 text-white transition-all group disabled:opacity-50 shadow-lg shadow-purple-500/20 font-bold"
              >
                {isLoggingIn ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <LogIn size={20} />
                    <span>Login with Google</span>
                  </>
                )}
              </button>
            </div>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-white/10"></div>
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-brand-surface px-2 text-slate-500">Or Preview System</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => handleMockLogin('admin')}
                disabled={isLoggingIn}
                className="flex items-center justify-center gap-2 p-3 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-white text-sm transition-all disabled:opacity-50"
              >
                <Shield size={16} className="text-brand-primary" />
                <span>Admin View</span>
              </button>
              <button
                onClick={() => handleMockLogin('customer')}
                disabled={isLoggingIn}
                className="flex items-center justify-center gap-2 p-3 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-white text-sm transition-all disabled:opacity-50"
              >
                <User size={16} className="text-emerald-400" />
                <span>Customer View</span>
              </button>
            </div>

            <div className="pt-2 text-center">
              <p className="text-xs text-slate-500">
                Secure enterprise-grade IoT monitoring platform.<br />
                © 2026 Sortyx Systems Inc.
              </p>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
};
