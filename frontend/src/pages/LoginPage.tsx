import { useState } from 'react';
import type { FormEvent } from 'react';
import { api, setToken } from '../api/client';
import type { User } from '../types/domain';

interface Props { onSignedIn: (user: User) => void; }

export function LoginPage({ onSignedIn }: Props) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    try {
      const result = mode === 'login' ? await api.login(email, password) : await api.register(name, email, password);
      setToken(result.token);
      onSignedIn(result.user);
    } catch (err) { setError(err instanceof Error ? err.message : 'Sign-in failed'); }
  };

  return (
    <div className="login-wrap"><div className="card">
      <h1>{mode === 'login' ? 'Sign in' : 'Create account'}</h1>
      <p className="sub">Demo accounts (fictional): admin@helpdesk.example / AdminDemo123! · agent@helpdesk.example / AgentDemo123! · requester@helpdesk.example / RequesterDemo123!</p>
      {error && <div className="error">{error}</div>}
      <form onSubmit={(e) => void submit(e)}>
        {mode === 'register' && <><label>Full name</label><input value={name} onChange={(e) => setName(e.target.value)} required /></>}
        <label>Email</label>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <label>Password</label>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={10} />
        <p><button className="btn" style={{ width: '100%' }}>{mode === 'login' ? 'Sign in' : 'Create requester account'}</button></p>
      </form>
      <button className="btn secondary small" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
        {mode === 'login' ? 'Need an account? Register' : 'Already registered? Sign in'}
      </button>
    </div></div>
  );
}
