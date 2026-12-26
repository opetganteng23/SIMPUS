import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "SIMPUS SMK Negeri 1 Karanganyar", template: "%s | SIMPUS SMK Negeri 1 Karanganyar" },
  description: "Sistem Informasi Manajemen Perpustakaan SMK Negeri 1 Karanganyar Kebumen",
};
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body className="min-h-dvh antialiased">
        <a href="#isi" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">Lewati ke isi</a>
        {children}
      </body>
    </html>
  );
}
