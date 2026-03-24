import React, { useState } from 'react';
import { Shield, Mail, Lock, User as UserIcon, ArrowRight, AlertCircle } from 'lucide-react';
import { motion } from 'motion/react';

export default function Auth({ onLogin }: { onLogin: (token: string, user: any) => void }) {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const endpoint = isLogin ? '/api/auth/login' : '/api/auth/register';
    const body = isLogin ? { email, password } : { email, password, name };

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Authentication failed');

      onLogin(data.token, data.user);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0A0A0B] p-4 relative overflow-hidden">
      {/* Background Effects */}
      <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, rgba(255,255,255,0.05) 1px, transparent 0)', backgroundSize: '32px 32px' }} />
      <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-b from-red-600/5 via-transparent to-blue-600/5" />
      
      <div className="w-full max-w-md relative z-10">
        <div className="text-center mb-12">
          <div className="relative inline-block mb-6">
            <div className="absolute inset-0 bg-red-600 blur-2xl opacity-20 animate-pulse" />
            <Shield className="w-16 h-16 text-red-600 relative z-10" />
          </div>
          <h1 className="text-4xl font-bold tracking-tighter uppercase mb-2 text-white">Guardian Swarm</h1>
          <p className="text-[10px] font-mono text-white/40 uppercase tracking-[0.4em]">Autonomous Response Protocol v2.5</p>
        </div>

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-black/40 backdrop-blur-2xl border border-white/10 p-8 rounded-3xl shadow-2xl"
        >
          <div className="flex bg-white/5 p-1 rounded-xl mb-8">
            <button 
              onClick={() => setIsLogin(true)}
              className={`flex-1 py-3 text-[10px] font-bold uppercase tracking-widest transition-all rounded-lg ${isLogin ? 'bg-white/10 text-white shadow-lg' : 'text-white/40 hover:text-white'}`}
            >
              Login
            </button>
            <button 
              onClick={() => setIsLogin(false)}
              className={`flex-1 py-3 text-[10px] font-bold uppercase tracking-widest transition-all rounded-lg ${!isLogin ? 'bg-white/10 text-white shadow-lg' : 'text-white/40 hover:text-white'}`}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {!isLogin && (
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-widest text-white/40 ml-1">Full Name</label>
                <div className="relative group">
                  <UserIcon className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-white/20 group-focus-within:text-red-500 transition-colors" />
                  <input 
                    type="text" 
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 p-4 pl-12 text-sm text-white rounded-xl focus:outline-none focus:border-red-500/50 focus:bg-white/[0.08] transition-all"
                    placeholder="Enter your name"
                  />
                </div>
              </div>
            )}

            <div className="space-y-2">
              <label className="text-[10px] font-bold uppercase tracking-widest text-white/40 ml-1">Email Address</label>
              <div className="relative group">
                <Mail className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-white/20 group-focus-within:text-red-500 transition-colors" />
                <input 
                  type="email" 
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 p-4 pl-12 text-sm text-white rounded-xl focus:outline-none focus:border-red-500/50 focus:bg-white/[0.08] transition-all"
                  placeholder="name@agency.gov.in"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-bold uppercase tracking-widest text-white/40 ml-1">Password</label>
              <div className="relative group">
                <Lock className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-white/20 group-focus-within:text-red-500 transition-colors" />
                <input 
                  type="password" 
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 p-4 pl-12 text-sm text-white rounded-xl focus:outline-none focus:border-red-500/50 focus:bg-white/[0.08] transition-all"
                  placeholder="••••••••"
                />
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-3 p-4 bg-red-500/10 border border-red-500/20 text-red-500 text-[10px] font-bold uppercase rounded-xl">
                <AlertCircle className="w-4 h-4" />
                {error}
              </div>
            )}

            <button 
              type="submit"
              disabled={loading}
              className="w-full bg-red-600 text-white p-4 text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-3 hover:bg-red-500 transition-all rounded-xl disabled:opacity-50 shadow-[0_0_20px_rgba(220,38,38,0.2)] active:scale-[0.98]"
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  {isLogin ? 'Initialize Session' : 'Create Credentials'}
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        </motion.div>

        <div className="mt-12 text-center space-y-2">
          <p className="text-[10px] font-mono text-white/20 uppercase tracking-[0.2em]">
            Secure Terminal Access • RSA-4096 Active
          </p>
          <div className="flex justify-center gap-4 opacity-20">
            <div className="w-1 h-1 bg-white rounded-full animate-pulse" />
            <div className="w-1 h-1 bg-white rounded-full animate-pulse delay-75" />
            <div className="w-1 h-1 bg-white rounded-full animate-pulse delay-150" />
          </div>
        </div>
      </div>
    </div>
  );
}
