import type { Metadata, Viewport } from 'next';
import { Outfit, Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import Providers from '@/components/Providers';

const outfit = Outfit({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-outfit',
  display: 'swap',
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plus-jakarta',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'G-Speak and Sound English - English Learning App',
  description:
    'Interactive mobile-first English learning app featuring a 16-class school curriculum, phonics drills, good manners education, and practice games.',
  openGraph: {
    title: 'G-Speak and Sound English',
    description:
      'Interactive mobile-first English learning app featuring structured school curriculum, phonics drills, good manners education, and practice games.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'G-Speak and Sound English',
    description:
      'Interactive mobile-first English learning app featuring structured school curriculum, phonics drills, good manners education, and practice games.',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#F6F4FB',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${outfit.variable} ${plusJakarta.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              // Gracefully handle unhandled rejections or errors from third-party browser extensions (e.g. MetaMask inpage.js)
              if (typeof window !== 'undefined') {
                window.addEventListener('unhandledrejection', function(event) {
                  var reason = event.reason;
                  var message = (reason && (reason.message || reason.stack || String(reason))) || '';
                  if (
                    message.indexOf('MetaMask') !== -1 ||
                    message.indexOf('chrome-extension://') !== -1 ||
                    message.indexOf('moz-extension://') !== -1
                  ) {
                    event.preventDefault();
                    event.stopImmediatePropagation();
                  }
                });
                window.addEventListener('error', function(event) {
                  var filename = event.filename || '';
                  var message = event.message || '';
                  if (
                    filename.indexOf('chrome-extension://') !== -1 ||
                    filename.indexOf('moz-extension://') !== -1 ||
                    message.indexOf('MetaMask') !== -1
                  ) {
                    event.preventDefault();
                    event.stopImmediatePropagation();
                  }
                });
                try {
                  var savedTheme = window.localStorage.getItem('gspeak_theme_preference');
                  var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
                  var useDark = savedTheme === 'dark' || ((!savedTheme || savedTheme === 'system') && prefersDark);
                  if (useDark) {
                    document.documentElement.classList.add('dark');
                    document.documentElement.style.colorScheme = 'dark';
                  } else {
                    document.documentElement.classList.remove('dark');
                    document.documentElement.style.colorScheme = 'light';
                  }
                } catch (e) {}
              }
            `,
          }}
        />
      </head>
      <body className="bg-[#F6F4FB] dark:bg-[#0D0B14] text-[#1E162B] dark:text-[#F4F1FA] font-sans antialiased transition-colors duration-200" suppressHydrationWarning>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
