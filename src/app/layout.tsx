import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import { APP } from '@/lib/config';
import { getActiveUserContext } from '@/lib/user-state';
import { AppShell } from '@/components/shell/AppShell';

export const metadata: Metadata = {
  title: {
    default: APP.seoTitle,
    template: `%s · ${APP.name}`,
  },
  description: APP.description,
  applicationName: APP.name,
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [{ url: '/icon.svg', type: 'image/svg+xml' }],
    apple: [{ url: '/icon.svg' }],
  },
  openGraph: {
    title: APP.seoTitle,
    description: APP.description,
    siteName: APP.name,
    type: 'website',
  },
  keywords: [
    'geopolitics intelligence', 'UPSC current affairs', 'APPSC', 'Indian economy',
    'India foreign policy', 'Andhra Pradesh news', 'Visakhapatnam', 'Meridian Brief',
  ],
};

export const viewport: Viewport = {
  themeColor: '#0b0d11',
  width: 'device-width',
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const { prefs } = await getActiveUserContext();
  const theme = prefs.theme === 'light' ? 'light' : 'dark';

  return (
    <html lang="en" data-theme={theme} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Newsreader:opsz,wght@6..72,500;6..72,600;6..72,700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
        />
      </head>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var s=localStorage.getItem('meridian-theme')||localStorage.getItem('prism-theme');if(s==='light'||s==='dark'){document.documentElement.dataset.theme=s;var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content',s==='light'?'#f6f3ec':'#0b0d11');}}catch(e){}})();`,
          }}
        />
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
