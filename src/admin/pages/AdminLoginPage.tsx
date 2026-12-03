import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { IS_MOCK } from '../../api';
import { errorText } from '../../api/http';
import { LogoFull } from '../../components/Logo';
import { Banner, Button, TextField } from '../../components/ui';
import { useAdmin } from '../store';

export default function AdminLoginPage() {
  const { login } = useAdmin();
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  const nameErr = touched && !name.trim() ? 'Loginni kiriting' : null;
  const passErr = touched && !password ? 'Parolni kiriting' : null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (!name.trim() || !password) return;
    setBusy(true);
    setError(null);
    try {
      await login(name.trim(), password);
    } catch (err) {
      setError(errorText(err));
      setPassword('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-login">
      <form className="login-form card" onSubmit={submit} noValidate>
        <div className="login-brand">
          <LogoFull width={200} />
        </div>
        <div className="admin-login-title">
          <span className="stat-icon accent">
            <ShieldCheck size={18} />
          </span>
          <h2>Admin panel</h2>
        </div>
        <p className="muted">Avtosalon akkauntlarini boshqarish. Faqat server egasi uchun.</p>

        <TextField label="Login" required value={name} onChange={setName} error={nameErr} autoComplete="username" autoCapitalize="none" spellCheck={false} />

        <div className={`field${passErr ? ' has-error' : ''}`}>
          <label htmlFor="admin-pass">
            Parol<span className="req"> *</span>
          </label>
          <div className="input-wrap admin-pass">
            <input
              id="admin-pass"
              className="input"
              type={show ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              aria-invalid={!!passErr}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button type="button" className="admin-eye" onClick={() => setShow((v) => !v)} aria-label={show ? 'Parolni yashirish' : 'Parolni ko‘rsatish'}>
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {passErr && <div className="field-error">{passErr}</div>}
        </div>

        {error && <Banner tone="bad">{error}</Banner>}
        {IS_MOCK && <Banner tone="muted">Sinov rejimi: login «admin», parol «admin1234»</Banner>}

        <Button type="submit" block size="lg" loading={busy}>
          Kirish
        </Button>
      </form>
    </div>
  );
}
