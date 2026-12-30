import type { Metadata } from "next";
import Link from "next/link";
import { Bricolage_Grotesque, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";

const sans = Bricolage_Grotesque({ subsets: ["latin"], variable: "--sans" });
const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: "400",
  variable: "--mono",
});

export const metadata: Metadata = {
  title: "Price Guard",
  description:
    "A Soroban contract that refuses to return a price it cannot trust.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>
        <nav>
          <div>
            <Link href="/">Price Guard</Link>
            <Link href="/demo">Demo</Link>
          </div>
        </nav>
        {children}
      </body>
    </html>
  );
}
