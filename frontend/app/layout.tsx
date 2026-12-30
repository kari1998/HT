import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Bricolage_Grotesque, Public_Sans } from "next/font/google";
import { Suspense } from "react";
import Sidebar from "./sidebar";
import "./globals.css";

const body = Public_Sans({ variable: "--font-body", subsets: ["latin"] });
const heading = Bricolage_Grotesque({ variable: "--font-heading", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "HT",
  description: "Studio management for audio and video studios",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${body.variable} ${heading.variable} h-full antialiased`}>
      <body className="min-h-full">
        <ClerkProvider>
          <div className="min-h-screen md:flex">
            <Suspense fallback={null}>
              <Sidebar />
            </Suspense>
            <div className="min-w-0 flex-1">{children}</div>
          </div>
        </ClerkProvider>
      </body>
    </html>
  );
}