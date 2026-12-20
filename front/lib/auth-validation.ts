import { validateImageSourceInput } from "./offer-payload.ts";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface PasswordStrengthResult {
  score: 0 | 1 | 2 | 3 | 4;
  label: "Too short" | "Fair" | "Good" | "Strong";
  meetsMinimum: boolean;
  checks: {
    minLength: boolean;
    mixedCase: boolean;
    hasNumber: boolean;
    hasSymbol: boolean;
  };
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const checks = {
    minLength: password.length >= 8,
    mixedCase: /[a-z]/.test(password) && /[A-Z]/.test(password),
    hasNumber: /\d/.test(password),
    hasSymbol: /[^A-Za-z0-9]/.test(password),
  };

  if (!checks.minLength) {
    return {
      score: password.length === 0 ? 0 : 1,
      label: "Too short",
      meetsMinimum: false,
      checks,
    };
  }

  const bonusCount =
    Number(checks.mixedCase) + Number(checks.hasNumber) + Number(checks.hasSymbol);

  if (bonusCount === 0) {
    return { score: 1, label: "Fair", meetsMinimum: true, checks };
  }
  if (bonusCount === 1) {
    return { score: 2, label: "Fair", meetsMinimum: true, checks };
  }
  if (bonusCount === 2) {
    return { score: 3, label: "Good", meetsMinimum: true, checks };
  }
  return { score: 4, label: "Strong", meetsMinimum: true, checks };
}

export function validateLoginField(field: "email" | "password", value: string): string | null {
  if (field === "email") {
    const trimmed = value.trim();
    if (!trimmed || !EMAIL_PATTERN.test(trimmed)) {
      return "Enter a valid email address.";
    }
    return null;
  }

  if (!value) {
    return "Enter your password.";
  }
  return null;
}

export interface RegisterAccountInput {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
}

export function validateRegisterAccountFields(
  input: RegisterAccountInput,
): Record<string, string> {
  const errors: Record<string, string> = {};

  if (input.firstName.trim().length < 2) {
    errors["reg-first-name"] = "First name must be at least 2 characters.";
  } else if (input.firstName.trim().length > 60) {
    errors["reg-first-name"] = "First name must be 60 characters or fewer.";
  }

  if (input.lastName.trim().length < 2) {
    errors["reg-last-name"] = "Last name must be at least 2 characters.";
  } else if (input.lastName.trim().length > 60) {
    errors["reg-last-name"] = "Last name must be 60 characters or fewer.";
  }

  const trimmedEmail = input.email.trim();
  if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail) || trimmedEmail.length > 160) {
    errors["reg-email"] = "Enter a valid email address.";
  }

  const trimmedPhone = input.phone.trim();
  if (trimmedPhone.length > 0 && (trimmedPhone.length < 6 || trimmedPhone.length > 30)) {
    errors["reg-phone"] = "Phone number must be between 6 and 30 characters.";
  }

  if (input.password.length < 8) {
    errors["reg-password"] = "Password must be at least 8 characters long.";
  } else if (input.password.length > 128) {
    errors["reg-password"] = "Password must be 128 characters or fewer.";
  }

  if (!input.confirmPassword || input.password !== input.confirmPassword) {
    errors["reg-confirm-password"] = "Passwords do not match.";
  }

  return errors;
}

export interface RegisterBusinessInput {
  businessName: string;
  businessCity: string;
  businessAddress: string;
  businessPhone: string;
  businessDescription: string;
  businessImageUrl: string;
  imageUploadError: string | null;
}

export function validateRegisterBusinessFields(
  input: RegisterBusinessInput,
): Record<string, string> {
  const errors: Record<string, string> = {};

  if (input.businessName.trim().length < 2) {
    errors["biz-name"] = "Business name must be at least 2 characters.";
  } else if (input.businessName.trim().length > 120) {
    errors["biz-name"] = "Business name must be 120 characters or fewer.";
  }

  if (input.businessCity.trim().length < 2) {
    errors["biz-city"] = "City is required (at least 2 characters).";
  } else if (input.businessCity.trim().length > 80) {
    errors["biz-city"] = "City must be 80 characters or fewer.";
  }

  if (input.businessAddress.trim().length < 5) {
    errors["biz-address"] = "Street address must be at least 5 characters.";
  } else if (input.businessAddress.trim().length > 200) {
    errors["biz-address"] = "Street address must be 200 characters or fewer.";
  }

  if (input.businessPhone.trim().length < 6) {
    errors["biz-phone"] = "Business phone number must be at least 6 characters.";
  } else if (input.businessPhone.trim().length > 30) {
    errors["biz-phone"] = "Business phone number must be 30 characters or fewer.";
  }

  if (input.businessDescription.trim().length < 10) {
    errors["biz-description"] = "Business description must be at least 10 characters.";
  } else if (input.businessDescription.trim().length > 1000) {
    errors["biz-description"] = "Business description must be 1000 characters or fewer.";
  }

  if (input.imageUploadError) {
    errors["biz-image"] = input.imageUploadError;
  } else {
    const imageError = validateImageSourceInput(input.businessImageUrl);
    if (imageError) {
      errors["biz-image"] = imageError;
    }
  }

  return errors;
}

export const STEP_1_FIELD_IDS = [
  "reg-first-name",
  "reg-last-name",
  "reg-email",
  "reg-phone",
  "reg-password",
  "reg-confirm-password",
] as const;

export const STEP_2_FIELD_IDS = [
  "biz-name",
  "biz-city",
  "biz-address",
  "biz-phone",
  "biz-description",
  "biz-image",
] as const;
