import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Vento AI — YouTube Niche Demand Validator',
  description: 'Validate YouTube topic demand, competition density, and packaging concepts using live search data and Gemini 2.5.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}