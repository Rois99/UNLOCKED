import { requireUserId } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { getI18n } from '@/lib/i18n/server';
import { parseLook } from '@/lib/avatar';
import { BackLink } from '@/components/app/AppShell';
import AvatarEditor from './AvatarEditor';

export const dynamic  = 'force-dynamic';
export const metadata = { title: 'UNLOCKED' };

export default async function AvatarPage() {
  const userId = await requireUserId();
  const { locale, t } = await getI18n();
  const { data } = await supabaseAdmin.from('profiles').select('avatar').eq('id', userId).maybeSingle();

  return (
    <div className="min-h-dvh bg-ink">
      <main className="mx-auto max-w-[480px] pb-[calc(110px+env(safe-area-inset-bottom))]">
        <header className="px-[18px] pt-[10px]">
          <BackLink href="/progress">{t.avatar.back}</BackLink>
          <h1 className="mt-1 text-[28px] font-black leading-[1.1]">{t.avatar.title}</h1>
          <div className="mt-1 text-[13px] text-muted">{t.avatar.sub}</div>
        </header>
        <AvatarEditor initial={parseLook(data?.avatar)} locale={locale} />
      </main>
    </div>
  );
}
