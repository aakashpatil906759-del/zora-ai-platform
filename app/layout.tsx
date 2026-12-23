import type { Metadata } from "next";
import "./globals.css";
import "./pilot.css";

export const metadata: Metadata = {
  title: "Zora — AI talent intelligence for India",
  description:
    "An AI-powered talent network connecting India's technology professionals with startups through contextual interviews, practical skill evidence and explainable matching.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
