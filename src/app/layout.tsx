import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sahaaya (ಸಹಾಯ) — Practice Voice Form Helper",
  description:
    "A practice demo that helps people fill forms by voice in Kannada, Hindi, Telugu, Tamil, Malayalam, Tulu, Bhojpuri or English. Not an official service.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#12294a",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="kn">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
