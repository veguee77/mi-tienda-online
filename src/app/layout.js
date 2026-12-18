import { Geist, Geist_Mono } from 'next/font/google';
import { CarritoProvider } from '@/components/CarritoContext';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata = {
  title: 'Mi Tienda Online',
  description: 'Compra tus productos favoritos en Mi Tienda Online.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="es" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body>
        <CarritoProvider>{children}</CarritoProvider>
      </body>
    </html>
  );
}
