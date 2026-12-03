import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import SiteNavigation from "@/components/SiteNavigation";

export const metadata: Metadata = {
  title: "OpenCrypto Shield | Web3 Security",
  description: "Open-source Ethereum security and transaction analysis",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col bg-[#070d17]">
        <SiteNavigation />
        {children}
      </body>
    </html>
  );
}
