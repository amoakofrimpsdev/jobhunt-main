import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Inter } from "next/font/google";
import { Track } from "@/components/Track";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const display = Bricolage_Grotesque({ variable: "--font-display-face", subsets: ["latin"], weight: ["500"] });

const title = "Jobhunt: a million open jobs, cut down to ten";
const description = "A free app for Mac and Windows that reads employers' own job boards, throws out what you can't get, and gives you ten jobs a day. No account. Your data stays on your computer.";

export const metadata: Metadata = {
  metadataBase: new URL("https://jobhunt-main-tau.vercel.app"),
  title: { default: title, template: "%s · Jobhunt" },
  description,
  openGraph: { title, description, siteName: "Jobhunt", type: "website" },
  twitter: { card: "summary_large_image", title, description },
};
export const viewport: Viewport = { themeColor: "#fffaf0" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${display.variable} antialiased`}>
      <body><Track />{children}</body>
    </html>
  );
}
