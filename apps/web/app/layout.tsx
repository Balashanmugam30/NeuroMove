import type { Metadata } from "next";
import "@fontsource-variable/inter/wght.css";
import "@fontsource-variable/manrope/wght.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "uplot/dist/uPlot.min.css";
import "./globals.css";
import "./nm.css";
import { AppShell } from "@/components/layout/AppShell";

export const metadata: Metadata = {
  title: "NeuroMove — EEG and Virtual Mobility Research",
  description:
    "Inspect recorded EEG, compare experimental models and review virtual robot decisions. Physical output is disabled.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-900 antialiased min-h-screen font-sans">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
