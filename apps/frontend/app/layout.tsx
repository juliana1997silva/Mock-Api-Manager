import type { Metadata } from "next";
import "./globals.css";
import { Inter } from "next/font/google";


import Sidebar from "../components/layout/sidebar";
import Header from "../components/layout/header";

export const metadata: Metadata = {
  title: "Mock API Manager",
  description: "Gerenciamento de APIs simuladas",
};

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className={inter.className}>
        <div className="appLayout">
          <Sidebar />

          <main className="mainContent">
           
            <div className="pageContent">
              {children}
            </div>
          </main>
        </div>
      </body>
    </html>
  );
}
