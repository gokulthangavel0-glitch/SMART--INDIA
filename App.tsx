import React, { useState, useEffect } from 'react';
import Auth from './components/Auth';
import Dashboard from './components/Dashboard';
import { AuthState } from './types';

export default function App() {
  const [auth, setAuth] = useState<AuthState>(() => {
    const saved = localStorage.getItem('guardian_auth');
    return saved ? JSON.parse(saved) : { token: null, user: null };
  });

  useEffect(() => {
    if (auth.token) {
      localStorage.setItem('guardian_auth', JSON.stringify(auth));
    } else {
      localStorage.removeItem('guardian_auth');
    }
  }, [auth]);

  const handleLogin = (token: string, user: any) => {
    setAuth({ token, user });
  };

  const handleLogout = () => {
    setAuth({ token: null, user: null });
  };

  if (!auth.token || !auth.user) {
    return <Auth onLogin={handleLogin} />;
  }

  return <Dashboard user={auth.user} onLogout={handleLogout} />;
}
