import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Skoodle World",
  description: "Draw and play with friends.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
