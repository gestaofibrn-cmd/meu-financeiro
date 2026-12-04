import { useState, type FormEvent } from 'react';
import { supabase } from './supabase';

export function SignInPage() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function requestLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(''); setSent(false);
    const redirectTo = new URL(import.meta.env.BASE_URL, window.location.origin).toString();
    const { error: authError } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: redirectTo, shouldCreateUser: true } });
    setBusy(false);
    if (authError) { setError(authError.message); return; }
    setSent(true);
  }

  return <main className="auth-shell"><section className="auth-card">
    <div className="auth-brand"><span className="brand-mark">f</span><span>finanças<span className="brand-period">.</span></span></div>
    <p className="eyebrow">SEU ESPAÇO, EM QUALQUER APARELHO</p><h1>Acesse seu financeiro</h1>
    <p className="auth-description">Entre com seu e-mail. Enviaremos um link seguro para abrir suas contas e lançamentos sincronizados.</p>
    <form onSubmit={(event) => void requestLink(event)} className="auth-form">
      <label>E-mail<input type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="voce@exemplo.com" /></label>
      <button className="primary-button" disabled={busy}>{busy ? 'Enviando link…' : 'Enviar link de acesso'}</button>
    </form>
    {sent && <p className="form-success" role="status">Link enviado. Abra seu e-mail neste aparelho para continuar.</p>}
    {error && <p className="form-error" role="alert">{error}</p>}
    <p className="auth-footnote">Seus dados financeiros ficam na nuvem e só sua conta autenticada pode acessá-los.</p>
  </section></main>;
}
