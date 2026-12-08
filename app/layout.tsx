import type { Metadata, Viewport } from "next";
import { Source_Code_Pro } from "next/font/google";
import { Header } from "../components/Header";
import "./globals.css";
import "./header.css";

const mono = Source_Code_Pro({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};
export const metadata: Metadata = {
  applicationName: "StudioBench",
  title: "StudioBench",
  description: "StudioBench is an independent full-stack practice building portfolios, CMS-driven galleries and lead-capture systems.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={mono.variable} suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: `try{document.querySelector('meta[name="color-scheme"]').content=localStorage.getItem("color-scheme")||"light dark"}catch(e){}` }} />
      </head>
      <body>
        <a href="#main" className="label sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-fg focus:p-2 focus:text-bg">Skip to content</a>
        <Header />
        {children}
      </body>
    </html>
  );
}
