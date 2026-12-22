import type { Metadata } from "next";
import { Anton, Archivo, JetBrains_Mono } from "next/font/google";
import { WebMcpProvider } from "@/components/webmcp-provider";
import { WEBMCP_EARLY_BOOTSTRAP_SCRIPT } from "@/lib/webmcp/tools";
import "./globals.css";

const anton = Anton({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-anton",
  display: "swap",
});

const archivo = Archivo({
  weight: ["400", "500", "600", "700", "800"],
  subsets: ["latin"],
  variable: "--font-archivo",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  weight: ["400", "500", "700"],
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://thestage1.com"),
  title: "THE STAGE 1 — Run For A Healthier Bengaluru | Marathon & Event Portal",
  description:
    "Official marathon registration and event experience by THE STAGE 1 at MES Ground, Bengaluru. Register for 5 KM or 10 KM — T-Shirt, Bib, Finisher Medal, Certificate & Refreshments inclusive.",
  alternates: {
    canonical: "./",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${anton.variable} ${archivo.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <script
          id="thestage1-webmcp-bootstrap"
          dangerouslySetInnerHTML={{ __html: WEBMCP_EARLY_BOOTSTRAP_SCRIPT }}
        />
      </head>
      <body className="min-h-screen overflow-x-clip bg-white text-[#0C2D48] antialiased">
        <WebMcpProvider />
        {children}
      </body>
    </html>
  );
}
