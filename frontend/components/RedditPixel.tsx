"use client";
import { usePathname } from "next/navigation";

// Ad pixels must never load on report pages (they show names and post text).
const BLOCKED_PREFIXES = ["/result", "/report"];

export default function RedditPixel() {
  const pathname = usePathname() ?? "";
  if (BLOCKED_PREFIXES.some((p) => pathname.startsWith(p))) return null;
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: `window.rdt=window.rdt||function(){window.rdt.sendEvent?window.rdt.sendEvent.apply(window.rdt,arguments):(window.rdt.callQueue=window.rdt.callQueue||[]).push(arguments)};window.rdt.callQueue=window.rdt.callQueue||[];rdt('init','a2_j6msvpujp3r0');rdt('track','PageVisit');` }} />
      <script async src="https://www.redditstatic.com/ads/pixel.js?pixel_id=a2_j6msvpujp3r0" />
    </>
  );
}
