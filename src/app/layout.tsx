import "./globals.css";
import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Inter, Newsreader } from "next/font/google";
import { AppProviders } from "@/components/AppShell";
import { ThemeProvider } from "@/components/ThemeProvider";
import { UpgradeProvider } from "@/components/billing/UpgradeProvider";
import { CodalCatCompanion } from "@/components/mascot/CodalCatCompanion";
import { MascotProvider } from "@/components/mascot/MascotProvider";
import { OnboardingGate } from "@/components/onboarding/OnboardingGate";
import { SessionProvider } from "@/components/session/SessionProvider";
import { StudyDataSync } from "@/components/session/StudyDataSync";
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

function resolveMetadataBase(): URL {
  try {
    return new URL(getSiteUrl());
  } catch {
    return new URL("http://localhost:3000");
  }
}

export function generateMetadata(): Metadata {
  return {
    metadataBase: resolveMetadataBase(),
    title: {
      default: "JurisForge PH",
      template: "%s · JurisForge PH",
    },
    description:
      "Timed Philippine Bar and law school ALAC essay workbench with judicial fact highlighting and examiner diagnostics.",
    applicationName: "JurisForge PH",
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: "JurisForge PH",
    },
    formatDetection: {
      telephone: false,
    },
  };
}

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
          <SessionProvider>
            <MascotProvider>
              <UpgradeProvider>
                <AppProviders>
                  <StudyDataSync />
                  {children}
                  <OnboardingGate />
                  <CodalCatCompanion />
                </AppProviders>
              </UpgradeProvider>
            </MascotProvider>
          </SessionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
