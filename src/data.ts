export type Row = { id: string; version?: number; [key: string]: any };
export type StudioState = {
  customers: Row[];
  appointments: Row[];
  services: Row[];
  payments: Row[];
  settings: Row;
  user?: { name: string; email: string };
};
export const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
export const money = (minor: number, compact = false) =>
  new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
    ...(compact ? { notation: "compact" as const } : {}),
  }).format((minor || 0) / 100);
export const formatDate = (
  d: string,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" },
) => new Date(d + "T12:00:00").toLocaleDateString("en-GB", options);
export function demoState(): StudioState {
  const names = [
    "Temi Adebayo",
    "Amara Okafor",
    "Zainab Bello",
    "Damilola James",
    "Ifeoluwa Adeyemi",
    "Nneka Eze",
    "Sade Williams",
    "Tolu Martins",
    "Aisha Lawal",
    "Bimpe Cole",
    "Ada Nwosu",
    "Fola Johnson",
  ];
  const services = [
    ["Knotless braids", "Braids & locs", 240, 45000],
    ["Silk press", "Styling", 90, 25000],
    ["Wash & treatment", "Hair care", 60, 15000],
    ["Wig installation", "Wigs", 120, 35000],
    ["Cornrows", "Braids & locs", 90, 18000],
    ["Colour refresh", "Colour", 150, 40000],
  ].map(([name, category, duration, price], i) => ({
    id: "s" + i,
    name,
    category,
    duration,
    amountMinor: Number(price) * 100,
    active: true,
    version: 1,
  }));
  const customers = names.map((name, i) => ({
    id: "c" + i,
    name,
    phone: "+234 800 000 " + String(i + 1).padStart(4, "0"),
    email: name.split(" ")[0].toLowerCase() + "@example.com",
    hairType: ["Coily", "Curly", "Coily", "Wavy"][i % 4],
    hairTexture: ["Medium", "Fine", "Coarse"][i % 3],
    hairLength: ["Shoulder length", "Mid-back", "Short"][i % 3],
    city: ["Lekki, Lagos", "Victoria Island, Lagos", "Ikeja, Lagos"][i % 3],
    preferredStyles: ["Knotless braids", "Silk press", "Natural styling"][
      i % 3
    ],
    sensitivities: i === 1 ? "Sensitive to fragranced products" : "",
    notes:
      i === 0
        ? "Prefers a light hand around the hairline. Loves a neat middle part."
        : "",
    preferredStylist: ["Isabel", "Teni", "Dara"][i % 3],
    source: ["Instagram", "Referral", "Walk-in"][i % 3],
    contactPreference: "WhatsApp",
    marketingConsent: i % 3 === 0,
    photoConsent: i % 2 === 0,
    birthday: i === 2 ? today().slice(5) : "",
    archived: false,
    createdAt: new Date(Date.now() - (i + 1) * 86400000 * 5).toISOString(),
    version: 1,
  }));
  const appointments: Row[] = [],
    payments: Row[] = [];
  for (let i = 0; i < 80; i++) {
    const date = new Date();
    date.setDate(date.getDate() - (i % 55) - 1);
    const service = services[i % 6];
    const id = "h" + i;
    appointments.push({
      id,
      customerId: "c" + (i % 12),
      serviceId: service.id,
      date: date.toISOString().slice(0, 10),
      time: "10:00",
      duration: service.duration,
      amountMinor: service.amountMinor,
      stylist: ["Isabel", "Teni", "Dara"][i % 3],
      status: "Completed",
      version: 1,
      notes: "",
    });
    payments.push({
      id: "p" + i,
      appointmentId: id,
      amountMinor: service.amountMinor,
      date: date.toISOString().slice(0, 10),
      method: i % 2 ? "Bank transfer" : "POS",
      version: 1,
    });
  }
  const times = ["09:00", "09:30", "10:00", "12:30", "13:00", "14:00"];
  times.forEach((time, i) => {
    const s = services[i % 6];
    appointments.unshift({
      id: "a" + i,
      customerId: "c" + i,
      serviceId: s.id,
      date: today(),
      time,
      duration: s.duration,
      amountMinor: s.amountMinor,
      stylist: ["Isabel", "Teni", "Dara"][i % 3],
      status: i === 0 ? "Completed" : i === 1 ? "In progress" : "Confirmed",
      notes: "",
      version: 1,
    });
  });
  payments.push({
    id: "p-today",
    appointmentId: "a0",
    amountMinor: services[0].amountMinor,
    date: today(),
    method: "Bank transfer",
    version: 1,
  });
  return {
    customers,
    services,
    appointments,
    payments,
    settings: {
      id: "studio",
      name: "Llysabel Studio",
      owner: "Isabel",
      team: "Isabel, Teni, Dara",
      phone: "",
      email: "",
      city: "Lagos, Nigeria",
      monthlyTargetMinor: 150000000,
      currency: "NGN",
      timezone: "Africa/Lagos",
      version: 1,
    },
    user: { name: "Isabel", email: "studio@example.com" },
  };
}
export async function api(path: string, options: RequestInit = {}) {
  const res = await fetch(path, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Unable to complete the request");
  return data;
}
export function exportCsv(
  filename: string,
  headers: string[],
  rows: unknown[][],
) {
  const cell = (v: unknown) => {
    let s = String(v ?? "");
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  const blob = new Blob(
    [
      "\uFEFF" +
        [headers, ...rows].map((r) => r.map(cell).join(",")).join("\r\n"),
    ],
    { type: "text/csv;charset=utf-8" },
  );
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
