"use client";

import {
  AlertTriangle,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  ShoppingBag,
  Store,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { AuthModeTabs, AuthShowcasePanel } from "@/components/auth/auth-showcase-panel";
import { Button } from "@/components/ui/button";
import { ErrorSummary, type FormErrorItem } from "@/components/ui/error-summary";
import { useAuth } from "@/context/auth-context";
import { ApiError } from "@/lib/api";
import { sanitizeRedirectPath } from "@/lib/auth-redirect";
import { validateLoginField } from "@/lib/auth-validation";
import { UI_COPY } from "@/lib/copy";

const DEMO_PARTNERS = [
  {
    name: "Altın Fırın",
    city: "Istanbul",
    tag: "Bakery",
    email: "bakery@demo.lastcall.com.tr",
  },
  {
    name: "Karaköy Ev Yemekleri",
    city: "Istanbul",
    tag: "Meals",
    email: "kitchen@demo.lastcall.com.tr",
  },
  {
    name: "Alsancak Baklava & Tatlı Evi",
    city: "Izmir",
    tag: "Pastries",
    email: "patisserie@demo.lastcall.com.tr",
  },
  {
    name: "Anadolu Organik Pazar",
    city: "Ankara",
    tag: "Groceries",
    email: "market@demo.lastcall.com.tr",
  },
] as const;

export function LoginClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next");
  const { login } = useAuth();
  const submitButtonRef = useRef<HTMLButtonElement>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [errors, setErrors] = useState<FormErrorItem[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const registerCustomerHref = nextPath
    ? `/register?next=${encodeURIComponent(nextPath)}`
    : "/register";
  const registerPartnerHref = nextPath
    ? `/register?role=PARTNER&next=${encodeURIComponent(nextPath)}`
    : "/register?role=PARTNER";

  function handleFieldBlur(field: "email" | "password", value: string) {
    const err = validateLoginField(field, value);
    const id = field === "email" ? "login-email" : "login-password";
    setFieldErrors((prev) => {
      if (!err && !(id in prev)) return prev;
      const next = { ...prev };
      if (err) next[id] = err;
      else delete next[id];
      return next;
    });
  }

  function handlePasswordKeyState(e: KeyboardEvent<HTMLInputElement>) {
    if (typeof e.getModifierState === "function") {
      setCapsLockOn(e.getModifierState("CapsLock"));
    }
  }

  function fillDemo(demoEmail: string) {
    setEmail(demoEmail);
    setPassword("DemoPass123!");
    setErrors([]);
    setFieldErrors({});
    submitButtonRef.current?.focus();
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const nextFieldErrors: Record<string, string> = {};
    const nextSummary: FormErrorItem[] = [];

    const emailErr = validateLoginField("email", email);
    if (emailErr) {
      nextFieldErrors["login-email"] = emailErr;
      nextSummary.push({ fieldId: "login-email", message: emailErr });
    }
    const passwordErr = validateLoginField("password", password);
    if (passwordErr) {
      nextFieldErrors["login-password"] = passwordErr;
      nextSummary.push({ fieldId: "login-password", message: passwordErr });
    }

    setFieldErrors(nextFieldErrors);
    setErrors(nextSummary);
    if (nextSummary.length > 0) return;

    setSubmitting(true);
    try {
      const signedIn = await login(email.trim(), password);
      const defaultTarget = signedIn.role === "PARTNER" ? "/partner" : "/dashboard";
      const safeTarget = sanitizeRedirectPath(nextPath, defaultTarget);
      router.push(safeTarget);
      router.refresh();
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : "Unable to sign in right now. Please check your credentials.";
      setErrors([{ message }]);
    } finally {
      setSubmitting(false);
    }
  }

  const normalizedEmail = email.trim().toLowerCase();

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <div className="grid grid-cols-1 overflow-hidden rounded-[28px] border border-[#DCD9CC] bg-white shadow-[0_20px_50px_-24px_rgba(23,63,53,0.18)] lg:grid-cols-12">
        {/* Editorial Left Showcase + Quick-Fill Demo Kitchens */}
        <AuthShowcasePanel
          mode="login"
          title={UI_COPY.auth.loginTitle}
          subtitle={UI_COPY.auth.loginSubtitle}
        >
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8FBF70]">
                Quick-Fill Demo Kitchens
              </p>
              <span className="font-mono-tabular text-[10px] text-[#E7F2DF]/75">
                DB_BOOTSTRAP_PARTNERS=true
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {DEMO_PARTNERS.map((partner) => {
                const isSelected = normalizedEmail === partner.email;
                return (
                  <button
                    key={partner.email}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => fillDemo(partner.email)}
                    className={`group flex items-start justify-between gap-2 rounded-xl border p-2.5 text-left transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8FBF70] ${
                      isSelected
                        ? "border-[#8FBF70] bg-[#8FBF70]/20 text-white"
                        : "border-white/15 bg-white/[0.08] text-[#F8F6EF] hover:border-white/30 hover:bg-white/[0.14]"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold leading-tight text-white">
                        {partner.name}
                      </p>
                      <p className="mt-1 flex items-center gap-1.5 text-[10px] text-[#E7F2DF]/80">
                        <span>{partner.city}</span>
                        <span aria-hidden="true">•</span>
                        <span>{partner.tag}</span>
                      </p>
                    </div>
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full transition-colors ${
                        isSelected
                          ? "bg-[#8FBF70] text-[#173F35]"
                          : "bg-white/10 text-[#E7F2DF]/75 group-hover:bg-white/20"
                      }`}
                    >
                      {isSelected ? (
                        <Check className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <Store className="h-3 w-3" aria-hidden="true" />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </AuthShowcasePanel>

        {/* Right Form Panel */}
        <div className="flex flex-col justify-between p-6 sm:p-10 lg:col-span-7 lg:p-12">
          <div className="space-y-6">
            {/* Top Mode Switcher + Security Pill */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <AuthModeTabs active="login" nextPath={nextPath} />
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E7F2DF] px-3 py-1 text-xs font-semibold text-[#173F35]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                HttpOnly Session
              </span>
            </div>

            <div>
              <h2 className="font-display text-2xl text-[#202923] sm:text-3xl">
                Sign in to your account
              </h2>
              <p className="mt-1 text-sm text-[#4E5C53]">
                Enter your email and password to access reservations, pickup codes, or Partner
                Studio.
              </p>
            </div>

            <ErrorSummary title="Sign-in failed" errors={errors} />

            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              {/* Email */}
              <div className="space-y-1.5">
                <label htmlFor="login-email" className="block text-sm font-semibold text-[#202923]">
                  Email address
                </label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4E5C53]"
                    aria-hidden="true"
                  />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErrors["login-email"]) {
                        setFieldErrors((prev) => {
                          const next = { ...prev };
                          delete next["login-email"];
                          return next;
                        });
                      }
                    }}
                    onBlur={(e) => handleFieldBlur("email", e.target.value)}
                    aria-invalid={Boolean(fieldErrors["login-email"])}
                    aria-describedby={fieldErrors["login-email"] ? "login-email-error" : undefined}
                    placeholder="you@example.com.tr"
                    className={`h-12 w-full rounded-xl border bg-[#F8F6EF] pl-11 pr-4 text-sm text-[#202923] placeholder:text-[#4E5C53]/70 transition-colors focus:bg-white focus:outline-none focus-visible:ring-2 ${
                      fieldErrors["login-email"]
                        ? "border-[#B91C1C] focus:border-[#B91C1C] focus-visible:ring-[#B91C1C]"
                        : "border-[#DCD9CC] focus:border-[#173F35] focus-visible:ring-[#173F35]"
                    }`}
                  />
                </div>
                {fieldErrors["login-email"] ? (
                  <p id="login-email-error" className="text-xs font-medium text-[#B91C1C]">
                    {fieldErrors["login-email"]}
                  </p>
                ) : null}
              </div>

              {/* Password */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="login-password"
                    className="block text-sm font-semibold text-[#202923]"
                  >
                    Password
                  </label>
                  {capsLockOn ? (
                    <span
                      role="status"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#9A3412]"
                    >
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      Caps Lock is on
                    </span>
                  ) : null}
                </div>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4E5C53]"
                    aria-hidden="true"
                  />
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (fieldErrors["login-password"]) {
                        setFieldErrors((prev) => {
                          const next = { ...prev };
                          delete next["login-password"];
                          return next;
                        });
                      }
                    }}
                    onKeyDown={handlePasswordKeyState}
                    onKeyUp={handlePasswordKeyState}
                    onBlur={(e) => {
                      setCapsLockOn(false);
                      handleFieldBlur("password", e.target.value);
                    }}
                    aria-invalid={Boolean(fieldErrors["login-password"])}
                    aria-describedby={
                      fieldErrors["login-password"] ? "login-password-error" : undefined
                    }
                    placeholder="Enter your password"
                    className={`h-12 w-full rounded-xl border bg-[#F8F6EF] pl-11 pr-12 text-sm text-[#202923] placeholder:text-[#4E5C53]/70 transition-colors focus:bg-white focus:outline-none focus-visible:ring-2 ${
                      fieldErrors["login-password"]
                        ? "border-[#B91C1C] focus:border-[#B91C1C] focus-visible:ring-[#B91C1C]"
                        : "border-[#DCD9CC] focus:border-[#173F35] focus-visible:ring-[#173F35]"
                    }`}
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#4E5C53] hover:bg-[#EFECE1] hover:text-[#173F35] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#173F35]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {fieldErrors["login-password"] ? (
                  <p id="login-password-error" className="text-xs font-medium text-[#B91C1C]">
                    {fieldErrors["login-password"]}
                  </p>
                ) : null}
              </div>

              <Button
                ref={submitButtonRef}
                type="submit"
                size="lg"
                className="w-full h-12"
                disabled={submitting}
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Signing in...
                  </>
                ) : (
                  <>
                    Sign In
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </Button>
            </form>
          </div>

          {/* Role-Specific Onboarding Cards */}
          <div className="mt-8 border-t border-[#EFECE1] pt-6 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#4E5C53]">
              New to LastCall? Choose your path
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Link
                href={registerCustomerHref}
                className="group flex items-center gap-3 rounded-2xl border border-[#DCD9CC] bg-[#F8F6EF] p-3.5 transition-all hover:border-[#173F35] hover:bg-[#E7F2DF]/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#173F35]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#173F35] shadow-xs group-hover:bg-[#173F35] group-hover:text-white transition-colors">
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#202923]">Rescue surplus food</p>
                  <p className="text-xs text-[#4E5C53]">Create a customer account</p>
                </div>
              </Link>

              <Link
                href={registerPartnerHref}
                className="group flex items-center gap-3 rounded-2xl border border-[#DCD9CC] bg-[#F8F6EF] p-3.5 transition-all hover:border-[#C84B20] hover:bg-[#FBE5D8]/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#173F35]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#C84B20] shadow-xs group-hover:bg-[#C84B20] group-hover:text-white transition-colors">
                  <Store className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#202923]">List your food business</p>
                  <p className="text-xs text-[#4E5C53]">Join as a partner kitchen</p>
                </div>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
