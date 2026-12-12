import type { Metadata, Viewport } from 'next';
import { Heebo, IBM_Plex_Mono } from 'next/font/google';
import { getLocale } from '@/lib/i18n/server';
import './globals.css';
import BottomNav from '@/components/app/BottomNav';
import AudioUnlock from '@/components/app/AudioUnlock';
import { dictionaries } from '@/lib/i18n/dictionaries';

// One family for both languages (the design is set in Heebo), plus a mono
// face for numbers. Two font files instead of four keeps first paint fast.
const heebo = Heebo({
  variable: '--font-heebo',
  subsets: ['hebrew', 'latin'],
  weight: ['400', '500', '700', '800', '900'],
  display: 'swap',
});
const plexMono = IBM_Plex_Mono({
  variable: '--font-plex-mono',
  subsets: ['latin'],
  weight: ['500', '600'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'UNLOCKED',
  description: 'Calisthenics training that builds your plan, keeps your streak and unlocks trophies you earn.',
  appleWebApp: { capable: true, title: 'UNLOCKED', statusBarStyle: 'black' },
};

export const viewport: Viewport = {
  themeColor: '#0E0F11',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = await getLocale();
  return (
    <html lang={locale} dir={locale === 'he' ? 'rtl' : 'ltr'}>
      <body className={`${heebo.variable} ${plexMono.variable}`}>
        <AudioUnlock />
        {children}
        <BottomNav nav={dictionaries[locale].nav} />
      </body>
    </html>
  );
}
