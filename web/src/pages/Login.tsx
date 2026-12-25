import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { useClinicName } from '../config';
import { useI18n } from '../i18n';
import { LanguageSelect, ThemeToggle } from '../components/Controls';
import { Button, ErrorText, Field, Input } from '../components/ui';
import { BRAND_NAME, Emblem, Logo } from '../components/Logo';

export function Login() {
  const { login, expired } = useAuth();
  const { t } = useI18n();
  const clinicName = useClinicName();
  const navigate = useNavigate();
  const [email, setEmail] = useState('admin@clinic.com');
  const [password, setPassword] = useState('admin123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(email.trim(), password);
      navigate(user.role === 'DRIVER' ? '/driver' : '/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : t('login.failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      {/* A computer shows who this is for; a phone goes straight to the form. */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-hdr p-12 text-hdr-fg [--logo-emblem:#4fd8cd] [--logo-word:#ffffff] lg:flex">
        <div dir="ltr">
          <Logo className="h-8 w-auto" />
        </div>
        <div className="relative z-10 max-w-sm">
          <h2 className="text-[40px] font-extrabold leading-tight tracking-tight text-hdr-fg">{clinicName || BRAND_NAME}</h2>
          <p className="mt-3 flex items-center gap-3 text-lg font-medium text-hdr-muted">
            <span className="h-1.5 w-10 shrink-0 rounded-full bg-signal" aria-hidden />
            {t('login.title')}
          </p>
        </div>
        <Emblem className="pointer-events-none absolute -bottom-32 -end-32 h-[32rem] w-[32rem] opacity-[0.14]" />
      </aside>

      <main className="relative flex items-center justify-center bg-bg p-6">
        <div className="absolute end-4 top-4 flex items-center gap-2">
          <LanguageSelect />
          <ThemeToggle />
        </div>
        <div className="w-full max-w-[22rem]">
          <div className="mb-8 lg:hidden" dir="ltr">
            <Logo className="h-9 w-auto" />
          </div>
          <h1 className="text-[28px] font-extrabold tracking-tight text-fg">{t('login.submit')}</h1>
          <p className="mb-6 mt-1 text-sm text-muted">{clinicName || BRAND_NAME} · {t('login.title')}</p>
          <form onSubmit={submit} className="space-y-4">
            {expired && (
              <p className="rounded-lg bg-[var(--tint-butter)] p-3 text-xs font-medium text-amber-800 dark:text-amber-300" data-testid="session-expired">
                انتهت جلستك أو لم يعد حسابك موجوداً على الخادم (قد تكون البيانات أُعيدت إلى الوضع الأصلي). سجّل الدخول من جديد.
              </p>
            )}
            <ErrorText>{error}</ErrorText>
            <Field label={t('login.email')}>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@clinic.com"
                dir="ltr"
                required
              />
            </Field>
            <Field label={t('login.password')}>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                dir="ltr"
                required
              />
            </Field>
            <Button type="submit" loading={loading} className="w-full">
              {t('login.submit')}
            </Button>
          </form>
          <div className="mt-8 rounded-lg border border-dashed border-border p-3.5 text-xs text-muted" dir="ltr">
            <p className="mb-1 font-medium text-fg" dir="auto">{t('login.demo')}</p>
            <p>admin@clinic.com / admin123</p>
            <p>coordinator@clinic.com / coord123</p>
            <p>driver1@clinic.com / driver123</p>
          </div>
        </div>
      </main>
    </div>
  );
}
