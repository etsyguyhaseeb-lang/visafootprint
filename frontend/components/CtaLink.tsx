"use client";
import Link from "next/link";
import { rdtTrack } from "@/lib/rdt";

interface Props {
  href: string;
  event: string;
  params?: Record<string, unknown>;
  className?: string;
  children: React.ReactNode;
}

export default function CtaLink({ href, event, params, className, children }: Props) {
  return (
    <Link href={href} className={className} onClick={() => rdtTrack(event, params)}>
      {children}
    </Link>
  );
}
