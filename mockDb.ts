
import React, { useState, useEffect } from 'react';
import { MockDb } from '../services/mockDb';

interface LoginProps {
  onLoginSuccess: () => void;
  onCancel: () => void;
}

export const Login: React.FC<LoginProps> = ({ onLoginSuccess, onCancel }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const savedEmail = MockDb.getRememberedEmail();
    if (savedEmail) {
      setEmail(savedEmail);
    }
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const normalizedEmail = email.toLowerCase().trim();

    if (normalizedEmail === 'maverick@klh.edu.in') {
      if (password !== 'maverick123') {
        setError('Incorrect password for administrator.');
        return;
      }
    } else {
      if (!normalizedEmail.endsWith('@klh.edu.in')) {
        setError('Please use your official @klh.edu.in institutional email.');
        return;
      }
      // Mandatory student password check
      if (password !== 'klh@123') {
        setError('Invalid credentials. Default student password is required.');
        return;
      }
    }

    setLoading(true);

    if (rememberMe) {
      MockDb.setRememberedEmail(normalizedEmail);
    } else {
      MockDb.setRememberedEmail('');
    }

    setTimeout(() => {
      MockDb.login(normalizedEmail);
      setLoading(false);
      onLoginSuccess();
    }, 800);
  };

  const labelClass = "block text-[11px] font-black text-accent uppercase tracking-[0.3em] mb-3";

  return (
    <div className="max-w-md mx-auto my-20 px-4">
      <div className="bg-white rounded-[3rem] shadow-[0_40px_80px_-15px_rgba(14,165,233,0.1)] border border-primary/5 overflow-hidden">
        <div className="bg-primary p-12 text-center text-white relative">
          <div className="w-20 h-20 bg-white/20 rounded-[2rem] flex items-center justify-center mx-auto mb-6 border-4 border-white/30 relative z-10 shadow-lg">
            <i className="fas fa-lock text-3xl text-white"></i>
          </div>
          <h2 className="text-3xl font-black tracking-tight relative z-10">Institutional Vault</h2>
          <p className="text-[10px] text-white/70 font-black uppercase tracking-[0.3em] mt-3 relative z-10">Authentication Registry</p>
        </div>

        <form onSubmit={handleSubmit} className="p-12 space-y-8">
          {error && (
            <div className="bg-rose-50 border-l-8 border-rose-500 p-6 rounded-2xl text-rose-600 text-[10px] font-black uppercase tracking-widest flex items-center shadow-sm">
              <i className="fas fa-exclamation-triangle mr-4 text-xl"></i>
              {error}
            </div>
          )}

          <div>
            <label className={labelClass}>Institutional ID</label>
            <div className="relative group">
              <i className="fas fa-id-card absolute left-5 top-1/2 -translate-y-1/2 text-primary group-focus-within:text-accent text-lg"></i>
              <input
                type="email"
                required
                className="w-full bg-neutral border-4 border-transparent rounded-[1.5rem] p-5 pl-14 text-sm font-black text-accent focus:bg-white focus:border-primary outline-none transition-all shadow-inner"
                placeholder="id@klh.edu.in"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className={labelClass}>Security Token</label>
            <div className="relative group">
              <i className="fas fa-key absolute left-5 top-1/2 -translate-y-1/2 text-primary group-focus-within:text-accent text-lg"></i>
              <input
                type="password"
                required
                className="w-full bg-neutral border-4 border-transparent rounded-[1.5rem] p-5 pl-14 text-sm font-black text-accent focus:bg-white focus:border-primary outline-none transition-all shadow-inner"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <p className="mt-2 text-[8px] font-bold text-accent/40 uppercase tracking-widest">Student Default: klh@123</p>
          </div>

          <div className="flex items-center">
            <label className="flex items-center cursor-pointer group">
              <div className="relative">
                <input type="checkbox" className="sr-only" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} />
                <div className={`w-10 h-6 rounded-full transition-colors ${rememberMe ? 'bg-primary' : 'bg-secondary/30'}`}></div>
                <div className={`absolute left-1 top-1 bg-white w-4 h-4 rounded-full transition-transform ${rememberMe ? 'translate-x-4' : 'translate-x-0'}`}></div>
              </div>
              <span className="ml-3 text-[10px] font-black text-accent/50 uppercase tracking-widest">Keep Identified</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`btn-animate w-full py-6 bg-primary text-white rounded-[1.5rem] font-black uppercase tracking-[0.4em] text-[11px] shadow-xl border-b-4 border-accent/40 ${!loading ? 'animate-pulse-slow' : ''}`}
          >
            {loading ? <i className="fas fa-circle-notch fa-spin"></i> : 'Verify Identity'}
          </button>

          <button type="button" onClick={onCancel} className="w-full py-2 text-[10px] font-black text-accent/30 uppercase tracking-[0.3em] hover:text-accent transition-all">Cancel Authentication</button>
        </form>
      </div>
    </div>
  );
};
