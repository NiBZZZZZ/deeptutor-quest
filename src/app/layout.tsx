import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DeepTutor Quest",
  description:
    "Adaptive mastery tutor for curious kids across Math, Logic, Science, Engineering & Rhetoric.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
