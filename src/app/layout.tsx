import type { Metadata } from "next";
import "@fontsource/courier-prime/400.css";
import "@fontsource/courier-prime/700.css";
import "@fontsource/newsreader/400.css";
import "@fontsource/newsreader/500.css";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import { AppShell } from "@/components/AppShell";
import { NotebookProvider } from "@/components/NotebookProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Worth It — Pocket Ledger",
  description:
    "A personal notebook for things you try, with dish-level verdicts and ten-second answers.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <NotebookProvider>
          <AppShell>{children}</AppShell>
        </NotebookProvider>
      </body>
    </html>
  );
}
