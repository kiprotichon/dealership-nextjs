import type { Metadata } from 'next';
import './globals.css';
import ConditionalLayout from '@/components/ConditionalLayout';
import DealershipStructuredData from '@/components/DealershipStructuredData';

export const metadata: Metadata = {
  title: {
    default: 'Daily Bazaar Kenya | Quality Cars for Sale in Nairobi',
    template: '%s | Daily Bazaar Kenya',
  },

  description:
    'Explore quality new and foreign-used cars for sale in Kenya at Daily Bazaar, Ngong Road, Nairobi. Browse vehicle listings, compare prices and arrange a test drive.',

  applicationName: 'Daily Bazaar',

  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
    },
  },

  openGraph: {
    type: 'website',
    locale: 'en_KE',
    siteName: 'Daily Bazaar Kenya',
    title: 'Quality Cars for Sale in Kenya | Daily Bazaar',
    description:
      'Discover quality vehicles at Daily Bazaar, Ngong Road, Nairobi. Transparent pricing and honest service.',
  },

  twitter: {
    card: 'summary_large_image',
    title: 'Daily Bazaar Kenya | Quality Cars for Sale',
    description:
      'Discover quality vehicles at Daily Bazaar, Ngong Road, Nairobi.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <DealershipStructuredData />
        <ConditionalLayout>
          {children}
        </ConditionalLayout>
      </body>
    </html>
  );
}
