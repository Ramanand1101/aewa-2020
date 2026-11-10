"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiFetch, setSession } from "@/lib/api";
import { getTranslation } from "@/lib/translations";
import JoiningFeeInfo from "@/components/JoiningFeeInfo";
import CustomSelect from "@/components/CustomSelect";
import TypeaheadInput from "@/components/TypeaheadInput";
import PaymentProofUpload from "@/components/PaymentProofUpload";
import { gatewayEnabled, payOnline } from "@/lib/cashfree";
import { BLOOD_GROUPS } from "@/lib/bloodGroup";
import { REGISTRATION_OPEN, REGISTRATION_REOPENS_AT } from "@/lib/features";

const EMPTY_FORM = {
  name: "",
  fatherOrHusbandName: "",
  pan: "",
  phone: "",
  userType: "",
  password: "",
  confirmPassword: "",
  dob: "",
  gender: "",
  bloodGroup: "",
  email: "",
  nomineeName: "",
  nomineeRelation: "",
  nomineeMobile: "",
  designation: "",
  headQuarter: "",
  subHeadquarter: "",
  postingBlock: "",
  state: "Uttar Pradesh",
  companyName: "",
  address: "",
  pincode: "",
  postingDistrict: "",
  referralSource: "",
  termsAccepted: false,
  paymentScreenshotUrl: "",
  paymentTransactionId: "",
  paymentTransactionIdCandidates: [],
  paymentAmount: "",
  paymentOcrVerified: false,
  paymentTxnDuplicate: false,
  paymentAmountTooLow: false
};

// The half-filled form is kept on this device, so leaving the page (back
// button, minimising the app, the phone killing the tab) doesn't lose it.
// Passwords and the payment proof are never saved: the screenshot is
// re-uploaded so it's checked again. Old drafts are dropped after a week.
const DRAFT_KEY = "aewa_register_draft";
const DRAFT_MAX_AGE = 7 * 24 * 60 * 60 * 1000;
const isDraftField = (key) => key !== "password" && key !== "confirmPassword" && !key.startsWith("payment");

function readDraft() {
  try {
    const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
    if (draft && Date.now() - draft.savedAt < DRAFT_MAX_AGE) return draft;
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    // storage blocked or corrupt — start empty
  }
  return null;
}

function clearDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    // ignore
  }
}

export default function RegisterPage() {
  return REGISTRATION_OPEN ? <RegisterForm /> : <RegistrationPaused />;
}

// Shown instead of the form while sign-ups are switched off (lib/features.js).
// Anything already typed stays saved on the device for when it reopens.
function RegistrationPaused() {
  return (
    <div className="section flex justify-center">
      <div className="card w-full max-w-xl text-center">
        <div className="round-full mx-auto flex h-16 w-16 items-center justify-center bg-saffron/15 text-saffron">
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 7v5l3 2" />
          </svg>
        </div>
        <h1 className="font-hi mt-4 text-2xl font-bold text-ink">नया रजिस्ट्रेशन कुछ समय के लिए रुका है</h1>
        <p className="font-hi mt-3 text-ink/70">
          हम रजिस्ट्रेशन और भुगतान की प्रक्रिया को और आसान व सुरक्षित बना रहे हैं। रजिस्ट्रेशन बहुत जल्द फिर से शुरू होगा — कृपया कुछ समय बाद दोबारा पधारें।
        </p>
        {REGISTRATION_REOPENS_AT && <ReopenCountdown at={REGISTRATION_REOPENS_AT} />}
        <p className="mt-3 text-sm text-ink/55">
          New registrations are paused for a short while as we make sign-up and payment simpler and more secure. Registration will
          reopen very soon — please check back later.
        </p>
        <p className="font-hi mt-4 text-sm text-ink/60">
          पहले से सदस्य हैं? आप हमेशा की तरह लॉगिन कर सकते हैं। किसी भी जानकारी के लिए अपनी मंडल (Divisional) टीम से संपर्क करें।
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/login" className="btn-primary px-6 py-2.5">
            लॉगिन / Login
          </Link>
          <Link href="/contact" className="round-full border border-ink/20 px-6 py-2.5 text-sm font-semibold text-ink hover:border-saffron hover:text-saffron">
            संपर्क करें / Contact
          </Link>
        </div>
      </div>
    </div>
  );
}

// Hours : minutes : seconds left until registration is due to reopen.
// Worked out only after mounting (the page is pre-rendered, so the server's
// clock would show the wrong time first).
function ReopenCountdown({ at }) {
  const target = new Date(at).getTime();
  const [now, setNow] = useState(null);

  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const left = now === null ? null : Math.max(0, target - now);
  const parts =
    left === null
      ? ["--", "--", "--"]
      : [Math.floor(left / 3600000), Math.floor(left / 60000) % 60, Math.floor(left / 1000) % 60].map((n) => String(n).padStart(2, "0"));
  const labels = [
    ["घंटे", "Hours"],
    ["मिनट", "Minutes"],
    ["सेकंड", "Seconds"]
  ];

  return (
    <div className="round-xl mx-auto mt-5 max-w-sm bg-cream/70 px-4 py-4">
      {left === 0 ? (
        <p className="font-hi font-semibold text-green">रजिस्ट्रेशन शुरू होने वाला है — कृपया थोड़ी देर में पेज रिफ्रेश करें।</p>
      ) : (
        <>
          <p className="font-hi text-sm font-semibold text-ink/70">रजिस्ट्रेशन फिर से शुरू होने में / Reopens in</p>
          <div className="mt-2 flex justify-center gap-3">
            {parts.map((value, i) => (
              <div key={labels[i][1]} className="round-lg min-w-[4.5rem] bg-white px-2 py-2 shadow-sm ring-1 ring-ink/10">
                <p className="text-3xl font-extrabold tabular-nums text-saffron">{value}</p>
                <p className="font-hi text-[11px] text-ink/55">
                  {labels[i][0]} / {labels[i][1]}
                </p>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function RegisterForm() {
  const router = useRouter();
  // This page always renders in English regardless of the site-wide
  // language toggle — t() here is pinned to "en" rather than coming from
  // useLanguage(), so switching the navbar's language elsewhere doesn't
  // flip this form's own labels.
  const t = (key) => getTranslation(key, "en");
  const [form, setForm] = useState(EMPTY_FORM);
  const [designations, setDesignations] = useState([]);
  const [states, setStates] = useState([]);
  const [postingState, setPostingState] = useState("Uttar Pradesh");
  const [division, setDivision] = useState("");
  const [districts, setDistricts] = useState([]);
  const [blocks, setBlocks] = useState([]);
  const [subHeadquarterIsOther, setSubHeadquarterIsOther] = useState(false);
  const [stateIsOther, setStateIsOther] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(null);
  const [loading, setLoading] = useState(false);
  // false until the saved draft (if any) has been restored, so the empty
  // first render doesn't overwrite it.
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [draftRestored, setDraftRestored] = useState(false);
  // payment-config: with the online gateway on, the fee is paid on
  // Cashfree's page after the form is checked — no QR or screenshot here.
  const [payCfg, setPayCfg] = useState(null);
  const online = gatewayEnabled(payCfg);

  useEffect(() => {
    apiFetch("/api/payment-config")
      .then((d) => setPayCfg(d.config))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const draft = readDraft();
    if (draft) {
      setForm((f) => ({ ...f, ...draft.form }));
      setPostingState(draft.postingState ?? "Uttar Pradesh");
      setDivision(draft.division || "");
      setStateIsOther(Boolean(draft.stateIsOther));
      setSubHeadquarterIsOther(Boolean(draft.subHeadquarterIsOther));
      setDraftRestored(true);
    }
    setDraftLoaded(true);
  }, []);

  useEffect(() => {
    if (!draftLoaded || success) return;
    const saved = Object.fromEntries(Object.entries(form).filter(([key]) => isDraftField(key)));
    // Nothing typed yet — keep no draft, so the next visit doesn't claim to
    // have restored one.
    if (Object.entries(saved).every(([key, value]) => value === EMPTY_FORM[key])) return clearDraft();
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({ savedAt: Date.now(), form: saved, postingState, division, stateIsOther, subHeadquarterIsOther })
      );
    } catch {
      // storage full or blocked — the form still works, just isn't kept
    }
  }, [draftLoaded, success, form, postingState, division, stateIsOther, subHeadquarterIsOther]);

  function startOver() {
    clearDraft();
    setForm(EMPTY_FORM);
    setPostingState("Uttar Pradesh");
    setDivision("");
    setStateIsOther(false);
    setSubHeadquarterIsOther(false);
    setDraftRestored(false);
  }

  const GENDERS = [
    { value: "Male", label: t("register.genderMale") },
    { value: "Female", label: t("register.genderFemale") }
  ];

  function set(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  // Picking (or typing an exact match of) a known designation auto-fills
  // its membership category — the member no longer has to separately
  // figure out which of A/B/C/D their own post falls under.
  function setDesignation(value) {
    const category = designationToCategory[value];
    setForm((f) => ({ ...f, designation: value, ...(category ? { userType: category } : {}) }));
  }

  const OTHER = "__other__";

  function setStateValue(value) {
    if (value === OTHER) {
      setStateIsOther(true);
      setPostingState("");
      setDivision("");
      setForm((f) => ({ ...f, state: "", headQuarter: "", postingDistrict: "" }));
      return;
    }
    setStateIsOther(false);
    setPostingState(value);
    setDivision("");
    setForm((f) => ({ ...f, state: value, headQuarter: "", postingDistrict: "" }));
  }

  function setHeadQuarter(districtId) {
    const d = districts.find((x) => x._id === districtId);
    // Division isn't picked separately anymore — it's whatever division the
    // chosen Head Quarter (district) actually belongs to.
    setDivision(d?.division || "");
    setSubHeadquarterIsOther(false);
    setForm((f) => ({ ...f, postingDistrict: districtId, headQuarter: d?.name || "", subHeadquarter: "", postingBlock: "" }));
  }

  function setSubHeadquarterValue(blockId) {
    const b = blocks.find((x) => x._id === blockId);
    setForm((f) => ({ ...f, postingBlock: blockId, subHeadquarter: b?.name || "" }));
  }

  useEffect(() => {
    apiFetch("/api/locations/states")
      .then((d) => setStates(d.states || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    apiFetch("/api/designations")
      .then((d) => setDesignations(d.designations || []))
      .catch(() => setDesignations([]));
  }, []);

  // "Short - Full" suggestion string per designation (admin-managed, see
  // /admin/designations) -> its category, so picking one auto-sets the
  // membership category instead of making the applicant pick it separately.
  const designationSuggestions = designations.map((d) => (d.shortForm === d.fullForm ? d.shortForm : `${d.shortForm} - ${d.fullForm}`));
  const designationToCategory = Object.fromEntries(
    designations.map((d) => [d.shortForm === d.fullForm ? d.shortForm : `${d.shortForm} - ${d.fullForm}`, d.category])
  );

  useEffect(() => {
    // Head Quarter lists every district in the state directly — Division is
    // derived from whichever one gets picked (see setHeadQuarter), not
    // picked first to narrow this list.
    if (!postingState) {
      setDistricts([]);
      return;
    }
    apiFetch(`/api/locations/districts?state=${encodeURIComponent(postingState)}`)
      .then((d) => setDistricts(d.districts || []))
      .catch(() => {});
  }, [postingState]);

  useEffect(() => {
    if (!form.postingDistrict) {
      setBlocks([]);
      return;
    }
    apiFetch(`/api/locations/districts/${form.postingDistrict}/blocks`)
      .then((d) => setBlocks(d.blocks || []))
      .catch(() => setBlocks([]));
  }, [form.postingDistrict]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (!form.userType) {
      setError(t("register.postRequired"));
      return;
    }
    if (form.userType === "D" && !form.subHeadquarter.trim()) {
      setError(t("register.subHeadquarterRequired"));
      return;
    }
    if (!form.state || !form.headQuarter) {
      setError(t("register.districtRequired"));
      return;
    }
    if (!form.gender) {
      setError(t("register.genderRequired"));
      return;
    }
    if (!form.bloodGroup) {
      setError(t("register.bloodGroupRequired"));
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError(t("register.passwordMismatch"));
      return;
    }
    if (online) {
      if (!form.termsAccepted) {
        setError(t("register.termsRequired"));
        return;
      }
      setLoading(true);
      try {
        // The form is saved with the order on the server; the account is
        // created once Cashfree confirms the payment (/payment/status).
        const fields = Object.fromEntries(Object.entries(form).filter(([key]) => !key.startsWith("payment")));
        await payOnline("/api/pg/orders/registration", fields);
      } catch (err) {
        setError(err.message || t("register.defaultError"));
        setLoading(false);
      }
      return;
    }
    if (form.paymentTxnDuplicate) {
      setError(t("register.txnDuplicate"));
      return;
    }
    if (form.paymentAmountTooLow) {
      setError(t("register.paidAmountTooLowGeneric"));
      return;
    }
    if (!form.paymentScreenshotUrl || !form.paymentTransactionId) {
      setError(t("register.paymentRequired"));
      return;
    }
    if (!form.termsAccepted) {
      setError(t("register.termsRequired"));
      return;
    }

    setLoading(true);
    try {
      const data = await apiFetch("/api/auth/register", { method: "POST", body: JSON.stringify(form) });
      setSession(data.token, data.user);
      clearDraft();
      setSuccess(data.user.membershipId);
      setTimeout(() => router.push("/dashboard"), 1500);
    } catch (err) {
      setError(err.message || t("register.defaultError"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="section flex justify-center">
      <form onSubmit={handleSubmit} className="card w-full max-w-3xl space-y-4">
        <h1 className="text-2xl font-bold text-ink">{t("register.title")}</h1>
        <p className="font-hi text-sm text-ink/60">{t("register.subtitle")}</p>
        {draftRestored && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-green/5 px-3 py-2 text-sm text-ink/70">
            <span>{t("register.draftRestored")}</span>
            <button type="button" onClick={startOver} className="font-semibold text-saffron underline">
              {t("register.draftClear")}
            </button>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">{t("register.name")}</label>
            <input required className="input" value={form.name} onChange={(e) => set("name", e.target.value)} />
          </div>
          <div>
            <label className="label">{t("register.fatherOrHusband")}</label>
            <input required className="input" value={form.fatherOrHusbandName} onChange={(e) => set("fatherOrHusbandName", e.target.value)} />
          </div>

          <div>
            <label className="label">{t("register.pan")}</label>
            <input
              required
              pattern="[A-Za-z]{5}[0-9]{4}[A-Za-z]{1}"
              maxLength={10}
              className="input uppercase"
              value={form.pan}
              onChange={(e) => set("pan", e.target.value.toUpperCase())}
            />
          </div>

          <div>
            <label className="label">{t("register.mobile")}</label>
            <input required pattern="\d{10}" maxLength={10} className="input" value={form.phone} onChange={(e) => set("phone", e.target.value.replace(/\D/g, ""))} />
          </div>
          <div>
            <label className="label">{t("register.dob")}</label>
            <input required type="date" className="input" value={form.dob} onChange={(e) => set("dob", e.target.value)} />
          </div>

          <div>
            <label className="label">{t("register.password")}</label>
            <div className="relative">
              <input required type={showPassword ? "text" : "password"} minLength={6} className="input pr-16" value={form.password} onChange={(e) => set("password", e.target.value)} />
              <button type="button" onClick={() => setShowPassword((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-ink/50">
                {showPassword ? t("register.hide") : t("register.show")}
              </button>
            </div>
            <p className="mt-1 text-xs text-ink/50">{t("register.passwordHint")}</p>
          </div>
          <div>
            <label className="label">{t("register.confirmPassword")}</label>
            <div className="relative">
              <input required type={showConfirmPassword ? "text" : "password"} minLength={6} className="input pr-16" value={form.confirmPassword} onChange={(e) => set("confirmPassword", e.target.value)} />
              <button type="button" onClick={() => setShowConfirmPassword((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-ink/50">
                {showConfirmPassword ? t("register.hide") : t("register.show")}
              </button>
            </div>
          </div>

          <div>
            <label className="label">{t("register.gender")}</label>
            <CustomSelect
              options={GENDERS}
              value={form.gender}
              onChange={(v) => set("gender", v)}
              placeholder={t("register.selectPlaceholder")}
            />
          </div>
          <div>
            <label className="label">{t("register.bloodGroup")}</label>
            <CustomSelect
              options={BLOOD_GROUPS}
              value={form.bloodGroup}
              onChange={(v) => set("bloodGroup", v)}
              placeholder={t("register.selectPlaceholder")}
            />
          </div>
          <div>
            <label className="label">{t("register.email")}</label>
            <input required type="email" className="input" value={form.email} onChange={(e) => set("email", e.target.value)} />
          </div>

          <div>
            <label className="label">{t("register.nomineeName")}</label>
            <input required className="input" value={form.nomineeName} onChange={(e) => set("nomineeName", e.target.value)} />
          </div>
          <div>
            <label className="label">{t("register.nomineeRelation")}</label>
            <input required className="input" value={form.nomineeRelation} onChange={(e) => set("nomineeRelation", e.target.value)} />
          </div>

          <div>
            <label className="label">{t("register.nomineeMobile")}</label>
            <input required pattern="\d{10}" maxLength={10} className="input" value={form.nomineeMobile} onChange={(e) => set("nomineeMobile", e.target.value.replace(/\D/g, ""))} />
          </div>
        </div>

        <div>
          <label className="label">{t("register.address")}</label>
          <input required className="input" value={form.address} onChange={(e) => set("address", e.target.value)} />
        </div>

        <div>
          <label className="label">{t("register.pincode")}</label>
          <input required pattern="\d{6}" maxLength={6} className="input sm:max-w-xs" value={form.pincode} onChange={(e) => set("pincode", e.target.value.replace(/\D/g, ""))} />
        </div>

        {/* Work details: state, company, posting and category (which sets the joining fee and payment). */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">{t("register.companyState")}</label>
            {stateIsOther ? (
              <div className="space-y-1">
                <input
                  required
                  className="input"
                  placeholder={t("register.typeStateName")}
                  value={form.state}
                  onChange={(e) => set("state", e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setStateValue("Uttar Pradesh")}
                  className="text-xs font-semibold text-saffron underline"
                >
                  {t("register.chooseFromList")}
                </button>
              </div>
            ) : (
              <CustomSelect
                options={[...states.map((s) => ({ value: s, label: s })), { value: OTHER, label: t("register.otherState") }]}
                value={form.state}
                onChange={setStateValue}
                placeholder={t("register.selectPlaceholder")}
              />
            )}
          </div>
          <div>
            <label className="label">{t("register.companyName")}</label>
            <input required className="input" value={form.companyName} onChange={(e) => set("companyName", e.target.value)} />
          </div>
          <div>
            <label className="label">{t("register.designation")}</label>
            <TypeaheadInput
              options={designationSuggestions}
              value={form.designation}
              onChange={setDesignation}
            />
          </div>
          <div>
            <label className="label">{t("register.headQuarter")}</label>
            {stateIsOther ? (
              <input
                required
                className="input"
                placeholder={t("register.typeHeadQuarter")}
                value={form.headQuarter}
                onChange={(e) => set("headQuarter", e.target.value)}
              />
            ) : (
              <CustomSelect
                options={districts.map((d) => ({ value: d._id, label: d.name }))}
                value={form.postingDistrict}
                onChange={setHeadQuarter}
                placeholder={t("register.selectPlaceholder")}
              />
            )}
          </div>
          {form.userType === "D" && (
            <div className="sm:col-span-2">
              <label className="label">{t("register.subHeadquarter")}</label>
              {blocks.length > 0 && !subHeadquarterIsOther ? (
                <div className="space-y-1">
                  <CustomSelect
                    options={blocks.map((b) => ({ value: b._id, label: b.name }))}
                    value={form.postingBlock}
                    onChange={setSubHeadquarterValue}
                    placeholder={t("register.selectPlaceholder")}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setSubHeadquarterIsOther(true);
                      setForm((f) => ({ ...f, subHeadquarter: "", postingBlock: "" }));
                    }}
                    className="text-xs font-semibold text-saffron underline"
                  >
                    {t("register.otherState")}
                  </button>
                </div>
              ) : (
                <div className="space-y-1">
                  <input
                    required
                    className="input"
                    placeholder={t("register.subHeadquarterPlaceholder")}
                    value={form.subHeadquarter}
                    onChange={(e) => set("subHeadquarter", e.target.value)}
                  />
                  {blocks.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSubHeadquarterIsOther(false)}
                      className="text-xs font-semibold text-saffron underline"
                    >
                      {t("register.chooseFromList")}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
          {!stateIsOther && (
            <div>
              <label className="label">{t("register.division")}</label>
              <input
                readOnly
                disabled
                className="input cursor-not-allowed bg-ink/5 text-ink/60"
                placeholder={t("register.divisionAutoFill")}
                value={division}
              />
            </div>
          )}
          <div>
            <label className="label">{t("register.selectType")}</label>
            <input
              readOnly
              disabled
              className="input cursor-not-allowed bg-ink/5 text-ink/60"
              placeholder={t("register.categoryAutoFill")}
              value={form.userType ? t(`register.postCategory${form.userType}`) : ""}
            />
          </div>
          {form.userType && (
            <div className="sm:col-span-2">
              <JoiningFeeInfo
                langOverride="en"
                userType={form.userType}
                screenshotUploaded={Boolean(form.paymentScreenshotUrl)}
                paymentProvided={Boolean(form.paymentScreenshotUrl && form.paymentTransactionId)}
              />
            </div>
          )}
          {form.userType && !online && (
            <div className="sm:col-span-2">
              <PaymentProofUpload
                langOverride="en"
                userType={form.userType}
                transactionId={form.paymentTransactionId}
                onTransactionIdChange={(v) => set("paymentTransactionId", v)}
                onIdCandidatesChange={(v) => set("paymentTransactionIdCandidates", v)}
                onScreenshotUploaded={(url) => set("paymentScreenshotUrl", url)}
                onOcrVerifiedChange={(v) => set("paymentOcrVerified", v)}
                onDuplicateChange={(v) => set("paymentTxnDuplicate", v)}
                onAmountTooLowChange={(v) => set("paymentAmountTooLow", v)}
                paidAmount={form.paymentAmount}
                onPaidAmountChange={(v) => set("paymentAmount", v)}
              />
            </div>
          )}
        </div>

        <div>
          <label className="label">{t("register.referralSource")}</label>
          <input
            required
            className="input"
            placeholder={t("register.referralSourcePlaceholder")}
            value={form.referralSource}
            onChange={(e) => set("referralSource", e.target.value)}
          />
        </div>

        <label className="flex items-center gap-2 text-sm text-ink/70">
          <input type="checkbox" required checked={form.termsAccepted} onChange={(e) => set("termsAccepted", e.target.checked)} />
          {t("register.termsAccept")}
        </label>

        {error && <p className="text-sm font-semibold text-red-600">{error}</p>}
        {success && (
          <p className="text-sm font-semibold text-green">
            {t("register.successPrefix")} {success}
          </p>
        )}

        {online && <p className="text-center text-xs text-ink/60">{t("pay.registerNote")}</p>}
        <button type="submit" className="btn-primary w-full" disabled={loading}>
          {loading
            ? online
              ? t("pay.starting")
              : t("register.submitting")
            : online
              ? `${t("pay.registerAndPay")}${form.userType && payCfg?.joiningFees?.[form.userType] ? ` — ₹${Number(payCfg.joiningFees[form.userType]).toLocaleString("en-IN")}` : ""}`
              : t("register.submit")}
        </button>

        <p className="text-center text-sm text-ink/60">
          {t("register.haveAccount")}{" "}
          <Link href="/login" className="font-semibold text-saffron">{t("register.loginLink")}</Link>
        </p>
      </form>
    </div>
  );
}
