import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "실시간 폼",
  description: "명단 기반 실시간 응답 수집 폼",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko">
      <body className="min-h-screen bg-background text-foreground antialiased">
        {children}
      </body>
    </html>
  );
}
