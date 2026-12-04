export class ValidationError extends Error {}
const fail = (message) => {
  throw new ValidationError(message);
};
const string = (value, name, max = 200, required = false) => {
  if (typeof value !== "string") {
    if (required) fail(`${name} is required`);
    return "";
  }
  const s = value.trim();
  if (required && !s) fail(`${name} is required`);
  if (s.length > max) fail(`${name} is too long`);
  return s;
};
const choice = (value, values, name, fallback = "") => {
  const v = value ?? fallback;
  if (!values.includes(v)) fail(`Invalid ${name}`);
  return v;
};
const money = (v) => {
  if (!Number.isSafeInteger(v) || v < 0 || v > 1000000000)
    fail("Amount must be between ₦0 and ₦10,000,000");
  return v;
};
const date = (v) => {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(v ?? "") ||
    Number.isNaN(Date.parse(v)) ||
    new Date(v).toISOString().slice(0, 10) !== v
  )
    fail("A valid date is required");
  return v;
};
export function validateRecord(type, d) {
  if (!d || typeof d !== "object" || Array.isArray(d)) fail("Invalid record");
  if (type === "customers") {
    const email = string(d.email, "Email", 254);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      fail("Enter a valid email");
    const phone = string(d.phone, "Phone", 30, true);
    if (!/^[+\d\s()-]{7,30}$/.test(phone)) fail("Enter a valid phone number");
    const birthday = string(d.birthday, "Birthday", 5);
    const birthdayDate = new Date(`2000-${birthday}T00:00:00Z`);
    if (
      birthday &&
      (!/^\d{2}-\d{2}$/.test(birthday) ||
        Number.isNaN(birthdayDate.getTime()) ||
        birthdayDate.toISOString().slice(5, 10) !== birthday)
    )
      fail("Enter a valid birthday");
    return {
      name: string(d.name, "Customer name", 100, true),
      phone,
      email,
      birthday,
      city: string(d.city, "Location", 100),
      hairType: choice(
        d.hairType,
        ["", "Straight", "Wavy", "Curly", "Coily", "Locs"],
        "hair type",
      ),
      hairTexture: choice(
        d.hairTexture,
        ["", "Fine", "Medium", "Coarse"],
        "hair texture",
      ),
      hairLength: choice(
        d.hairLength,
        ["", "Short", "Shoulder length", "Mid-back", "Waist length"],
        "hair length",
      ),
      preferredStyles: string(d.preferredStyles, "Preferred styles", 300),
      sensitivities: string(d.sensitivities, "Product sensitivities", 500),
      notes: string(d.notes, "Stylist notes", 2000),
      preferredStylist: string(d.preferredStylist, "Preferred stylist", 100),
      source: choice(
        d.source,
        ["", "Instagram", "Referral", "Walk-in", "Google", "TikTok", "Other"],
        "source",
      ),
      contactPreference: choice(
        d.contactPreference,
        ["WhatsApp", "Phone", "Email"],
        "contact preference",
        "WhatsApp",
      ),
      marketingConsent: d.marketingConsent === true,
      photoConsent: d.photoConsent === true,
      archived: d.archived === true,
      createdAt:
        typeof d.createdAt === "string"
          ? d.createdAt.slice(0, 30)
          : new Date().toISOString(),
    };
  }
  if (type === "services")
    return {
      name: string(d.name, "Service name", 100, true),
      category: string(d.category, "Category", 50, true),
      duration: (() => {
        if (
          !Number.isInteger(d.duration) ||
          d.duration < 15 ||
          d.duration > 720
        )
          fail("Duration must be 15–720 minutes");
        return d.duration;
      })(),
      amountMinor: money(d.amountMinor),
      active: d.active !== false,
    };
  if (type === "appointments") {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(d.time ?? ""))
      fail("Enter a valid time");
    return {
      customerId: string(d.customerId, "Customer", 100, true),
      serviceId: string(d.serviceId, "Service", 100, true),
      date: date(d.date),
      time: d.time,
      duration: (() => {
        if (
          !Number.isInteger(d.duration) ||
          d.duration < 15 ||
          d.duration > 720
        )
          fail("Invalid duration");
        return d.duration;
      })(),
      amountMinor: money(d.amountMinor),
      stylist: string(d.stylist, "Stylist", 100, true),
      status: choice(
        d.status,
        [
          "Confirmed",
          "Arrived",
          "In progress",
          "Completed",
          "Cancelled",
          "No-show",
        ],
        "appointment status",
        "Confirmed",
      ),
      notes: string(d.notes, "Booking notes", 1000),
    };
  }
  if (type === "payments")
    return {
      appointmentId: string(d.appointmentId, "Appointment", 100, true),
      amountMinor: (() => {
        const n = money(d.amountMinor);
        if (!n) fail("Payment must be greater than zero");
        return n;
      })(),
      date: date(d.date),
      method: choice(
        d.method,
        ["Bank transfer", "Cash", "POS", "Online"],
        "payment method",
      ),
      note: string(d.note, "Payment note", 500),
    };
  fail("Unknown record type");
}
export function validateSettings(d) {
  return {
    name: string(d.name, "Studio name", 100, true),
    owner: string(d.owner, "Owner name", 100, true),
    phone: string(d.phone, "Studio phone", 30),
    email: string(d.email, "Studio email", 254),
    city: string(d.city, "Location", 100),
    team: string(d.team, "Team", 500, true),
    monthlyTargetMinor: money(d.monthlyTargetMinor),
    currency: "NGN",
    timezone: "Africa/Lagos",
  };
}
export function validatePassword(p) {
  if (typeof p !== "string" || p.length < 12 || p.length > 128)
    fail("Use a password between 12 and 128 characters");
  return p;
}
