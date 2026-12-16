import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";
import { KamishThemeProvider } from "@/components/theme/kamish-theme-provider";
import { WebVitalsReporter } from "@/components/observability/web-vitals-reporter";
import "./globals.css";

const geistSans = Geist({
  subsets: ["latin"],
  variable: "--font-geist-sans",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "KAMISH — Software Developer Career, Roadmaps, DSA & AI Ecosystem",
  description:
    "Interactive developer roadmaps, pattern-based DSA & coding assessments, system design, project milestones, placement preparation, and Groq-powered AI learning guidance.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} dark`}
      data-palette="midnight-indigo"
      data-density="comfortable"
      data-font-scale="default"
      data-radius-style="rounded"
      data-motion="full"
    >
      <body className="min-h-screen font-sans antialiased">
        <KamishThemeProvider>
          <WebVitalsReporter />
          {children}
          <Toaster position="bottom-right" richColors closeButton />
        </KamishThemeProvider>
      </body>
    </html>
  );
}
