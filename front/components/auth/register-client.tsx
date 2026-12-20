"use client";

import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Phone,
  ShoppingBag,
  Store,
  User,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent, type KeyboardEvent } from "react";
import { AuthModeTabs, AuthShowcasePanel } from "@/components/auth/auth-showcase-panel";
import { Button } from "@/components/ui/button";
import { ErrorSummary, type FormErrorItem } from "@/components/ui/error-summary";
import { ImageUploadField } from "@/components/ui/image-upload-field";
import { useAuth } from "@/context/auth-context";
import { ApiError } from "@/lib/api";
import { sanitizeRedirectPath } from "@/lib/auth-redirect";
import {
  evaluatePasswordStrength,
  STEP_1_FIELD_IDS,
  validateRegisterAccountFields,
  validateRegisterBusinessFields,
} from "@/lib/auth-validation";
import { UI_COPY } from "@/lib/copy";
import type { UserRole } from "@/lib/types";

const TURKISH_CITY_PRESETS = ["Istanbul", "Ankara", "Izmir", "Bursa", "Antalya"] as const;

export function RegisterClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialRoleParam = searchParams.get("role")?.toUpperCase();
  const nextPath = searchParams.get("next");
  const { register } = useAuth();

  const [role, setRole] = useState<UserRole>(
    initialRoleParam === "PARTNER" ? "PARTNER" : "CUSTOMER",
  );
  const [partnerStep, setPartnerStep] = useState<1 | 2>(1);

  // Step 1 — Account details
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);

  // Step 2 — Partner business profile
  const [businessName, setBusinessName] = useState("");
  const [businessCity, setBusinessCity] = useState("Istanbul");
  const [businessAddress, setBusinessAddress] = useState("");
  const [businessPhone, setBusinessPhone] = useState("");
  const [businessDescription, setBusinessDescription] = useState("");
  const [businessImageUrl, setBusinessImageUrl] = useState("");
  const [businessImageUploadError, setBusinessImageUploadError] = useState<string | null>(null);

  const [errors, setErrors] = useState<FormErrorItem[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const strength = evaluatePasswordStrength(password);
  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;
  const loginHref = nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : "/login";

  function clearFieldError(id: string) {
    setFieldErrors((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }

  function handleStep1Blur(id: (typeof STEP_1_FIELD_IDS)[number]) {
    const allStep1 = validateRegisterAccountFields({
      firstName,
      lastName,
      email,
      phone,
      password,
      confirmPassword,
    });
    const message = allStep1[id];
    setFieldErrors((prev) => {
      if (!message && !(id in prev)) return prev;
      const next = { ...prev };
      if (message) next[id] = message;
      else delete next[id];
      return next;
    });
  }

  function handleStep2Blur(id: "biz-name" | "biz-city" | "biz-address" | "biz-phone" | "biz-description") {
    const allStep2 = validateRegisterBusinessFields({
      businessName,
      businessCity,
      businessAddress,
      businessPhone,
      businessDescription,
      businessImageUrl,
      imageUploadError: businessImageUploadError,
    });
    const message = allStep2[id];
    setFieldErrors((prev) => {
      if (!message && !(id in prev)) return prev;
      const next = { ...prev };
      if (message) next[id] = message;
      else delete next[id];
      return next;
    });
  }

  function handlePasswordKeyState(e: KeyboardEvent<HTMLInputElement>) {
    if (typeof e.getModifierState === "function") {
      setCapsLockOn(e.getModifierState("CapsLock"));
    }
  }

  function switchRole(nextRole: UserRole) {
    setRole(nextRole);
    setPartnerStep(1);
    setErrors([]);
    setFieldErrors({});
  }

  function validateStep1AndReport(): boolean {
    const step1Errors = validateRegisterAccountFields({
      firstName,
      lastName,
      email,
      phone,
      password,
      confirmPassword,
    });
    const summary: FormErrorItem[] = Object.entries(step1Errors).map(([fieldId, message]) => ({
      fieldId,
      message,
    }));
    setFieldErrors(step1Errors);
    setErrors(summary);
    return summary.length === 0;
  }

  function handleContinueToStep2() {
    if (validateStep1AndReport()) {
      setPartnerStep(2);
      setErrors([]);
      setFieldErrors({});
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

    // If partner presses Enter while on step 1, advance cleanly to step 2 instead of submitting incomplete data
    if (role === "PARTNER" && partnerStep === 1) {
      handleContinueToStep2();
      return;
    }

    const step1Errors = validateRegisterAccountFields({
      firstName,
      lastName,
      email,
      phone,
      password,
      confirmPassword,
    });
    if (Object.keys(step1Errors).length > 0) {
      setPartnerStep(1);
      setFieldErrors(step1Errors);
      setErrors(Object.entries(step1Errors).map(([fieldId, message]) => ({ fieldId, message })));
      return;
    }

    if (role === "PARTNER") {
      const step2Errors = validateRegisterBusinessFields({
        businessName,
        businessCity,
        businessAddress,
        businessPhone,
        businessDescription,
        businessImageUrl,
        imageUploadError: businessImageUploadError,
      });
      if (Object.keys(step2Errors).length > 0) {
        setFieldErrors(step2Errors);
        setErrors(Object.entries(step2Errors).map(([fieldId, message]) => ({ fieldId, message })));
        return;
      }
    }

    setFieldErrors({});
    setErrors([]);
    setSubmitting(true);

    try {
      const created = await register({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        password,
        phone: phone.trim() || undefined,
        role,
        ...(role === "PARTNER"
          ? {
              business: {
                name: businessName.trim(),
                city: businessCity.trim(),
                address: businessAddress.trim(),
                phone: businessPhone.trim(),
                description: businessDescription.trim(),
                imageUrl: businessImageUrl.trim() || undefined,
              },
            }
          : {}),
      });

      const defaultTarget = created.role === "PARTNER" ? "/partner" : "/dashboard";
      router.push(sanitizeRedirectPath(nextPath, defaultTarget));
      router.refresh();
    } catch (err) {
      const details =
        err instanceof ApiError && err.details.length > 0
          ? err.details
          : [err instanceof Error ? err.message : "Registration failed."];

      // Bounce back to Step 1 automatically when server rejects an account-level field (e.g. duplicate email)
      if (
        role === "PARTNER" &&
        partnerStep === 2 &&
        details.some((msg) => /email|password|first name|last name/i.test(msg))
      ) {
        setPartnerStep(1);
      }

      setErrors(details.map((message) => ({ message })));
    } finally {
      setSubmitting(false);
    }
  }

  const inputBaseClass = (hasError: boolean) =>
    `h-11 w-full rounded-xl border bg-[#F8F6EF] text-sm text-[#202923] placeholder:text-[#4E5C53]/70 transition-colors focus:bg-white focus:outline-none focus-visible:ring-2 ${
      hasError
        ? "border-[#B91C1C] focus:border-[#B91C1C] focus-visible:ring-[#B91C1C]"
        : "border-[#DCD9CC] focus:border-[#173F35] focus-visible:ring-[#173F35]"
    }`;

  const strengthSegmentColor = (segmentIndex: number): string => {
    if (segmentIndex >= strength.score) return "bg-[#EFECE1]";
    if (strength.score <= 1) return "bg-[#F28B62]";
    if (strength.score === 2) return "bg-[#EAB308]";
    if (strength.score === 3) return "bg-[#8FBF70]";
    return "bg-[#173F35]";
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <div className="grid grid-cols-1 overflow-hidden rounded-[28px] border border-[#DCD9CC] bg-white shadow-[0_20px_50px_-24px_rgba(23,63,53,0.18)] lg:grid-cols-12">
        {/* Dynamic Left Showcase — Rescue Pass (Customer) vs Live Storefront Preview (Partner) */}
        <AuthShowcasePanel
          mode={role === "PARTNER" ? "partner" : "customer"}
          title={
            role === "PARTNER"
              ? "Turn closing-time surplus into loyal regulars"
              : "Rescue artisan food at up to 65% off"
          }
          subtitle={
            role === "PARTNER"
              ? "Set up your storefront once, post surplus boxes in under a minute, and verify pickups cleanly by code."
              : "Reserve unsold bakery boxes, chef dinners, and fresh produce online—pay directly at the counter in Turkish Lira."
          }
          partnerPreview={{
            name: businessName,
            city: businessCity,
            address: businessAddress,
            phone: businessPhone,
            description: businessDescription,
            imageUrl: businessImageUrl,
          }}
        />

        {/* Right Form Panel */}
        <div className="p-6 sm:p-10 lg:col-span-7 lg:p-11 space-y-6">
          {/* Top Mode Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <AuthModeTabs active="register" nextPath={nextPath} />
            {role === "PARTNER" ? (
              <span className="font-mono-tabular rounded-full bg-[#FBE5D8] px-3 py-1 text-xs font-bold text-[#9A3412]">
                Step {partnerStep} of 2
              </span>
            ) : (
              <span className="rounded-full bg-[#E7F2DF] px-3 py-1 text-xs font-semibold text-[#173F35]">
                Takes 30 seconds
              </span>
            )}
          </div>

          <div>
            <h2 className="font-display text-2xl text-[#202923] sm:text-3xl">
              {UI_COPY.auth.registerTitle}
            </h2>
            <p className="mt-1 text-sm text-[#4E5C53]">{UI_COPY.auth.registerSubtitle}</p>
          </div>

          {/* Tactile Role Switcher */}
          <div
            role="group"
            aria-label="Choose account type"
            className="grid grid-cols-1 gap-3 sm:grid-cols-2"
          >
            <button
              type="button"
              aria-pressed={role === "CUSTOMER"}
              onClick={() => switchRole("CUSTOMER")}
              className={`relative flex items-start gap-3 rounded-2xl border p-4 text-left transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#173F35] ${
                role === "CUSTOMER"
                  ? "border-[#173F35] bg-[#E7F2DF]/65 shadow-xs"
                  : "border-[#DCD9CC] bg-[#F8F6EF] hover:border-[#173F35]/50"
              }`}
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                  role === "CUSTOMER" ? "bg-[#173F35] text-white" : "bg-white text-[#173F35]"
                }`}
              >
                <ShoppingBag className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 pr-5">
                <p className="font-semibold text-sm text-[#202923]">Customer Account</p>
                <p className="mt-0.5 text-xs text-[#4E5C53]">{UI_COPY.auth.customerRoleLabel}</p>
              </div>
              {role === "CUSTOMER" ? (
                <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-[#173F35] text-white">
                  <Check className="h-3 w-3" aria-hidden="true" />
                </span>
              ) : null}
            </button>

            <button
              type="button"
              aria-pressed={role === "PARTNER"}
              onClick={() => switchRole("PARTNER")}
              className={`relative flex items-start gap-3 rounded-2xl border p-4 text-left transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#173F35] ${
                role === "PARTNER"
                  ? "border-[#C84B20] bg-[#FBE5D8]/55 shadow-xs"
                  : "border-[#DCD9CC] bg-[#F8F6EF] hover:border-[#C84B20]/50"
              }`}
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                  role === "PARTNER" ? "bg-[#C84B20] text-white" : "bg-white text-[#C84B20]"
                }`}
              >
                <Store className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 pr-5">
                <p className="font-semibold text-sm text-[#202923]">Partner Business</p>
                <p className="mt-0.5 text-xs text-[#4E5C53]">{UI_COPY.auth.partnerRoleLabel}</p>
              </div>
              {role === "PARTNER" ? (
                <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-[#C84B20] text-white">
                  <Check className="h-3 w-3" aria-hidden="true" />
                </span>
              ) : null}
            </button>
          </div>

          {/* 2-Step Partner Stepper */}
          {role === "PARTNER" ? (
            <ol aria-label="Partner registration steps" className="grid grid-cols-2 gap-3">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setPartnerStep(1);
                    setErrors([]);
                  }}
                  aria-current={partnerStep === 1 ? "step" : undefined}
                  className={`flex w-full items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                    partnerStep === 1
                      ? "border-[#173F35] bg-[#173F35] text-white"
                      : "border-[#8FBF70] bg-[#E7F2DF] text-[#173F35]"
                  }`}
                >
                  <span
                    className={`font-mono-tabular flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      partnerStep === 1 ? "bg-[#8FBF70] text-[#173F35]" : "bg-[#173F35] text-white"
                    }`}
                  >
                    {partnerStep === 2 ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : "1"}
                  </span>
                  <span className="truncate text-xs font-semibold">Owner Account</span>
                </button>
              </li>

              <li>
                <button
                  type="button"
                  onClick={handleContinueToStep2}
                  aria-current={partnerStep === 2 ? "step" : undefined}
                  className={`flex w-full items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                    partnerStep === 2
                      ? "border-[#173F35] bg-[#173F35] text-white"
                      : "border-[#DCD9CC] bg-[#F8F6EF] text-[#4E5C53] hover:border-[#173F35]/50"
                  }`}
                >
                  <span
                    className={`font-mono-tabular flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      partnerStep === 2
                        ? "bg-[#F28B62] text-[#202923]"
                        : "bg-white text-[#4E5C53] border border-[#DCD9CC]"
                    }`}
                  >
                    2
                  </span>
                  <span className="truncate text-xs font-semibold">Kitchen &amp; Storefront</span>
                </button>
              </li>
            </ol>
          ) : null}

          <ErrorSummary title="Please fix the highlighted fields" errors={errors} />

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            {role === "CUSTOMER" || partnerStep === 1 ? (
              <fieldset className="space-y-4">
                <legend className="text-xs font-semibold uppercase tracking-[0.14em] text-[#173F35]">
                  {role === "PARTNER" ? "Step 1 — Owner Login Details" : "Account Details"}
                </legend>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="reg-first-name"
                      className="block text-sm font-semibold text-[#202923]"
                    >
                      First name <span className="text-[#B91C1C]">*</span>
                    </label>
                    <div className="relative">
                      <User
                        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4E5C53]"
                        aria-hidden="true"
                      />
                      <input
                        id="reg-first-name"
                        type="text"
                        autoComplete="given-name"
                        required
                        value={firstName}
                        onChange={(e) => {
                          setFirstName(e.target.value);
                          clearFieldError("reg-first-name");
                        }}
                        onBlur={() => handleStep1Blur("reg-first-name")}
                        aria-invalid={Boolean(fieldErrors["reg-first-name"])}
                        aria-describedby={
                          fieldErrors["reg-first-name"] ? "reg-first-name-err" : undefined
                        }
                        placeholder="Elif"
                        className={`${inputBaseClass(Boolean(fieldErrors["reg-first-name"]))} pl-10 pr-4`}
                      />
                    </div>
                    {fieldErrors["reg-first-name"] ? (
                      <p id="reg-first-name-err" className="text-xs font-medium text-[#B91C1C]">
                        {fieldErrors["reg-first-name"]}
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="reg-last-name"
                      className="block text-sm font-semibold text-[#202923]"
                    >
                      Last name <span className="text-[#B91C1C]">*</span>
                    </label>
                    <div className="relative">
                      <User
                        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4E5C53]"
                        aria-hidden="true"
                      />
                      <input
                        id="reg-last-name"
                        type="text"
                        autoComplete="family-name"
                        required
                        value={lastName}
                        onChange={(e) => {
                          setLastName(e.target.value);
                          clearFieldError("reg-last-name");
                        }}
                        onBlur={() => handleStep1Blur("reg-last-name")}
                        aria-invalid={Boolean(fieldErrors["reg-last-name"])}
                        aria-describedby={
                          fieldErrors["reg-last-name"] ? "reg-last-name-err" : undefined
                        }
                        placeholder="Yılmaz"
                        className={`${inputBaseClass(Boolean(fieldErrors["reg-last-name"]))} pl-10 pr-4`}
                      />
                    </div>
                    {fieldErrors["reg-last-name"] ? (
                      <p id="reg-last-name-err" className="text-xs font-medium text-[#B91C1C]">
                        {fieldErrors["reg-last-name"]}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="reg-email"
                      className="block text-sm font-semibold text-[#202923]"
                    >
                      Email address <span className="text-[#B91C1C]">*</span>
                    </label>
                    <div className="relative">
                      <Mail
                        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4E5C53]"
                        aria-hidden="true"
                      />
                      <input
                        id="reg-email"
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          clearFieldError("reg-email");
                        }}
                        onBlur={() => handleStep1Blur("reg-email")}
                        aria-invalid={Boolean(fieldErrors["reg-email"])}
                        aria-describedby={fieldErrors["reg-email"] ? "reg-email-err" : undefined}
                        placeholder="name@example.com.tr"
                        className={`${inputBaseClass(Boolean(fieldErrors["reg-email"]))} pl-10 pr-4`}
                      />
                    </div>
                    {fieldErrors["reg-email"] ? (
                      <p id="reg-email-err" className="text-xs font-medium text-[#B91C1C]">
                        {fieldErrors["reg-email"]}
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="reg-phone"
                      className="block text-sm font-semibold text-[#202923]"
                    >
                      Phone{" "}
                      <span className="text-xs font-normal text-[#4E5C53]">(optional)</span>
                    </label>
                    <div className="relative">
                      <Phone
                        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4E5C53]"
                        aria-hidden="true"
                      />
                      <input
                        id="reg-phone"
                        type="tel"
                        autoComplete="tel"
                        value={phone}
                        onChange={(e) => {
                          setPhone(e.target.value);
                          clearFieldError("reg-phone");
                        }}
                        onBlur={() => handleStep1Blur("reg-phone")}
                        aria-invalid={Boolean(fieldErrors["reg-phone"])}
                        aria-describedby={fieldErrors["reg-phone"] ? "reg-phone-err" : undefined}
                        placeholder="+90 532 000 00 00"
                        className={`${inputBaseClass(Boolean(fieldErrors["reg-phone"]))} pl-10 pr-4`}
                      />
                    </div>
                    {fieldErrors["reg-phone"] ? (
                      <p id="reg-phone-err" className="text-xs font-medium text-[#B91C1C]">
                        {fieldErrors["reg-phone"]}
                      </p>
                    ) : null}
                  </div>
                </div>

                {/* Password + Confirm Password */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="reg-password"
                        className="block text-sm font-semibold text-[#202923]"
                      >
                        Password <span className="text-[#B91C1C]">*</span>
                      </label>
                      {capsLockOn ? (
                        <span
                          role="status"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9A3412]"
                        >
                          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                          Caps Lock
                        </span>
                      ) : null}
                    </div>
                    <div className="relative">
                      <Lock
                        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4E5C53]"
                        aria-hidden="true"
                      />
                      <input
                        id="reg-password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        required
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          clearFieldError("reg-password");
                        }}
                        onKeyDown={handlePasswordKeyState}
                        onKeyUp={handlePasswordKeyState}
                        onBlur={() => {
                          setCapsLockOn(false);
                          handleStep1Blur("reg-password");
                        }}
                        aria-invalid={Boolean(fieldErrors["reg-password"])}
                        aria-describedby={
                          fieldErrors["reg-password"] ? "reg-password-err" : "reg-password-strength"
                        }
                        placeholder="Minimum 8 characters"
                        className={`${inputBaseClass(Boolean(fieldErrors["reg-password"]))} pl-10 pr-11`}
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        aria-pressed={showPassword}
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#4E5C53] hover:bg-[#EFECE1] hover:text-[#173F35] cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    {fieldErrors["reg-password"] ? (
                      <p id="reg-password-err" className="text-xs font-medium text-[#B91C1C]">
                        {fieldErrors["reg-password"]}
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="reg-confirm-password"
                        className="block text-sm font-semibold text-[#202923]"
                      >
                        Confirm password <span className="text-[#B91C1C]">*</span>
                      </label>
                      {passwordsMatch ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#173F35]">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Matches
                        </span>
                      ) : null}
                    </div>
                    <div className="relative">
                      <Lock
                        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4E5C53]"
                        aria-hidden="true"
                      />
                      <input
                        id="reg-confirm-password"
                        type={showConfirmPassword ? "text" : "password"}
                        autoComplete="new-password"
                        required
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          clearFieldError("reg-confirm-password");
                        }}
                        onBlur={() => handleStep1Blur("reg-confirm-password")}
                        aria-invalid={Boolean(fieldErrors["reg-confirm-password"])}
                        aria-describedby={
                          fieldErrors["reg-confirm-password"]
                            ? "reg-confirm-password-err"
                            : undefined
                        }
                        placeholder="Repeat password"
                        className={`${inputBaseClass(Boolean(fieldErrors["reg-confirm-password"]))} pl-10 pr-11`}
                      />
                      <button
                        type="button"
                        aria-label={
                          showConfirmPassword
                            ? "Hide confirm password"
                            : "Show confirm password"
                        }
                        aria-pressed={showConfirmPassword}
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#4E5C53] hover:bg-[#EFECE1] hover:text-[#173F35] cursor-pointer"
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    {fieldErrors["reg-confirm-password"] ? (
                      <p id="reg-confirm-password-err" className="text-xs font-medium text-[#B91C1C]">
                        {fieldErrors["reg-confirm-password"]}
                      </p>
                    ) : null}
                  </div>
                </div>

                {/* Live 4-Segment Password Strength Meter */}
                <div
                  id="reg-password-strength"
                  className="rounded-xl border border-[#EFECE1] bg-[#F8F6EF]/80 p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#4E5C53]">Password strength</span>
                    <span
                      aria-live="polite"
                      className={`font-semibold ${
                        !strength.meetsMinimum
                          ? "text-[#9A3412]"
                          : strength.score >= 3
                            ? "text-[#173F35]"
                            : "text-[#4E5C53]"
                      }`}
                    >
                      {password.length === 0 ? "8+ characters required" : strength.label}
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
                    {[0, 1, 2, 3].map((idx) => (
                      <span
                        key={idx}
                        className={`h-1.5 rounded-full transition-colors duration-200 ${strengthSegmentColor(idx)}`}
                      />
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { label: "8+ chars", met: strength.checks.minLength },
                        { label: "Upper & lower", met: strength.checks.mixedCase },
                        { label: "Number", met: strength.checks.hasNumber },
                        { label: "Symbol", met: strength.checks.hasSymbol },
                      ] as const
                    ).map((item) => (
                      <span
                        key={item.label}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                          item.met
                            ? "bg-[#E7F2DF] text-[#173F35]"
                            : "bg-white border border-[#DCD9CC] text-[#4E5C53]"
                        }`}
                      >
                        {item.met ? <Check className="h-3 w-3" aria-hidden="true" /> : null}
                        {item.label}
                      </span>
                    ))}
                  </div>
                </div>

                {role === "PARTNER" ? (
                  <Button
                    type="button"
                    size="lg"
                    className="w-full h-12"
                    onClick={handleContinueToStep2}
                  >
                    Continue to Kitchen Profile
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                ) : (
                  <Button type="submit" size="lg" className="w-full h-12" disabled={submitting}>
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Creating account...
                      </>
                    ) : (
                      <>
                        Create Customer Account
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </>
                    )}
                  </Button>
                )}
              </fieldset>
            ) : (
              /* Partner Step 2 — Kitchen & Storefront Profile */
              <fieldset className="space-y-4">
                <legend className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C84B20]">
                  Step 2 — Kitchen &amp; Storefront Profile
                </legend>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="biz-name"
                      className="block text-sm font-semibold text-[#202923]"
                    >
                      Business name <span className="text-[#B91C1C]">*</span>
                    </label>
                    <div className="relative">
                      <Store
                        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4E5C53]"
                        aria-hidden="true"
                      />
                      <input
                        id="biz-name"
                        type="text"
                        required
                        value={businessName}
                        onChange={(e) => {
                          setBusinessName(e.target.value);
                          clearFieldError("biz-name");
                        }}
                        onBlur={() => handleStep2Blur("biz-name")}
                        aria-invalid={Boolean(fieldErrors["biz-name"])}
                        aria-describedby={fieldErrors["biz-name"] ? "biz-name-err" : undefined}
                        placeholder="e.g. Moda Taş Fırın"
                        className={`${inputBaseClass(Boolean(fieldErrors["biz-name"]))} pl-10 pr-4`}
                      />
                    </div>
                    {fieldErrors["biz-name"] ? (
                      <p id="biz-name-err" className="text-xs font-medium text-[#B91C1C]">
                        {fieldErrors["biz-name"]}
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="biz-city"
                      className="block text-sm font-semibold text-[#202923]"
                    >
                      City <span className="text-[#B91C1C]">*</span>
                    </label>
                    <div className="relative">
                      <MapPin
                        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4E5C53]"
                        aria-hidden="true"
                      />
                      <input
                        id="biz-city"
                        type="text"
                        required
                        value={businessCity}
                        onChange={(e) => {
                          setBusinessCity(e.target.value);
                          clearFieldError("biz-city");
                        }}
                        onBlur={() => handleStep2Blur("biz-city")}
                        aria-invalid={Boolean(fieldErrors["biz-city"])}
                        aria-describedby={fieldErrors["biz-city"] ? "biz-city-err" : undefined}
                        placeholder="Istanbul, Izmir, Ankara..."
                        className={`${inputBaseClass(Boolean(fieldErrors["biz-city"]))} pl-10 pr-4`}
                      />
                    </div>
                    {fieldErrors["biz-city"] ? (
                      <p id="biz-city-err" className="text-xs font-medium text-[#B91C1C]">
                        {fieldErrors["biz-city"]}
                      </p>
                    ) : null}
                  </div>
                </div>

                {/* Quick-pick Turkish City Pills */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-[#4E5C53] mr-1">Popular:</span>
                  {TURKISH_CITY_PRESETS.map((city) => {
                    const selected = businessCity.trim().toLowerCase() === city.toLowerCase();
                    return (
                      <button
                        key={city}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          setBusinessCity(city);
                          clearFieldError("biz-city");
                        }}
                        className={`h-7 rounded-full px-3 text-[11px] font-semibold transition-colors cursor-pointer ${
                          selected
                            ? "bg-[#173F35] text-white"
                            : "bg-[#EFECE1] text-[#202923] hover:bg-[#e3dfd0]"
                        }`}
                      >
                        {city}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="biz-address"
                      className="block text-sm font-semibold text-[#202923]"
                    >
                      Pickup street address <span className="text-[#B91C1C]">*</span>
                    </label>
                    <input
                      id="biz-address"
                      type="text"
                      required
                      value={businessAddress}
                      onChange={(e) => {
                        setBusinessAddress(e.target.value);
                        clearFieldError("biz-address");
                      }}
                      onBlur={() => handleStep2Blur("biz-address")}
                      aria-invalid={Boolean(fieldErrors["biz-address"])}
                      aria-describedby={fieldErrors["biz-address"] ? "biz-address-err" : undefined}
                      placeholder="İstiklal Caddesi No:14, Beyoğlu"
                      className={`${inputBaseClass(Boolean(fieldErrors["biz-address"]))} px-4`}
                    />
                    {fieldErrors["biz-address"] ? (
                      <p id="biz-address-err" className="text-xs font-medium text-[#B91C1C]">
                        {fieldErrors["biz-address"]}
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="biz-phone"
                      className="block text-sm font-semibold text-[#202923]"
                    >
                      Business phone <span className="text-[#B91C1C]">*</span>
                    </label>
                    <input
                      id="biz-phone"
                      type="tel"
                      required
                      value={businessPhone}
                      onChange={(e) => {
                        setBusinessPhone(e.target.value);
                        clearFieldError("biz-phone");
                      }}
                      onBlur={() => handleStep2Blur("biz-phone")}
                      aria-invalid={Boolean(fieldErrors["biz-phone"])}
                      aria-describedby={fieldErrors["biz-phone"] ? "biz-phone-err" : undefined}
                      placeholder="+90 212 000 00 00"
                      className={`${inputBaseClass(Boolean(fieldErrors["biz-phone"]))} px-4`}
                    />
                    {fieldErrors["biz-phone"] ? (
                      <p id="biz-phone-err" className="text-xs font-medium text-[#B91C1C]">
                        {fieldErrors["biz-phone"]}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="biz-description"
                      className="block text-sm font-semibold text-[#202923]"
                    >
                      Short business description <span className="text-[#B91C1C]">*</span>
                    </label>
                    <span className="font-mono-tabular text-[11px] text-[#4E5C53]">
                      {businessDescription.trim().length} / 1000
                    </span>
                  </div>
                  <textarea
                    id="biz-description"
                    rows={3}
                    maxLength={1000}
                    required
                    value={businessDescription}
                    onChange={(e) => {
                      setBusinessDescription(e.target.value);
                      clearFieldError("biz-description");
                    }}
                    onBlur={() => handleStep2Blur("biz-description")}
                    aria-invalid={Boolean(fieldErrors["biz-description"])}
                    aria-describedby={
                      fieldErrors["biz-description"] ? "biz-description-err" : undefined
                    }
                    placeholder="Tell customers about your bakery, café, restaurant, or market and what fresh items you typically offer."
                    className={`w-full rounded-xl border bg-[#F8F6EF] p-3.5 text-sm text-[#202923] placeholder:text-[#4E5C53]/70 transition-colors focus:bg-white focus:outline-none focus-visible:ring-2 ${
                      fieldErrors["biz-description"]
                        ? "border-[#B91C1C] focus:border-[#B91C1C] focus-visible:ring-[#B91C1C]"
                        : "border-[#DCD9CC] focus:border-[#173F35] focus-visible:ring-[#173F35]"
                    }`}
                  />
                  {fieldErrors["biz-description"] ? (
                    <p id="biz-description-err" className="text-xs font-medium text-[#B91C1C]">
                      {fieldErrors["biz-description"]}
                    </p>
                  ) : null}
                </div>

                <ImageUploadField
                  id="biz-image"
                  label="Storefront photo"
                  value={businessImageUrl}
                  onChange={(nextUrl) => {
                    setBusinessImageUrl(nextUrl);
                    clearFieldError("biz-image");
                  }}
                  onUploadErrorChange={setBusinessImageUploadError}
                  error={fieldErrors["biz-image"]}
                  errorId="biz-image-err"
                />

                <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row">
                  <Button
                    type="button"
                    variant="secondary"
                    size="lg"
                    className="h-12 sm:w-auto"
                    disabled={submitting}
                    onClick={() => {
                      setPartnerStep(1);
                      setErrors([]);
                    }}
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    Back
                  </Button>
                  <Button type="submit" size="lg" className="h-12 flex-1" disabled={submitting}>
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Launching business...
                      </>
                    ) : (
                      <>
                        Launch Partner Business
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </>
                    )}
                  </Button>
                </div>
              </fieldset>
            )}
          </form>

          <p className="border-t border-[#EFECE1] pt-5 text-center text-sm text-[#4E5C53]">
            Already have an account?{" "}
            <Link
              href={loginHref}
              className="font-semibold text-[#173F35] underline underline-offset-4 hover:text-[#102D25]"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
