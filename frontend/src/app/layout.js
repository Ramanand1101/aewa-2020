import "./globals.css";
import { Plus_Jakarta_Sans, Yantramanav, Mukta, Baloo_2 } from "next/font/google";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import BottomNav from "@/components/BottomNav";
import PWARegister from "@/components/PWARegister";
import { LanguageProvider } from "@/lib/LanguageContext";

// Latin type — Plus Jakarta Sans: humanist-geometric, friendly, wide weight range.
// (var name kept as --font-onest so the Tailwind theme + globals don't need touching.)
const onest = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-onest", display: "swap" });
// Devanagari headings — Yantramanav: firm, slightly technical Devanagari sans.
const notoSerifDev = Yantramanav({
  subsets: ["devanagari", "latin"],
  weight: ["300", "400", "500", "700"],
  variable: "--font-noto-serif-dev",
  display: "swap"
});
// Devanagari body — Mukta: clean, even-colour UI face that pairs with Plus Jakarta Sans.
const notoSansDev = Mukta({
  subsets: ["devanagari", "latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-noto-sans-dev",
  display: "swap"
});
// Chunky Devanagari display face for the hero heading.
const hero = Baloo_2({ subsets: ["devanagari", "latin"], weight: ["600", "700", "800"], variable: "--font-hero", display: "swap" });

export const metadata = {
  applicationName: "AEWA",
  title: "Agriculture Employee Association (AEWA) | एग्रीकल्चर एम्प्लॉई एसोसिएशन",
  description:
    "AEWA एक पंजीकृत सामाजिक सहयोग टीम है जो सदस्यों की आकस्मिक मृत्यु, गंभीर बीमारी और बेटियों की शादी में आर्थिक सहायता प्रदान करती है। पंजीकरण संख्या: FAI/01041/2020-2021",
  keywords: [
    "AEWA",
    "Agriculture Employee Association",
    "एग्रीकल्चर एम्प्लॉई एसोसिएशन",
    "सहयोग",
    "कन्यादान योजना",
    "मृत्यु सहायता"
  ],
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "AEWA"
  },
  formatDetection: { telephone: false },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" }
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }]
  }
};

export const viewport = {
  themeColor: "#84AF50",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover"
};

export default function RootLayout({ children }) {
  return (
    <html lang="hi" className={`${onest.variable} ${notoSerifDev.variable} ${notoSansDev.variable} ${hero.variable}`}>
      <body className="flex min-h-screen flex-col pb-14 sm:pb-0">
        <LanguageProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
          <BottomNav />
          <PWARegister />
        </LanguageProvider>
      </body>
    </html>
  );
}
