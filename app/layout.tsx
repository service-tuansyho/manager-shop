import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Shopkeeper — Store dashboard",
  description: "Manage your products and orders in one place.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
