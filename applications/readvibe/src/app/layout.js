import { Suspense } from "react";
import { DM_Serif_Display, Manrope } from "next/font/google";
import "../styles/globals.css";
import ReduxProvider from "../redux/provider";
import AppFrame from "../components/layout/AppFrame";

const dmSerif = DM_Serif_Display({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-dm-serif",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

export const metadata = {
  title: "ReadVibe — Find Your Next Read. Feel Your Next Vibe.",
  description: "Curated by feeling, powered by thoughtful AI. Track ongoing reads, explore emotional book matches, and generate 9:16 social story cards.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${dmSerif.variable} ${manrope.variable}`}>
      <body className="d-flex flex-column min-vh-100" style={{ backgroundColor: 'var(--rv-cream-paper)' }}>
        <ReduxProvider>
          <Suspense fallback={<div className="p-5 text-center">Loading page...</div>}>
            <AppFrame>{children}</AppFrame>
          </Suspense>
        </ReduxProvider>
      </body>
    </html>
  );
}
