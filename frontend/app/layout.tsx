import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Geist, Geist_Mono, Poppins } from "next/font/google";
import SmokeBackground from "@/components/SmokeBackground";
import "./globals.css";

// Brand wordmark font (matches the ArvlFlix logo)
const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

// Condensed display font for Top 10 rank numerals
const barlowCondensed = Barlow_Condensed({
  variable: "--font-rank",
  subsets: ["latin"],
  weight: ["700", "800"],
});

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "ArvlFlix",
  description:
    "ArvlFlix — search, discover, and stream movies with Next.js and WebTorrent.",
  applicationName: "ArvlFlix",
};

export const viewport: Viewport = {
  themeColor: "#080a12",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${poppins.variable} ${barlowCondensed.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-transparent text-white selection:bg-[#2f6bff]/40 selection:text-white">
        <SmokeBackground />
        {children}
      </body>
    </html>
  );
}
