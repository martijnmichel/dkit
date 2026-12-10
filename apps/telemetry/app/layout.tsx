import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "dkit telemetry",
  description: "Anonymous CLI usage for dkit",
  robots: { index: false, follow: false },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-dvh font-sans">{children}</body>
    </html>
  );
}
