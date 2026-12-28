import { useState, type FormEvent } from 'react';
import { Stethoscope } from 'lucide-react';
import { supabase } from '../lib/supabase';

type AuthView = 'login' | 'signup' | 'forgot' | 'recovery';

interface AuthPageProps {
  recovery?: boolean;
  onPasswordUpdated?: () => void;
}

function redirectUrl(): string {
  return new URL(import.meta.env.BASE_URL, window.location.origin).toString();
}

export function AuthPage({ recovery = false, onPasswordUpdated }: AuthPageProps) {
  const [view, setView] = useState<AuthView>(recovery ? 'recovery' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const changeView = (next: AuthView) => {
    setView(next);
    setPassword('');
    setConfirmPassword('');
    setError('');
    setMessage('');
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');

    try {
      if (!supabase) throw new Error('O Supabase não está configurado.');

      if (view === 'login') {
        const { error: authError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (authError) throw authError;
      } else if (view === 'signup') {
        if (password.length < 8) throw new Error('A senha deve ter pelo menos 8 caracteres.');
        if (password !== confirmPassword) throw new Error('As senhas não coincidem.');
        const { data, error: authError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: redirectUrl() },
        });
        if (authError) throw authError;
        if (!data.session) {
          setMessage('Conta criada. Confira seu e-mail para confirmar o cadastro.');
        }
      } else if (view === 'forgot') {
        const { error: authError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: redirectUrl(),
        });
        if (authError) throw authError;
        setMessage('Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha.');
      } else {
        if (password.length < 8) throw new Error('A senha deve ter pelo menos 8 caracteres.');
        if (password !== confirmPassword) throw new Error('As senhas não coincidem.');
        const { error: authError } = await supabase.auth.updateUser({ password });
        if (authError) throw authError;
        window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
        setMessage('Senha atualizada. Você já pode continuar usando sua conta.');
        onPasswordUpdated?.();
      }
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : 'Não foi possível concluir a operação.'
      );
    } finally {
      setBusy(false);
    }
  };

  const title =
    view === 'signup'
      ? 'Criar sua conta'
      : view === 'forgot'
        ? 'Recuperar senha'
        : view === 'recovery'
          ? 'Definir nova senha'
          : 'Entrar no MedBasic';
  const submitLabel =
    view === 'signup'
      ? 'Criar conta'
      : view === 'forgot'
        ? 'Enviar link de recuperação'
        : view === 'recovery'
          ? 'Salvar nova senha'
          : 'Entrar';

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10 dark:bg-slate-950">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-700 text-white">
            <Stethoscope className="h-6 w-6" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-white">MedBasic Hub</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Ciclo Básico · BR</p>
          </div>
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">{title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {view === 'signup'
            ? 'Crie uma conta para acessar seus estudos em diferentes dispositivos.'
            : view === 'forgot'
              ? 'Informe o e-mail da conta para receber um link de recuperação.'
              : view === 'recovery'
                ? 'Escolha uma senha nova para sua conta.'
                : 'Entre para sincronizar seus materiais e continuar seus estudos.'}
        </p>

        <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
          {view !== 'recovery' && (
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
              E-mail
              <input
                autoComplete="email"
                className="field mt-1"
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
          )}

          {view !== 'forgot' && (
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
              {view === 'recovery' ? 'Nova senha' : 'Senha'}
              <input
                autoComplete={view === 'login' ? 'current-password' : 'new-password'}
                className="field mt-1"
                type="password"
                minLength={view === 'login' ? undefined : 8}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
          )}

          {(view === 'signup' || view === 'recovery') && (
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
              Confirmar senha
              <input
                autoComplete="new-password"
                className="field mt-1"
                type="password"
                minLength={8}
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
              />
            </label>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
            >
              {error}
            </p>
          )}
          {message && (
            <p
              role="status"
              className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-sm text-teal-900 dark:border-teal-900/60 dark:bg-teal-950/40 dark:text-teal-100"
            >
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:cursor-wait disabled:opacity-60"
          >
            {busy ? 'Aguarde…' : submitLabel}
          </button>
        </form>

        <div className="mt-5 flex flex-wrap justify-between gap-x-4 gap-y-2 text-sm">
          {view === 'login' && (
            <>
              <button
                type="button"
                onClick={() => changeView('signup')}
                className="cursor-pointer font-medium text-teal-700 hover:underline dark:text-teal-300"
              >
                Criar conta
              </button>
              <button
                type="button"
                onClick={() => changeView('forgot')}
                className="cursor-pointer text-slate-600 hover:underline dark:text-slate-300"
              >
                Esqueci minha senha
              </button>
            </>
          )}
          {view !== 'login' && view !== 'recovery' && (
            <button
              type="button"
              onClick={() => changeView('login')}
              className="cursor-pointer font-medium text-teal-700 hover:underline dark:text-teal-300"
            >
              Voltar para entrar
            </button>
          )}
        </div>

        <p className="mt-6 border-t border-slate-200 pt-4 text-xs leading-relaxed text-slate-500 dark:border-slate-800 dark:text-slate-400">
          Seus dados de estudo são privados à sua conta. O acesso é controlado por autenticação e
          políticas de segurança do banco.
        </p>
      </section>
    </main>
  );
}
