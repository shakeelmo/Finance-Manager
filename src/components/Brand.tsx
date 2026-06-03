"use client";

import Image from "next/image";
import Link from "next/link";

type BrandProps = {
  compact?: boolean;
};

export function Brand({ compact = false }: BrandProps) {
  return (
    <Link href="/dashboard" className="flex min-w-0 items-center gap-3">
      <div className={`relative shrink-0 overflow-hidden rounded-md border border-zinc-200 bg-white ${compact ? "h-10 w-16" : "h-12 w-20"}`}>
        <Image
          src="/smartuniit-logo.png"
          alt="Smart Universe Com and IT"
          fill
          sizes={compact ? "64px" : "80px"}
          className="object-contain p-1"
          priority
        />
      </div>
      <div className="min-w-0">
        <p className={`truncate font-semibold leading-tight text-zinc-950 ${compact ? "text-sm" : "text-sm"}`}>Smart Universe</p>
        <p className="truncate text-xs text-zinc-500">Com &amp; IT Finance Manager</p>
      </div>
    </Link>
  );
}
