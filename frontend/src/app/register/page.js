"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiFetch, setSession } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";
import JoiningFeeInfo from "@/components/JoiningFeeInfo";

const EMPTY_FORM = {
  name: "",
  fatherOrHusbandName: "",
  aadhaarNumber: "",
  pan: "",
  phone: "",
  userType: "",
  post: "",
  password: "",
  confirmPassword: "",
  dob: "",
  gender: "",
  email: "",
  nomineeName: "",
  nomineeRelation: "",
  nomineeMobile: "",
  profession: "",
  workplace: "",
  workingDistrict: "",
  address: "",
  pincode: "",
  postingDistrict: "",
  postingBlock: "",
  referralSource: "",
  termsAccepted: false
};

export default function RegisterPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const [form, setForm] = useState(EMPTY_FORM);
  const [districts, setDistricts] = useState([]);
  const [postingBlocks, setPostingBlocks] = useState([]);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(null);
  const [loading, setLoading] = useState(false);

  const POST_GROUPS = [
    { type: "A", label: t("register.userTypeA"), posts: ["DRM", "RM", t("register.postAbove")] },
    { type: "B", label: t("register.userTypeB"), posts: ["TSM", "TE", "AM", "ASM"] },
    { type: "C", label: t("register.userTypeC"), posts: ["ST", "SR", "SO", "SSO", "SE"] },
    { type: "D", label: t("register.userTypeD"), posts: ["MDO", "FA", t("register.postOtherNonConfirm")] }
  ];

  function setPost(postValue, type) {
    setForm((f) => ({ ...f, post: postValue, userType: type }));
  }

  const GENDERS = [
    { value: "Male", label: t("register.genderMale") },
    { value: "Female", label: t("register.genderFemale") }
  ];

  function set(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  function setPostingDistrict(value) {
    setForm((f) => ({ ...f, postingDistrict: value, postingBlock: "" }));
  }

  useEffect(() => {
    apiFetch("/api/locations/districts")
      .then((d) => setDistricts(d.districts || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!form.postingDistrict) {
      setPostingBlocks([]);
      return;
    }
    apiFetch(`/api/locations/districts/${form.postingDistrict}/blocks`)
      .then((d) => setPostingBlocks(d.blocks || []))
      .catch(() => setPostingBlocks([]));
  }, [form.postingDistrict]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (form.password !== form.confirmPassword) {
      setError(t("register.passwordMismatch"));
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
        <h1 className="text-2xl font-bold text-navy">{t("register.title")}</h1>
        <p className="font-hi text-sm text-navy/60">{t("register.subtitle")}</p>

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
            <label className="label">{t("register.aadhaar")}</label>
            <input required pattern="\d{12}" maxLength={12} className="input" value={form.aadhaarNumber} onChange={(e) => set("aadhaarNumber", e.target.value.replace(/\D/g, ""))} />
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
            <label className="label">{t("register.post")}</label>
            <select
              required
              className="input"
              value={form.post}
              onChange={(e) => {
                const selected = e.target.options[e.target.selectedIndex];
                setPost(e.target.value, selected.dataset.type || "");
              }}
            >
              <option value="">{t("register.selectPlaceholder")}</option>
              {POST_GROUPS.map((g) => (
                <optgroup key={g.type} label={g.label}>
                  {g.posts.map((p) => (
                    <option key={p} value={p} data-type={g.type}>{p}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
          {form.userType && (
            <div className="sm:col-span-2 lg:col-span-3">
              <JoiningFeeInfo userType={form.userType} />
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
              <button type="button" onClick={() => setShowPassword((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-navy/50">
                {showPassword ? t("register.hide") : t("register.show")}
              </button>
            </div>
          </div>
          <div>
            <label className="label">{t("register.confirmPassword")}</label>
            <div className="relative">
              <input required type={showConfirmPassword ? "text" : "password"} minLength={6} className="input pr-16" value={form.confirmPassword} onChange={(e) => set("confirmPassword", e.target.value)} />
              <button type="button" onClick={() => setShowConfirmPassword((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-navy/50">
                {showConfirmPassword ? t("register.hide") : t("register.show")}
              </button>
            </div>
          </div>

          <div>
            <label className="label">{t("register.gender")}</label>
            <select required className="input" value={form.gender} onChange={(e) => set("gender", e.target.value)}>
              <option value="">{t("register.selectPlaceholder")}</option>
              {GENDERS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
            </select>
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
          <div>
            <label className="label">{t("register.profession")}</label>
            <input required className="input" value={form.profession} onChange={(e) => set("profession", e.target.value)} />
          </div>

          <div>
            <label className="label">{t("register.workplace")}</label>
            <input className="input" value={form.workplace} onChange={(e) => set("workplace", e.target.value)} />
          </div>
          <div>
            <label className="label">{t("register.workingDistrict")}</label>
            <select required className="input" value={form.workingDistrict} onChange={(e) => set("workingDistrict", e.target.value)}>
              <option value="">{t("register.selectDistrict")}</option>
              {districts.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
            </select>
          </div>
        </div>

        <div>
          <label className="label">{t("register.address")}</label>
          <input required className="input" value={form.address} onChange={(e) => set("address", e.target.value)} />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label">{t("register.pincode")}</label>
            <input required pattern="\d{6}" maxLength={6} className="input" value={form.pincode} onChange={(e) => set("pincode", e.target.value.replace(/\D/g, ""))} />
          </div>
          <div>
            <label className="label">{t("register.postingDistrict")}</label>
            <select required className="input" value={form.postingDistrict} onChange={(e) => setPostingDistrict(e.target.value)}>
              <option value="">{t("register.selectDistrict")}</option>
              {districts.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">{t("register.postingBlock")}</label>
            <select required disabled={!form.postingDistrict} className="input" value={form.postingBlock} onChange={(e) => set("postingBlock", e.target.value)}>
              <option value="">{t("register.selectBlock")}</option>
              {postingBlocks.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
            </select>
          </div>
        </div>

        <div>
          <label className="label">{t("register.referralSource")}</label>
          <input required className="input" value={form.referralSource} onChange={(e) => set("referralSource", e.target.value)} />
        </div>

        <label className="flex items-center gap-2 text-sm text-navy/70">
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

        <p className="text-center text-sm text-navy/60">
          {t("register.haveAccount")}{" "}
          <Link href="/login" className="font-semibold text-saffron">{t("register.loginLink")}</Link>
        </p>
      </form>
    </div>
  );
}
