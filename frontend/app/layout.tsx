import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Geist, Geist_Mono, Poppins } from "next/font/google";
import SmokeBackground from "@/components/SmokeBackground";
import SplashScreen from "@/components/SplashScreen";
import DeviceFlowRouter from "@/components/DeviceFlowRouter";
import FullscreenGuard from "@/components/FullscreenGuard";
import "./globals.css";

// Brand wordmark font (matches the ArvlFlix logo)
const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  display: "swap",
});

// Condensed display font for Top 10 rank numerals (lazy-loaded, non-blocking)
const barlowCondensed = Barlow_Condensed({
  variable: "--font-rank",
  subsets: ["latin"],
  weight: ["700", "800"],
  display: "swap",
  preload: false,
});

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "ArvlFlix",
  description:
    "ArvlFlix — search, discover, and stream movies, series, anime, and live sports.",
  applicationName: "ArvlFlix",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "ArvlFlix",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#080a12",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${poppins.variable} ${barlowCondensed.variable} h-full antialiased`}
    >
      <head>
        {/* Polyfill globalThis before Turbopack chunks execute on older TV browsers (Chromium < 71). */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              'if(typeof globalThis==="undefined"){window.globalThis=window;}try{var p=window.location.pathname||"/";var s=window.location.search||"";var wantsTv=window.localStorage.getItem("arvlflix_mode")==="tv"||/[?&]tv=1(?:&|$)/.test(s);if(wantsTv&&p.indexOf("/tv")!==0&&p.indexOf("/sports/sportplus")!==0){window.localStorage.setItem("arvlflix_mode","tv");window.location.replace("/tv");}}catch(e){}',
          }}
        />
      </head>
      <body className="min-h-full flex flex-col bg-transparent text-white selection:bg-[#2f6bff]/40 selection:text-white">
        <SplashScreen />
        <DeviceFlowRouter />
        <SmokeBackground />
        <FullscreenGuard />
        {children}
      </body>
    </html>
  );
}
