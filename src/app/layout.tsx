import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FormSaathi — Sample Voice-First Form Helper",
  description:
    "Mobile-first Kannada voice helper for practicing sample forms safely in Demo Mode.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="kn">
      <body className="min-h-screen bg-[#f8faf8] text-slate-950 antialiased">
        {children}
      </body>
    </html>
  );
}
