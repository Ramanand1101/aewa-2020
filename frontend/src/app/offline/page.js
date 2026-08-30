export const metadata = { title: "Offline | AEWA" };

export default function OfflinePage() {
  return (
    <div className="section flex min-h-[60vh] flex-col items-center justify-center text-center">
      <img src="/icons/icon-192.png" alt="AEWA" className="logo-round h-20 w-20 rounded-full object-cover" />
      <h1 className="mt-6 text-2xl font-bold text-navy">आप ऑफ़लाइन हैं</h1>
      <p className="mt-2 max-w-sm text-navy/60">
        इंटरनेट कनेक्शन नहीं मिल रहा। कनेक्ट होते ही पेज दोबारा खुल जाएगा।
      </p>
      <p className="mt-1 max-w-sm text-sm text-navy/45">You are offline. This page will load once you are back online.</p>
    </div>
  );
}
