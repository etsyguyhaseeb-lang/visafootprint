import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Your VisaFootprint report",
  robots: { index: false, follow: false, nocache: true },
};

export default function ResultLayout({ children }: { children: React.ReactNode }) {
  return children;
}
