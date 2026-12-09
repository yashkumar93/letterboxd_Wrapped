import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const instrument = localFont({
  src: "./assets/instrument-serif-latin.woff2",
  variable: "--font-instrument",
  weight: "400",
  display: "swap",
});

const dm = localFont({
  src: "./assets/dm-sans-latin.woff2",
  variable: "--font-dm",
  weight: "400 700",
  display: "swap",
});
export const metadata: Metadata = {
  title: "Letterboxd Wrapped · Your cinema year, unspooled",
  description:
    "Every screening. Every star. Your cinema year, unspooled in a private, local-first recap for Letterboxd users.",
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${instrument.variable} ${dm.variable}`}>
      <body>{children}</body>
    </html>
  );
}
