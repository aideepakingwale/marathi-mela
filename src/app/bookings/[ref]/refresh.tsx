"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Re-checks the booking every 3 seconds for up to a minute while the payment webhook arrives. */
export function RefreshWhilePending() {
  const router = useRouter();
  useEffect(() => {
    let n = 0;
    const t = setInterval(() => {
      n += 1;
      router.refresh();
      if (n >= 20) clearInterval(t);
    }, 3000);
    return () => clearInterval(t);
  }, [router]);
  return null;
}
