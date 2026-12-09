import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Techo · 成长手帐",
  description: "留住日常的小事，看见自己的成长。",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
