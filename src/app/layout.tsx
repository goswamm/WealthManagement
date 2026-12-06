import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "WealthLifecycle",
  description: "Global multi-jurisdiction wealth management platform"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
