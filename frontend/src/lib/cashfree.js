import { apiFetch } from "@/lib/api";

// Online payment through Cashfree. The backend opens the order (fixing the
// amount itself) and hands back a payment session; this sends the payer to
// Cashfree's checkout, which returns them to /payment/status?order_id=…
// where the backend confirms the payment with Cashfree before recording it.
const SDK_URL = "https://sdk.cashfree.com/js/v3/cashfree.js";
const SECRET_KEY = (orderId) => `aewa_pg_${orderId}`;

let sdkPromise = null;
function loadSdk() {
  if (typeof window === "undefined") return Promise.reject(new Error("No browser"));
  if (window.Cashfree) return Promise.resolve(window.Cashfree);
  sdkPromise ||= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SDK_URL;
    script.async = true;
    script.onload = () => (window.Cashfree ? resolve(window.Cashfree) : reject(new Error("Cashfree did not load")));
    script.onerror = () => {
      sdkPromise = null;
      reject(new Error("Could not load the payment page. Please check your internet and try again."));
    };
    document.head.appendChild(script);
  });
  return sdkPromise;
}

/** Whether payment-config says to pay online instead of QR + screenshot. */
export function gatewayEnabled(cfg) {
  return Boolean(cfg?.gateway?.enabled);
}

/**
 * Opens an order at `path` (/api/pg/orders, /orders/registration or
 * /orders/guest) and goes to Cashfree's checkout. Only returns (by throwing)
 * if it couldn't get that far.
 */
export async function payOnline(path, body) {
  const [order, Cashfree] = await Promise.all([apiFetch(path, { method: "POST", body: JSON.stringify(body) }), loadSdk()]);
  // Only this browser gets to log in to a newly registered account after
  // paying — the status page sends this back to prove it.
  try {
    sessionStorage.setItem(SECRET_KEY(order.orderId), order.secret);
  } catch {
    // storage blocked — the payment still completes; they log in by hand
  }
  await Cashfree({ mode: order.mode }).checkout({ paymentSessionId: order.paymentSessionId, redirectTarget: "_self" });
}

export function orderSecret(orderId) {
  try {
    return sessionStorage.getItem(SECRET_KEY(orderId)) || "";
  } catch {
    return "";
  }
}

export function forgetOrder(orderId) {
  try {
    sessionStorage.removeItem(SECRET_KEY(orderId));
  } catch {
    // ignore
  }
}
