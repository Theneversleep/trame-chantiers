import type { Metadata, Viewport } from 'next';
import { GeistSans } from 'geist/font/sans';
import { GeistMono } from 'geist/font/mono';
import './globals.css';
import './stitch-ui.gen.css';

export const metadata: Metadata = {
  title: 'Trame — Gestion de chantier',
  description: 'Pilotez vos chantiers, du planning à la réception.',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icon-192.png', apple: '/icon-192.png' },
  appleWebApp: { capable: true, title: 'Trame', statusBarStyle: 'default' },
};
export const viewport: Viewport = { themeColor: '#f5f7fb', viewportFit: 'cover', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="fr"><body className={GeistSans.variable + ' ' + GeistMono.variable}>{children}</body></html>;
}
