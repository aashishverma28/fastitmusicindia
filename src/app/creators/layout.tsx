import type { Metadata } from "next";
import "./creators.css";

export const metadata: Metadata = {
  title: {
    default: "Creator Portal | Fastit Music India",
    template: "%s | Creator Portal | Fastit Music India",
  },
  description:
    "Fastit Music India Creator Portal for Music Producers, Composers, and Lyricists.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function CreatorsPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className="creator-portal-root">{children}</div>;
}
