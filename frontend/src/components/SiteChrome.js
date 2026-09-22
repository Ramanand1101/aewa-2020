"use client";

import { usePathname } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import BottomNav from "@/components/BottomNav";

// Admin routes build their own complete header/sidebar/mobile-nav chrome —
// rendering the public Navbar/Footer/BottomNav around them too used to leave
// the public footer visible beneath the admin panel's fixed-position shell
// whenever the outer page was scrolled (the admin overlay covers the
// viewport but doesn't stop the page itself from being taller than it).
export default function SiteChrome({ children }) {
  const pathname = usePathname();
  const isAdmin = pathname?.startsWith("/admin");

  if (isAdmin) {
    return <main className="flex-1">{children}</main>;
  }

  return (
    <>
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
      <BottomNav />
    </>
  );
}
