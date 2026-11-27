import type { Metadata, Viewport } from 'next';
import './globals.css';
import './widget.css';

export const metadata: Metadata = {
  title: 'VetTV Stream Widget Studio',
  description: '24/7 1080p browser-source widgets for OBS and Upstream.so by VetTV Studios',
  icons: { icon: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='6' fill='%23ff2d55'/%3E%3Ctext x='16' y='22' font-size='14' text-anchor='middle' fill='white' font-family='Arial' font-weight='900'%3ETV%3C/text%3E%3C/svg%3E" },
  robots: { index: false },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#07080b' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
