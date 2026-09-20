"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiFetch, setSession } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";
import JoiningFeeInfo from "@/components/JoiningFeeInfo";
import CustomSelect from "@/components/CustomSelect";
import CategorySelect from "@/components/CategorySelect";
import PaymentProofUpload from "@/components/PaymentProofUpload";
import { BLOOD_GROUPS } from "@/lib/bloodGroup";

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
  paymentAmount: "",
  paymentOcrVerified: false,
  paymentTxnDuplicate: false,
  paymentAmountTooLow: false
};

export default function RegisterPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const [form, setForm] = useState(EMPTY_FORM);
  const [states, setStates] = useState([]);
  const [postingState, setPostingState] = useState("Uttar Pradesh");
  const [divisions, setDivisions] = useState([]);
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

  const POST_GROUPS = [
    {
      type: "A",
      label: t("register.postCategoryA"),
      posts: ["DRM", "ARM", "DSM", "RSM", "RM", "BM", "ZM", "ZSM", "AGM", "GM", "VP", "CO", "State Head", "PD Incharge", "Zone Incharge (East/West/Central)", "etc. & equivalent posts"]
    },
    {
      type: "B",
      label: t("register.postCategoryB"),
      posts: ["ASM", "AM", "AASM", "TM", "TSM", "TBL", "TL", "BE", "BMD", "etc. & equivalent posts"]
    },
    {
      type: "C",
      label: t("register.postCategoryC"),
      posts: ["ST", "SR", "SO", "SSO", "TE", "TSR", "SE", "SSE", "DO", "MO", "MDO (Confirm Emp)", "Accountant", "etc. & equivalent posts"]
    },
    {
      type: "D",
      label: t("register.postCategoryD"),
      posts: ["FA", "FDA", "FO", "MDR", "SCO", "CDO", "SDA", "NFA", "MDO (Non Confirm Emp)", "etc. & equivalent posts"]
    }
  ];

  function selectCategory(type) {
    setForm((f) => ({ ...f, userType: type }));
  }

  const GENDERS = [
    { value: "Male", label: t("register.genderMale") },
    { value: "Female", label: t("register.genderFemale") }
  ];

  function set(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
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

  function setDivisionValue(value) {
    setDivision(value);
    setForm((f) => ({ ...f, headQuarter: "", postingDistrict: "" }));
  }

  function setHeadQuarter(districtId) {
    const d = districts.find((x) => x._id === districtId);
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
    if (!postingState) {
      setDivisions([]);
      return;
    }
    apiFetch(`/api/locations/divisions?state=${encodeURIComponent(postingState)}`)
      .then((d) => setDivisions(d.divisions || []))
      .catch(() => setDivisions([]));
  }, [postingState]);

  useEffect(() => {
    // Some states don't have division data seeded yet — for those, skip the
    // division filter and just list every district in the state directly,
    // rather than leaving the member stuck with no way to pick a district.
    if (!postingState || (divisions.length > 0 && !division)) {
      setDistricts([]);
      return;
    }
    const divisionParam = divisions.length > 0 ? `&division=${encodeURIComponent(division)}` : "";
    apiFetch(`/api/locations/districts?state=${encodeURIComponent(postingState)}${divisionParam}`)
      .then((d) => setDistricts(d.districts || []))
      .catch(() => {});
  }, [postingState, division, divisions]);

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
            <label className="label">{t("register.designation")}</label>
            <input required className="input" value={form.designation} onChange={(e) => set("designation", e.target.value)} />
          </div>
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
          {!stateIsOther && divisions.length > 0 && (
            <div>
              <label className="label">{t("register.division")}</label>
              <CustomSelect
                options={divisions.map((d) => ({ value: d, label: d }))}
                value={division}
                onChange={setDivisionValue}
                placeholder={t("register.selectPlaceholder")}
              />
            </div>
          )}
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
          <div>
            <label className="label">{t("register.companyName")}</label>
            <input required className="input" value={form.companyName} onChange={(e) => set("companyName", e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label className="label">{t("register.selectType")}</label>
            <CategorySelect
              groups={POST_GROUPS}
              value={form.userType}
              onSelect={selectCategory}
              placeholder={t("register.selectPlaceholder")}
            />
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
          {form.userType && (
            <div className="sm:col-span-2">
              <JoiningFeeInfo
                userType={form.userType}
                screenshotUploaded={Boolean(form.paymentScreenshotUrl)}
                paymentProvided={Boolean(form.paymentScreenshotUrl && form.paymentTransactionId)}
              />
            </div>
          )}
          {form.userType && (
            <div className="sm:col-span-2">
              <PaymentProofUpload
                userType={form.userType}
                transactionId={form.paymentTransactionId}
                onTransactionIdChange={(v) => set("paymentTransactionId", v)}
                onScreenshotUploaded={(url) => set("paymentScreenshotUrl", url)}
                onOcrVerifiedChange={(v) => set("paymentOcrVerified", v)}
                onDuplicateChange={(v) => set("paymentTxnDuplicate", v)}
                onAmountTooLowChange={(v) => set("paymentAmountTooLow", v)}
                paidAmount={form.paymentAmount}
                onPaidAmountChange={(v) => set("paymentAmount", v)}
              />
            </div>
          )}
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

        <div>
          <label className="label">{t("register.referralSource")}</label>
          <input required className="input" value={form.referralSource} onChange={(e) => set("referralSource", e.target.value)} />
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

        <button type="submit" className="btn-primary w-full" disabled={loading}>
          {loading ? t("register.submitting") : t("register.submit")}
        </button>

        <p className="text-center text-sm text-ink/60">
          {t("register.haveAccount")}{" "}
          <Link href="/login" className="font-semibold text-saffron">{t("register.loginLink")}</Link>
        </p>
      </form>
    </div>
  );
}
