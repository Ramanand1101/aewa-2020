import { apiFetch } from "@/lib/api";

// Online payment, through whichever gateway the backend is running on
// (Cashfree or Razorpay — it says which in the order it opens). The backend
// fixes the amount and opens the order; this starts that gateway's checkout
// and the payer lands on /payment/status?order_id=… where the backend
// confirms the payment with the gateway before recording it.
const CASHFREE_SDK = "https://sdk.cashfree.com/js/v3/cashfree.js";
const RAZORPAY_SDK = "https://checkout.razorpay.com/v1/checkout.js";
const SECRET_KEY = (orderId) => `aewa_pg_${orderId}`;

// Loads a checkout script once, resolving with the global it defines.
function loadScript(src, globalName) {
  if (typeof window === "undefined") return Promise.reject(new Error("No browser"));
  if (window[globalName]) return Promise.resolve(window[globalName]);
  loadScript._p ||= {};
  loadScript._p[globalName] ||= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => (window[globalName] ? resolve(window[globalName]) : reject(new Error("Payment script did not load")));
    script.onerror = () => {
      loadScript._p[globalName] = null;
      reject(new Error("Could not load the payment page. Please check your internet and try again."));
    };
    document.head.appendChild(script);
  });
  return loadScript._p[globalName];
}

/** Whether payment-config says to pay online instead of QR + screenshot. */
export function gatewayEnabled(cfg) {
  return Boolean(cfg?.gateway?.enabled);
}

/**
 * Opens an order at `path` (/api/pg/orders, /orders/registration or
 * /orders/guest) and starts the active gateway's checkout. Only returns (by
 * throwing) if it couldn't get that far.
 */
export async function payOnline(path, body) {
  const order = await apiFetch(path, { method: "POST", body: JSON.stringify(body) });
  // Only this browser gets to log in to a newly registered account after
  // paying — the status page sends this back to prove it.
  try {
    sessionStorage.setItem(SECRET_KEY(order.orderId), order.secret);
  } catch {
    // storage blocked — the payment still completes; they log in by hand
  }
  const checkout = order.checkout || {};
  const provider = order.provider || checkout.provider || "cashfree";

  if (provider === "razorpay") {
    await payWithRazorpay(order, checkout);
  } else {
    const Cashfree = await loadScript(CASHFREE_SDK, "Cashfree");
    await Cashfree({ mode: checkout.mode || order.mode }).checkout({
      paymentSessionId: checkout.paymentSessionId,
      redirectTarget: "_self"
    });
  }
}

// Razorpay Checkout opens as a modal; however it ends (paid, failed or
// closed), send the payer to the status page, which confirms with Razorpay
// and shows the real outcome.
async function payWithRazorpay(order, checkout) {
  const Razorpay = await loadScript(RAZORPAY_SDK, "Razorpay");
  // Carry the gateway's own failure reason (e.g. "this business is not allowed
  // to accept payments on this website") to the status page so the payer sees
  // exactly why it failed instead of a generic message.
  const goStatus = (reason) => {
    const base = `/payment/status?order_id=${encodeURIComponent(order.orderId)}`;
    window.location.href = reason ? `${base}&err=${encodeURIComponent(reason)}` : base;
  };
  const rzp = new Razorpay({
    key: checkout.keyId,
    order_id: checkout.razorpayOrderId,
    amount: Math.round(Number(checkout.amount) * 100),
    currency: "INR",
    name: "AEWA",
    description: checkout.note || "AEWA payment",
    prefill: {
      name: checkout.prefill?.name || "",
      email: checkout.prefill?.email || "",
      contact: checkout.prefill?.contact || ""
    },
    theme: { color: "#15803d" },
    // On mobile, Razorpay defaults UPI to app-intent buttons (scanning a QR
    // on your own screen with your own camera isn't practical). This adds an
    // explicit "Pay with UPI QR" block above the defaults, so anyone who
    // still wants to scan it (e.g. pay from a different phone) can.
    config: {
      display: {
        blocks: {
          qr: { name: "Pay with UPI QR", instruments: [{ method: "upi", flows: ["qr"] }] }
        },
        sequence: ["block.qr", "other"],
        preferences: { show_default_blocks: true }
      }
    },
    handler: () => goStatus(),
    modal: { ondismiss: () => goStatus() }
  });
  rzp.on("payment.failed", (resp) => {
    const e = resp?.error || {};
    goStatus(e.description || e.reason || "Payment failed. Please try again.");
  });
  rzp.open();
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
