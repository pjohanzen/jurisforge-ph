import "./globals.css";
import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Inter, Newsreader } from "next/font/google";
import { AppProviders } from "@/components/AppShell";
import { CodalCatCompanion } from "@/components/mascot/CodalCatCompanion";
import { ThemeProvider } from "@/components/ThemeProvider";
import { getSiteUrl } from "@/lib/env";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-serif",
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

const DESCRIPTION =
  "Practice past Philippine Bar questions under time, get ALAC feedback on every essay, and see where you stand by subject weight.";

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: { default: "JurisForge PH: Philippine Bar essay practice", template: "%s · JurisForge PH" },
  description: DESCRIPTION,
  applicationName: "JurisForge PH",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "JurisForge PH" },
  formatDetection: { telephone: false },
  openGraph: {
    type: "website",
    siteName: "JurisForge PH",
    title: "JurisForge PH: Philippine Bar essay practice",
    description: DESCRIPTION,
    images: [{ url: "/icons/maskable-512.png", width: 512, height: 512, alt: "JurisForge PH" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F5F5F7" },
    { media: "(prefers-color-scheme: dark)", color: "#111113" },
  ],
};

const themeInitScript = `
(function() {
  try {
    var pref = localStorage.getItem('jurisforge-theme') || 'light';
    var isDark = pref === 'dark' || (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${newsreader.variable} ${ibmPlexMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body
        suppressHydrationWarning
        className="bg-canvas text-ink antialiased selection:bg-[var(--accent-legal)]/20 selection:text-ink"
      >
        <ThemeProvider>
          <AppProviders>
            {children}
            <CodalCatCompanion />
          </AppProviders>
        </ThemeProvider>
      </body>
    </html>
  );
}
