import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/theme-provider";
import { Providers } from "@/components/providers";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "CloudCost Optimizer — AWS Waste & Anomaly Dashboard",
  description:
    "Visualize AWS wasted spend, detect cost anomalies, and trigger one-click cleanup recommendations. A modern SaaS cost-optimization dashboard built with Next.js, Tailwind, shadcn/ui, Recharts, and Framer Motion.",
  keywords: [
    "AWS",
    "cloud cost optimization",
    "FinOps",
    "cost anomaly detection",
    "orphaned resources",
    "Next.js",
    "shadcn/ui",
    "Recharts",
  ],
  authors: [{ name: "CloudCost Optimizer" }],
  icons: {
    icon: "https://z-cdn.chatglm.cn/z-ai/static/logo.svg",
  },
  openGraph: {
    title: "CloudCost Optimizer",
    description:
      "AWS wasted-spend visibility, anomaly detection, and one-click cleanup.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground min-h-screen flex flex-col`}
      >
        <Providers>
          <ThemeProvider
            attribute="class"
            defaultTheme="dark"
            enableSystem
            disableTransitionOnChange
          >
            {children}
            <Toaster />
          </ThemeProvider>
        </Providers>
      </body>
    </html>
  );
}
