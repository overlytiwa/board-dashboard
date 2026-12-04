import { useEffect, useRef, useState, isValidElement } from "react";
import type { FormEvent, ReactNode } from "react";
import {
  LayoutDashboard,
  UsersRound,
  CalendarDays,
  Scissors,
  Wallet,
  Settings,
  Search,
  Plus,
  Bell,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  X,
  LogOut,
  Download,
  Check,
  Clock3,
  ArrowUpRight,
  Sparkles,
  CircleHelp,
  Menu,
  Flower2,
  CheckCheck,
  Eye,
  EyeOff,
  ShieldCheck,
  Copy,
  LoaderCircle,
  RefreshCw,
} from "lucide-react";
import { api, demoState, exportCsv, formatDate, money, today } from "./data";
import type { Row, StudioState } from "./data";
import { BButton } from "./board";
import { Input as BoardInput } from "@/components/base/input/input";
import {
  Select as BoardSelect,
  SelectItem,
} from "@/components/base/select/select";
import { Avatar as BoardAvatar } from "@/components/base/avatar/avatar";
import { Chip } from "@/components/base/badges/chip";
import { Modal as BoardModal } from "@/components/base/modal/modal";
import { cx } from "@/utils/cx";
import { Textarea as BoardTextarea } from "@/components/base/textarea/textarea";
import { Checkbox as BoardCheckbox } from "@/components/base/checkbox/checkbox";

const nav = [
  ["Overview", LayoutDashboard],
  ["Customers", UsersRound],
  ["Appointments", CalendarDays],
  ["Services", Scissors],
  ["Payments", Wallet],
] as const;
const initials = (name: string = "") =>
  name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
const colors = ["rose", "lilac", "sage", "peach", "blue"];
function Avatar({
  name,
  index = 0,
  small = false,
}: {
  name: string;
  index?: number;
  small?: boolean;
}) {
  return (
    <BoardAvatar
      initials={initials(name)}
      size={small ? "sm" : "lg"}
      className={cx("avatar", colors[index % 5], small && "small")}
    />
  );
}
function Field({
  label,
  children,
  hint,
  wide = false,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
  wide?: boolean;
}) {
  if (isValidElement(children) && children.type === "textarea") {
    const p = children.props as any;
    return (
      <BoardTextarea
        label={label}
        hint={hint}
        value={p.value}
        onChange={(value) => p.onChange({ target: { value } })}
        rows={p.rows}
        maxLength={p.maxLength}
        placeholder={p.placeholder}
        className={cx("board-field", wide && "wide")}
        fieldClassName="studio-input-shell"
      />
    );
  }
  return (
    <label className={cx("field", wide && "wide")}>
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}
function Text({
  label,
  value,
  onChange,
  type = "text",
  required = false,
  hint,
  wide = false,
  ...props
}: any) {
  return (
    <BoardInput
      {...props}
      type={type as any}
      label={label.replace(/ \*$/, "")}
      hint={hint}
      className={cx("board-field", wide && "wide")}
      fieldClassName="studio-input-shell"
      value={String(value ?? "")}
      onChange={onChange}
      isRequired={required}
      validationBehavior="native"
    />
  );
}
function Select({
  label,
  value,
  onChange,
  options,
  required = false,
  wide = false,
}: any) {
  const opts = options.map((o: any) =>
    typeof o === "string" ? { value: o, label: o } : o,
  );
  return (
    <BoardSelect
      label={label.replace(/ \*$/, "")}
      selectedKey={value || null}
      onSelectionChange={(key) => onChange(String(key ?? ""))}
      placeholder={opts.find((o: any) => !o.value)?.label || "Select an option"}
      isRequired={required}
      validationBehavior="native"
      className={cx("board-field", wide && "wide")}
      triggerClassName="studio-select-trigger"
      popoverClassName="studio-select-popover"
    >
      {opts
        .filter((o: any) => o.value)
        .map((o: any) => (
          <SelectItem key={o.value} id={o.value} textValue={o.label}>
            {o.label}
          </SelectItem>
        ))}
    </BoardSelect>
  );
}
function Modal({
  title,
  subtitle,
  children,
  close,
  wide = false,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  close: () => void;
  wide?: boolean;
}) {
  return (
    <BoardModal
      isOpen
      onOpenChange={(open) => {
        if (!open) close();
      }}
      size={wide ? "xl" : "lg"}
      className={cx("modal", wide && "modal-wide")}
      aria-label={title}
    >
      <div className="modal-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        <button
          className="icon-button"
          aria-label="Close dialog"
          onClick={close}
        >
          <X size={20} />
        </button>
      </div>
      {children}
    </BoardModal>
  );
}
function Status({ status }: { status: string }) {
  return (
    <Chip
      variant="caption"
      className={cx(
        "status",
        "status-" + status.toLowerCase().replaceAll(" ", "-"),
      )}
    >
      {status === "Completed" ? (
        <CheckCheck size={13} />
      ) : status === "In progress" ? (
        <Clock3 size={13} />
      ) : null}
      {status}
    </Chip>
  );
}
const blankCustomer = {
  name: "",
  phone: "",
  email: "",
  birthday: "",
  city: "",
  hairType: "",
  hairTexture: "",
  hairLength: "",
  preferredStyles: "",
  preferredStylist: "",
  sensitivities: "",
  notes: "",
  source: "",
  contactPreference: "WhatsApp",
  marketingConsent: false,
  photoConsent: false,
  archived: false,
};

function Auth({
  needsSetup,
  onSignedIn,
  onDemo,
}: {
  needsSetup: boolean;
  onSignedIn: (r: any) => void;
  onDemo: () => void;
}) {
  const [mode, setMode] = useState(needsSetup ? "setup" : "login"),
    [values, setValues] = useState({
      name: "",
      email: "",
      password: "",
      setupToken:
        new URLSearchParams(location.hash.slice(1)).get("setup") || "",
      recoveryCode: "",
    }),
    [visible, setVisible] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const change = (key: string) => (value: string) =>
    setValues((v) => ({ ...v, [key]: value }));
  useEffect(() => {
    if (location.hash)
      history.replaceState(null, "", location.pathname + location.search);
  }, []);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await api("/api/auth/" + mode, {
        method: "POST",
        body: JSON.stringify(values),
      });
      onSignedIn(r);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="auth-page">
      <aside className="auth-story">
        <a className="brand">
          <span className="brand-icon">
            <Scissors size={24} />
          </span>
          <span>
            llysabel<span className="brand-sub">STUDIO</span>
          </span>
        </a>
        <div className="auth-art">
          <div className="art-ring ring-one" />
          <div className="art-ring ring-two" />
          <div className="art-stem" />
          <Flower2 size={150} strokeWidth={0.65} />
          <span className="art-spark">
            <Sparkles size={34} />
          </span>
        </div>
        <div className="auth-quote">
          <span className="eyebrow">
            A LITTLE MORE ORGANISED. A LOT MORE YOU.
          </span>
          <h1>
            Beautiful hair.
            <br />
            Thoughtful business.
          </h1>
          <p>
            Give every client your full attention.
            <br />
            We’ll help you keep the details together.
          </p>
        </div>
        <span className="auth-bottom">Your studio, beautifully in sync.</span>
      </aside>
      <main className="auth-main">
        <span className="auth-top">
          <ShieldCheck size={16} /> Your private studio workspace
        </span>
        <div className="auth-card">
          <span className="auth-small-icon">
            <Scissors size={25} />
          </span>
          <h2>
            {mode === "setup"
              ? "Make yourself at home"
              : mode === "recover"
                ? "Recover your workspace"
                : "Welcome back"}
          </h2>
          <p>
            {mode === "setup"
              ? "Create your owner account to get started."
              : mode === "recover"
                ? "Use your saved recovery code to set a new password."
                : "A good day at the studio starts here."}
          </p>
          <form onSubmit={submit}>
            {mode === "setup" && (
              <>
                <Text
                  label="Your name"
                  value={values.name}
                  onChange={change("name")}
                  required
                  autoComplete="name"
                  maxLength={100}
                />
                <Text
                  label="Owner setup code"
                  value={values.setupToken}
                  onChange={change("setupToken")}
                  type="password"
                  required
                  hint="Use the private setup code supplied with your dashboard."
                  autoComplete="off"
                />
              </>
            )}
            {mode !== "recover" && (
              <Text
                label="Email address"
                value={values.email}
                onChange={change("email")}
                type="email"
                placeholder="you@yourstudio.com"
                required
                autoComplete="username"
              />
            )}
            {mode === "recover" && (
              <Text
                label="Recovery code"
                value={values.recoveryCode}
                onChange={change("recoveryCode")}
                required
                autoComplete="off"
              />
            )}
            <Field
              label={mode === "login" ? "Password" : "Create a password"}
              hint={
                mode !== "login"
                  ? "At least 12 characters. A few unrelated words work well."
                  : undefined
              }
            >
              <div className="password-field">
                <input
                  type={visible ? "text" : "password"}
                  value={values.password}
                  onChange={(e) => change("password")(e.target.value)}
                  required
                  minLength={mode === "login" ? 1 : 12}
                  maxLength={128}
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                />
                <button
                  type="button"
                  aria-label={visible ? "Hide password" : "Show password"}
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </Field>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <BButton type="submit" className="full" disabled={busy}>
              {busy ? <LoaderCircle className="spin" size={16} /> : null}
              {mode === "setup"
                ? "Create my workspace"
                : mode === "recover"
                  ? "Reset password"
                  : "Sign in to your studio"}
            </BButton>
          </form>
          {mode === "login" && (
            <button
              className="text-button auth-forgot"
              onClick={() => setMode("recover")}
            >
              Forgot your password?
            </button>
          )}
          {mode === "recover" && (
            <button
              className="text-button auth-forgot"
              onClick={() => setMode("login")}
            >
              Back to sign in
            </button>
          )}
          <div className="auth-divider">
            <span>Take a look around</span>
          </div>
          <BButton variant="secondary" className="full" onPress={onDemo}>
            Explore the demo <Sparkles size={15} />
          </BButton>
          <p className="demo-description">
            Fictional sample data. No account needed.
          </p>
        </div>
        <footer>Made for the people behind beautiful hair.</footer>
      </main>
    </div>
  );
}

export default function App() {
  const [data, setData] = useState<StudioState | null>(null),
    [loading, setLoading] = useState(true),
    [demo, setDemo] = useState(
      new URLSearchParams(location.search).get("demo") === "1",
    ),
    [needsSetup, setNeedsSetup] = useState(false),
    [page, setPage] = useState("Overview"),
    [query, setQuery] = useState(""),
    [modal, setModal] = useState<{ type: string; record?: Row } | null>(null),
    [toast, setToast] = useState(""),
    [busy, setBusy] = useState(false),
    [mobile, setMobile] = useState(false),
    [period, setPeriod] = useState("30"),
    [date, setDate] = useState(today()),
    [customerFilter, setCustomerFilter] = useState("All customers"),
    [statusFilter, setStatusFilter] = useState("All statuses"),
    [recovery, setRecovery] = useState(""),
    [alerts, setAlerts] = useState(false),
    [help, setHelp] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const notify = (message: string) => setToast(message);
  const load = async () => {
    const state = await api("/api/state");
    setData(state);
  };
  useEffect(() => {
    if (demo) {
      try {
        const saved = localStorage.getItem("llysabel-demo-v1");
        setData(saved ? JSON.parse(saved) : demoState());
      } catch {
        setData(demoState());
      }
      setLoading(false);
      return;
    }
    api("/api/auth/session")
      .then(async (r) => {
        setNeedsSetup(r.needsSetup);
        if (r.user) await load();
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [demo]);
  useEffect(() => {
    if (demo && data)
      localStorage.setItem("llysabel-demo-v1", JSON.stringify(data));
  }, [data, demo]);
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(""), 4500);
      return () => clearTimeout(t);
    }
  }, [toast]);
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, []);
  const save = async (type: string, value: Row | any) => {
    setBusy(true);
    try {
      let saved: Row;
      if (demo) {
        saved = {
          ...value,
          id: value.id || crypto.randomUUID(),
          version: (value.version || 0) + 1,
          ...(type === "customers" && !value.createdAt
            ? { createdAt: new Date().toISOString() }
            : {}),
        };
        if (type === "settings") setData((d) => ({ ...d!, settings: saved }));
        else
          setData((d) => ({
            ...d!,
            [type]: value.id
              ? (d as any)[type].map((r: Row) =>
                  r.id === value.id ? saved : r,
                )
              : [saved, ...(d as any)[type]],
          }));
      } else {
        saved = await api(
          type === "settings"
            ? "/api/settings"
            : "/api/records/" + type + (value.id ? "/" + value.id : ""),
          {
            method: type === "settings" || value.id ? "PUT" : "POST",
            body: JSON.stringify(value),
          },
        );
        if (type === "settings") setData((d) => ({ ...d!, settings: saved }));
        else
          setData((d) => ({
            ...d!,
            [type]: value.id
              ? (d as any)[type].map((r: Row) =>
                  r.id === value.id ? saved : r,
                )
              : [saved, ...(d as any)[type]],
          }));
      }
      setModal(null);
      notify(
        type === "settings"
          ? "Studio settings saved"
          : type === "payments"
            ? "Payment recorded"
            : value.id
              ? "Changes saved"
              : type === "customers"
                ? "Customer added to your studio"
                : "Saved to your studio",
      );
      return saved;
    } catch (e: any) {
      notify(e.message);
      throw e;
    } finally {
      setBusy(false);
    }
  };
  const signIn = async (r: any) => {
    if (r.recoveryCode) setRecovery(r.recoveryCode);
    await load();
  };
  const signOut = async () => {
    try {
      if (!demo) await api("/api/auth/logout", { method: "POST", body: "{}" });
      setData(null);
      setDemo(false);
      history.replaceState(null, "", location.pathname);
      setLoading(false);
    } catch (e: any) {
      notify(e.message);
    }
  };
  if (loading)
    return (
      <div className="loading">
        <span className="brand-icon">
          <Scissors />
        </span>
        <LoaderCircle className="spin" />
        <span>Opening your studio…</span>
      </div>
    );
  if (!data)
    return (
      <Auth
        needsSetup={needsSetup}
        onSignedIn={signIn}
        onDemo={() => {
          history.replaceState(null, "", "?demo=1");
          setDemo(true);
        }}
      />
    );
  const activeCustomers = data.customers.filter((c) => !c.archived),
    customersById = Object.fromEntries(data.customers.map((c) => [c.id, c])),
    servicesById = Object.fromEntries(data.services.map((s) => [s.id, s]));
  const paid = (id: string) =>
    data.payments
      .filter((p) => p.appointmentId === id)
      .reduce((s, p) => s + p.amountMinor, 0);
  const outstanding = data.appointments.filter(
    (a) =>
      !["Cancelled", "No-show"].includes(a.status) &&
      a.amountMinor > paid(a.id),
  );
  const days = Number(period),
    cutoff = new Date(
      Date.parse(today() + "T00:00:00Z") - (days - 1) * 86400000,
    )
      .toISOString()
      .slice(0, 10),
    payments = data.payments.filter(
      (p) => (!days || p.date >= cutoff) && p.date <= today(),
    ),
    revenue = payments.reduce((s, p) => s + p.amountMinor, 0),
    relevant = data.appointments.filter(
      (a) =>
        (!days || a.date >= cutoff) &&
        a.date <= today() &&
        !["Cancelled", "No-show"].includes(a.status),
    );
  const newCustomers = activeCustomers.filter(
      (c) => !days || c.createdAt?.slice(0, 10) >= cutoff,
    ).length,
    uniqueClients = new Set(relevant.map((a) => a.customerId)),
    returning = Array.from(uniqueClients).filter(
      (id) =>
        data.appointments.filter(
          (a) => a.customerId === id && a.status === "Completed",
        ).length > 1,
    ).length,
    retention = uniqueClients.size
      ? Math.round((returning / uniqueClients.size) * 100)
      : 0;
  const todayBookings = data.appointments
    .filter((a) => a.date === date)
    .sort((a, b) => a.time.localeCompare(b.time));
  const team = (data.settings.team || data.settings.owner)
    .split(",")
    .map((t: string) => t.trim())
    .filter(Boolean);
  const birthdays = activeCustomers.filter(
    (c) => c.birthday === today().slice(5),
  );
  const changePage = (p: string) => {
    setPage(p);
    setMobile(false);
    setAlerts(false);
  };
  const exportCustomers = () => {
    exportCsv(
      "studio-customers-" + today() + ".csv",
      [
        "Name",
        "Phone",
        "Email",
        "Location",
        "Hair type",
        "Texture",
        "Length",
        "Preferred styles",
        "Preferred stylist",
        "Sensitivities",
        "Notes",
        "Birthday (MM-DD)",
        "Source",
        "Contact preference",
        "Marketing consent",
        "Photo consent",
      ],
      activeCustomers.map((c) => [
        c.name,
        c.phone,
        c.email,
        c.city,
        c.hairType,
        c.hairTexture,
        c.hairLength,
        c.preferredStyles,
        c.preferredStylist,
        c.sensitivities,
        c.notes,
        c.birthday,
        c.source,
        c.contactPreference,
        c.marketingConsent ? "Yes" : "No",
        c.photoConsent ? "Yes" : "No",
      ]),
    );
    notify("Customer CSV downloaded");
  };
  const appointmentsTable = (items: Row[], full = false) => (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Customer</th>
            <th>Service</th>
            <th>{full ? "Date & time" : "Time"}</th>
            <th>Stylist</th>
            <th>Status</th>
            <th className="align-right">Amount</th>
            <th>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((a, i) => {
            const c = customersById[a.customerId];
            return (
              <tr
                key={a.id}
                onClick={() => setModal({ type: "booking-detail", record: a })}
                className="click-row"
              >
                <td>
                  <div className="customer-cell">
                    <Avatar name={c?.name || "Customer"} index={i} small />
                    <div>
                      <strong>{c?.name || "Customer"}</strong>
                      <span>
                        {c?.hairType || "Client"}
                        {c?.hairType ? " hair" : ""}
                      </span>
                    </div>
                  </div>
                </td>
                <td>{servicesById[a.serviceId]?.name || "Service"}</td>
                <td>
                  {full && (
                    <span className="date-inline">{formatDate(a.date)} · </span>
                  )}
                  {a.time}
                </td>
                <td>
                  <span className="stylist-dot" />
                  {a.stylist}
                </td>
                <td>
                  <Status status={a.status} />
                </td>
                <td className="align-right amount">{money(a.amountMinor)}</td>
                <td>
                  <button
                    className="icon-button"
                    aria-label={"View booking for " + c?.name}
                    onClick={(e) => {
                      e.stopPropagation();
                      setModal({ type: "booking-detail", record: a });
                    }}
                  >
                    <MoreHorizontal size={18} />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {!items.length && (
        <Empty
          icon={CalendarDays}
          title="A little breathing room"
          text="Add an appointment to fill your studio calendar."
          action="New appointment"
          onAction={() => setModal({ type: "appointment" })}
        />
      )}
    </div>
  );
  return (
    <div className="app-shell">
      <div
        className={`mobile-backdrop ${mobile ? "show" : ""}`}
        onClick={() => setMobile(false)}
      />
      <aside className={`sidebar ${mobile ? "open" : ""}`}>
        <a className="brand" onClick={() => changePage("Overview")}>
          <span className="brand-icon">
            <Scissors size={23} />
          </span>
          <span>
            {data.settings.name.replace(/ Studio$/i, "").toLowerCase()}
            <span className="brand-sub">STUDIO</span>
          </span>
        </a>
        <div className="workspace-label">YOUR WORKSPACE</div>
        <nav>
          {nav.map(([label, Icon]) => (
            <button
              key={label}
              className={`nav-item ${page === label ? "active" : ""}`}
              onClick={() => changePage(label)}
            >
              <Icon size={19} />
              <span>{label}</span>
              {label === "Appointments" && (
                <span className="nav-count">
                  {
                    data.appointments.filter(
                      (a) =>
                        a.date === today() &&
                        !["Cancelled", "No-show"].includes(a.status),
                    ).length
                  }
                </span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="studio-note">
            <span className="note-icon">
              <Flower2 size={25} strokeWidth={1.3} />
            </span>
            <h4>A little room to grow</h4>
            <p>
              Every great client experience
              <br />
              starts with the little details.
            </p>
            <button onClick={() => setModal({ type: "customer" })}>
              Add your next customer <Plus size={14} />
            </button>
          </div>
          <button
            className={`nav-item ${page === "Settings" ? "active" : ""}`}
            onClick={() => changePage("Settings")}
          >
            <Settings size={18} />
            <span>Settings</span>
          </button>
          <button className="nav-item" onClick={() => setHelp(true)}>
            <CircleHelp size={18} />
            <span>Help & getting started</span>
          </button>
          <div className="sidebar-account">
            <Avatar name={data.settings.owner || "Owner"} small />
            <div>
              <strong>{data.settings.owner}</strong>
              <span>Studio owner</span>
            </div>
            <button
              className="icon-button"
              onClick={signOut}
              aria-label={demo ? "Leave demo" : "Sign out"}
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="topbar-breadcrumb">
            <button
              className="icon-button mobile-menu"
              aria-label="Open menu"
              onClick={() => setMobile(true)}
            >
              <Menu size={21} />
            </button>
            <span>Workspace</span>
            <ChevronRight size={14} />
            <strong>{page}</strong>
          </div>
          <div className="topbar-actions">
            <div className="global-search">
              <Search size={17} />
              <input
                ref={searchRef}
                placeholder="Search customers…"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  changePage("Customers");
                }}
              />
              <kbd>Ctrl K</kbd>
            </div>
            <span className="topbar-divider" />
            <div className="alerts-wrap">
              <button
                className="icon-button notification-button"
                aria-label="Studio notifications"
                aria-expanded={alerts}
                onClick={() => setAlerts(!alerts)}
              >
                <Bell size={19} />
                {birthdays.length > 0 && <i />}
              </button>
              {alerts && (
                <div className="alerts-panel">
                  <h4>Studio reminders</h4>
                  {birthdays.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => {
                        setModal({ type: "customer-detail", record: c });
                        setAlerts(false);
                      }}
                    >
                      It’s {c.name.split(" ")[0]}’s birthday today
                    </button>
                  ))}
                  <p>
                    {outstanding.length} booking
                    {outstanding.length === 1 ? " has" : "s have"} an
                    outstanding balance
                  </p>
                  <button
                    className="text-button"
                    onClick={() => changePage("Payments")}
                  >
                    View payment balances
                  </button>
                </div>
              )}
            </div>
            <Avatar name={data.settings.owner} small />
          </div>
        </header>
        {demo && (
          <div className="demo-banner">
            <span>
              <Sparkles size={14} /> Demo workspace · Sample data saved in this
              browser
            </span>
            <button
              onClick={() => {
                setData(demoState());
                notify("Demo data reset");
              }}
            >
              <RefreshCw size={12} /> Reset demo
            </button>
            <button onClick={signOut}>
              Set up your studio <ChevronRight size={14} />
            </button>
          </div>
        )}
        <main className="content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                {page === "Overview"
                  ? new Date().toLocaleDateString("en-GB", {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                      timeZone: "Africa/Lagos",
                    })
                  : "YOUR STUDIO, IN THE DETAILS"}
              </div>
              <h1>
                {page === "Overview" ? (
                  <>
                    A beautiful day for business
                    <span className="heading-flower">✳</span>
                  </>
                ) : page === "Customers" ? (
                  "Your people, remembered."
                ) : page === "Appointments" ? (
                  "Make room for great hair."
                ) : page === "Services" ? (
                  "Your craft, on the menu."
                ) : page === "Payments" ? (
                  "Every detail, accounted for."
                ) : (
                  "Make it your studio."
                )}
              </h1>
              <p>
                {page === "Overview"
                  ? `Here’s what’s happening at ${data.settings.name} today.`
                  : page === "Customers"
                    ? "The preferences, stories, and little details behind every appointment."
                    : page === "Appointments"
                      ? "Keep every appointment and every stylist in sync."
                      : page === "Services"
                        ? "A considered collection of everything your studio does best."
                        : page === "Payments"
                          ? "Track payments, deposits, and outstanding balances."
                          : "The essentials that make your workspace feel like yours."}
              </p>
            </div>
            <div className="heading-actions">
              {page === "Overview" ? (
                <>
                  <BButton
                    variant="secondary"
                    onPress={() => setModal({ type: "customer" })}
                  >
                    <UsersRound size={16} />
                    Add customer
                  </BButton>
                  <BButton onPress={() => setModal({ type: "appointment" })}>
                    <Plus size={17} />
                    New appointment
                  </BButton>
                </>
              ) : page === "Customers" ? (
                <>
                  <BButton variant="secondary" onPress={exportCustomers}>
                    <Download size={16} />
                    Export
                  </BButton>
                  <BButton onPress={() => setModal({ type: "customer" })}>
                    <Plus size={17} />
                    Add customer
                  </BButton>
                </>
              ) : page === "Appointments" ? (
                <BButton onPress={() => setModal({ type: "appointment" })}>
                  <Plus size={17} />
                  New appointment
                </BButton>
              ) : page === "Services" ? (
                <BButton onPress={() => setModal({ type: "service" })}>
                  <Plus size={17} />
                  Add service
                </BButton>
              ) : page === "Payments" ? (
                <BButton onPress={() => setModal({ type: "payment" })}>
                  <Plus size={17} />
                  Record payment
                </BButton>
              ) : null}
            </div>
          </div>
          {page === "Overview" && (
            <>
              <div className="overview-toolbar">
                <div className="section-tabs">
                  <button className="selected">Studio overview</button>
                </div>
                <label className="period-picker">
                  <CalendarDays size={15} />
                  <select
                    value={period}
                    onChange={(e) => setPeriod(e.target.value)}
                  >
                    <option value="7">Last 7 days</option>
                    <option value="30">Last 30 days</option>
                    <option value="0">All time</option>
                  </select>
                  <ChevronDown size={14} />
                </label>
              </div>
              <div className="stats-grid">
                <Stat
                  label="Total revenue"
                  value={money(revenue)}
                  icon={Wallet}
                  note={`${payments.length} payments received`}
                  trend="Collected"
                />
                <Stat
                  label="Appointments"
                  value={String(relevant.length)}
                  icon={CalendarDays}
                  note={`${data.appointments.filter((a) => a.date === today() && !["Cancelled", "No-show"].includes(a.status)).length} on the calendar today`}
                  trend="Booked"
                />
                <Stat
                  label="New customers"
                  value={String(newCustomers)}
                  icon={UsersRound}
                  note={`${activeCustomers.length} customers in your studio`}
                  trend="Growing"
                />
                <Stat
                  label="Returning clients"
                  value={retention + "%"}
                  icon={Flower2}
                  note="Clients with more than one completed visit"
                  trend="Loyalty"
                />
              </div>
              <div className="insights-grid">
                <RevenueChart payments={payments} period={days} />
                <div className="card services-card">
                  <div className="card-heading">
                    <div>
                      <h3>Most-loved services</h3>
                      <p>What keeps your clients coming back</p>
                    </div>
                    <span className="muted-icon">
                      <Scissors size={18} />
                    </span>
                  </div>
                  <div className="service-bars">
                    {data.services
                      .slice()
                      .map((s) => ({
                        ...s,
                        name: s.name,
                        count: relevant.filter((a) => a.serviceId === s.id)
                          .length,
                      }))
                      .sort((a, b) => b.count - a.count)
                      .slice(0, 4)
                      .map((s, i, arr) => (
                        <div className="service-bar-row" key={s.id}>
                          <div>
                            <span>{s.name}</span>
                            <strong>
                              {s.count}
                              <small> bookings</small>
                            </strong>
                          </div>
                          <div className="bar-track">
                            <span
                              className={"bar-fill fill-" + i}
                              style={{
                                width: `${s.count ? Math.max(8, (s.count / (arr[0].count || 1)) * 100) : 0}%`,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    {!data.services.length && (
                      <p className="empty-hint">
                        Add your services to start seeing what’s popular.
                      </p>
                    )}
                  </div>
                  <div className="service-foot">
                    <span className="tiny-flower">
                      <Flower2 size={15} />
                    </span>
                    <span>A little insight into your signature work.</span>
                  </div>
                </div>
              </div>
              <div className="bottom-grid">
                <section className="card appointments-card">
                  <div className="card-heading">
                    <div>
                      <h3>
                        Today at the studio{" "}
                        <span className="count-badge">
                          {todayBookings.length}
                        </span>
                      </h3>
                      <p>A little planning for a lovely day.</p>
                    </div>
                    <button
                      className="text-button"
                      onClick={() => changePage("Appointments")}
                    >
                      View calendar <ChevronRight size={15} />
                    </button>
                  </div>
                  {appointmentsTable(todayBookings.slice(0, 5))}
                </section>
                <aside className="care-card">
                  <div className="care-heading">
                    <Flower2 size={24} strokeWidth={1.3} />
                    <span>THE LITTLE THINGS</span>
                  </div>
                  <h3>
                    A personal touch
                    <br />
                    goes a long way.
                  </h3>
                  <p>
                    {birthdays.length
                      ? `${birthdays[0].name.split(" ")[0]} has a birthday today. Make their next visit a little special.`
                      : "Remember their favourite style, their go-to stylist, and how they like to be cared for."}
                  </p>
                  <div className="care-avatars">
                    {activeCustomers.slice(0, 4).map((c, i) => (
                      <Avatar key={c.id} name={c.name} index={i} small />
                    ))}
                    <span>Care looks good on you.</span>
                  </div>
                  <button onClick={() => changePage("Customers")}>
                    Get to know your customers <ChevronRight size={15} />
                  </button>
                </aside>
              </div>
            </>
          )}
          {page === "Customers" && (
            <section className="card">
              <div className="list-toolbar">
                <div className="section-tabs">
                  <button
                    className={
                      customerFilter === "All customers" ? "selected" : ""
                    }
                    onClick={() => setCustomerFilter("All customers")}
                  >
                    All customers <span>{activeCustomers.length}</span>
                  </button>
                  <button
                    className={customerFilter === "Archived" ? "selected" : ""}
                    onClick={() => setCustomerFilter("Archived")}
                  >
                    Archived
                  </button>
                </div>
                <div className="table-search">
                  <Search size={16} />
                  <input
                    placeholder="Name, phone, or style…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
              </div>
              <div className="table-scroll">
                <table className="customer-table">
                  <thead>
                    <tr>
                      <th>Customer</th>
                      <th>Hair profile</th>
                      <th>Preferred style</th>
                      <th>Last visit</th>
                      <th>Total spend</th>
                      <th>Contact</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {data.customers
                      .filter(
                        (c) =>
                          (customerFilter === "Archived"
                            ? c.archived
                            : !c.archived) &&
                          [c.name, c.phone, c.email, c.preferredStyles].some(
                            (v) =>
                              String(v || "")
                                .toLowerCase()
                                .includes(query.toLowerCase()),
                          ),
                      )
                      .map((c, i) => {
                        const visits = data.appointments
                            .filter(
                              (a) =>
                                a.customerId === c.id &&
                                a.status === "Completed",
                            )
                            .sort((a, b) => b.date.localeCompare(a.date)),
                          spend = data.payments
                            .filter(
                              (p) =>
                                data.appointments.find(
                                  (a) => a.id === p.appointmentId,
                                )?.customerId === c.id,
                            )
                            .reduce((s, p) => s + p.amountMinor, 0);
                        return (
                          <tr
                            key={c.id}
                            className="click-row"
                            onClick={() =>
                              setModal({ type: "customer-detail", record: c })
                            }
                          >
                            <td>
                              <div className="customer-cell">
                                <Avatar name={c.name} index={i} />
                                <div>
                                  <strong>{c.name}</strong>
                                  <span>
                                    {c.email || c.city || "New to your studio"}
                                  </span>
                                </div>
                              </div>
                            </td>
                            <td>
                              <span className="hair-tag">
                                {c.hairType || "Not added"}
                              </span>
                              {c.hairTexture && (
                                <span className="cell-secondary">
                                  {c.hairTexture} texture
                                </span>
                              )}
                            </td>
                            <td>{c.preferredStyles || "—"}</td>
                            <td>
                              {visits[0]
                                ? formatDate(visits[0].date)
                                : "No visits yet"}
                              <span className="cell-secondary">
                                {visits.length} completed visits
                              </span>
                            </td>
                            <td className="amount">{money(spend)}</td>
                            <td>
                              {c.phone}
                              <span className="cell-secondary">
                                {c.contactPreference}
                              </span>
                            </td>
                            <td>
                              <button
                                className="icon-button"
                                aria-label={"View " + c.name}
                              >
                                <MoreHorizontal size={18} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
                {!data.customers.filter(
                  (c) =>
                    (customerFilter === "Archived"
                      ? c.archived
                      : !c.archived) &&
                    [c.name, c.phone, c.email, c.preferredStyles].some((v) =>
                      String(v || "")
                        .toLowerCase()
                        .includes(query.toLowerCase()),
                    ),
                ).length && (
                  <Empty
                    icon={UsersRound}
                    title={
                      query
                        ? "No matching customers"
                        : "Every client starts with a hello"
                    }
                    text={
                      query
                        ? "Try another name, phone number, or style."
                        : "Add your first customer and make their next visit personal."
                    }
                    action={query ? "Clear search" : "Add customer"}
                    onAction={() =>
                      query ? setQuery("") : setModal({ type: "customer" })
                    }
                  />
                )}
              </div>
              <div className="table-footer">
                <span>
                  {
                    data.customers.filter((c) =>
                      customerFilter === "Archived" ? c.archived : !c.archived,
                    ).length
                  }{" "}
                  customers · Details that make a difference
                </span>
                <span>
                  Private to your studio <ShieldCheck size={13} />
                </span>
              </div>
            </section>
          )}
          {page === "Appointments" && (
            <section className="card">
              <div className="list-toolbar">
                <div className="date-controls">
                  <button
                    className="icon-button"
                    aria-label="Previous day"
                    onClick={() => {
                      const d = new Date(date + "T12:00:00");
                      d.setDate(d.getDate() - 1);
                      setDate(d.toISOString().slice(0, 10));
                    }}
                  >
                    <ChevronLeft size={17} />
                  </button>
                  <input
                    type="date"
                    aria-label="Appointment date"
                    value={date}
                    onChange={(e) => setDate(e.target.value || today())}
                  />
                  <button
                    className="icon-button"
                    aria-label="Next day"
                    onClick={() => {
                      const d = new Date(date + "T12:00:00");
                      d.setDate(d.getDate() + 1);
                      setDate(d.toISOString().slice(0, 10));
                    }}
                  >
                    <ChevronRight size={17} />
                  </button>
                  <button
                    className="text-button"
                    onClick={() => setDate(today())}
                  >
                    Today
                  </button>
                </div>
                <label className="period-picker">
                  <select
                    aria-label="Filter appointment status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    {[
                      "All statuses",
                      "Confirmed",
                      "Arrived",
                      "In progress",
                      "Completed",
                      "Cancelled",
                      "No-show",
                    ].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                  <ChevronDown size={14} />
                </label>
              </div>
              {appointmentsTable(
                todayBookings.filter(
                  (a) =>
                    statusFilter === "All statuses" ||
                    a.status === statusFilter,
                ),
                true,
              )}
            </section>
          )}
          {page === "Services" && (
            <div className="services-grid">
              {data.services.map((s, i) => (
                <div
                  key={s.id}
                  className={`card service-tile ${!s.active ? "inactive" : ""}`}
                >
                  <div className="service-tile-top">
                    <span className={`service-icon ${colors[i % 5]}`}>
                      <Scissors size={23} />
                    </span>
                    <button
                      className="icon-button"
                      onClick={() => setModal({ type: "service", record: s })}
                      aria-label={"Edit " + s.name}
                    >
                      <MoreHorizontal size={21} />
                    </button>
                  </div>
                  <span className="service-category">{s.category}</span>
                  <h3>{s.name}</h3>
                  <div className="service-price">
                    <strong>{money(s.amountMinor)}</strong>
                    <span>
                      <Clock3 size={14} />
                      {s.duration} min
                    </span>
                  </div>
                  <div className="service-tile-footer">
                    <span>
                      {s.active ? "Available to book" : "Not currently offered"}
                    </span>
                    <button
                      className="text-button"
                      onClick={() => setModal({ type: "service", record: s })}
                    >
                      Edit service
                    </button>
                  </div>
                </div>
              ))}
              {!data.services.length && (
                <div className="card">
                  <Empty
                    icon={Scissors}
                    title="Let your craft shine"
                    text="Add your services, prices, and durations."
                    action="Add your first service"
                    onAction={() => setModal({ type: "service" })}
                  />
                </div>
              )}
            </div>
          )}
          {page === "Payments" && (
            <>
              <div className="payment-summary">
                <Stat
                  label="Payments received"
                  value={money(
                    data.payments.reduce((s, p) => s + p.amountMinor, 0),
                  )}
                  icon={Wallet}
                  note="All time"
                />
                <Stat
                  label="Outstanding balance"
                  value={money(
                    outstanding.reduce(
                      (s, a) => s + a.amountMinor - paid(a.id),
                      0,
                    ),
                  )}
                  icon={Clock3}
                  note={`${outstanding.length} bookings with a balance`}
                />
                <Stat
                  label="Average payment"
                  value={money(
                    data.payments.length
                      ? data.payments.reduce((s, p) => s + p.amountMinor, 0) /
                          data.payments.length
                      : 0,
                  )}
                  icon={CheckCheck}
                  note={`${data.payments.length} payments recorded`}
                />
              </div>
              <section className="card">
                <div className="card-heading">
                  <div>
                    <h3>Payment activity</h3>
                    <p>Every deposit and payment, in one place</p>
                  </div>
                  <button
                    className="text-button"
                    onClick={() => {
                      exportCsv(
                        "studio-payments-" + today() + ".csv",
                        [
                          "Date",
                          "Customer",
                          "Service",
                          "Amount (NGN)",
                          "Method",
                          "Note",
                        ],
                        data.payments.map((p) => {
                          const a = data.appointments.find(
                            (a) => a.id === p.appointmentId,
                          );
                          return [
                            p.date,
                            customersById[a?.customerId]?.name,
                            servicesById[a?.serviceId]?.name,
                            p.amountMinor / 100,
                            p.method,
                            p.note,
                          ];
                        }),
                      );
                      notify("Payment CSV downloaded");
                    }}
                  >
                    <Download size={15} />
                    Export
                  </button>
                </div>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Customer</th>
                        <th>Service</th>
                        <th>Date</th>
                        <th>Method</th>
                        <th className="align-right">Amount paid</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.payments
                        .slice()
                        .sort((a, b) => b.date.localeCompare(a.date))
                        .map((p, i) => {
                          const a = data.appointments.find(
                              (a) => a.id === p.appointmentId,
                            ),
                            c = customersById[a?.customerId];
                          return (
                            <tr key={p.id}>
                              <td>
                                <div className="customer-cell">
                                  <Avatar
                                    small
                                    name={c?.name || "Customer"}
                                    index={i}
                                  />
                                  <strong>{c?.name || "Customer"}</strong>
                                </div>
                              </td>
                              <td>
                                {servicesById[a?.serviceId]?.name || "Service"}
                              </td>
                              <td>{formatDate(p.date)}</td>
                              <td>
                                <span className="hair-tag">{p.method}</span>
                              </td>
                              <td className="amount align-right">
                                {money(p.amountMinor)}
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                  {!data.payments.length && (
                    <Empty
                      icon={Wallet}
                      title="Ready when you are"
                      text="Record a deposit or payment against a booking."
                      action="Record payment"
                      onAction={() => setModal({ type: "payment" })}
                    />
                  )}
                </div>
              </section>
              <section className="card outstanding-card">
                <div className="card-heading">
                  <div>
                    <h3>Outstanding balances</h3>
                    <p>Bookings with a remaining amount to collect</p>
                  </div>
                </div>
                {outstanding.length ? (
                  <div className="balance-list">
                    {outstanding.map((a) => (
                      <div key={a.id}>
                        <span>
                          <strong>{customersById[a.customerId]?.name}</strong>
                          <small>
                            {servicesById[a.serviceId]?.name} ·{" "}
                            {formatDate(a.date)}
                          </small>
                        </span>
                        <strong>{money(a.amountMinor - paid(a.id))}</strong>
                        <button
                          className="text-button"
                          onClick={() =>
                            setModal({
                              type: "payment",
                              record: { id: "", appointmentId: a.id } as Row,
                            })
                          }
                        >
                          Record payment
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="empty-hint">
                    You’re all caught up. No outstanding balances.
                  </p>
                )}
              </section>
            </>
          )}
          {page === "Settings" && (
            <SettingsForm
              settings={data.settings}
              onSave={(v: Row) => save("settings", v)}
              busy={busy}
              demo={demo}
            />
          )}
          <footer className="page-footer">
            <span>
              <span className="footer-flower">✳</span> A little structure. A
              lot of possibility.
            </span>
            <span>
              {data.settings.name} <i />{" "}
              {demo ? "Demo workspace" : "Private workspace"}
            </span>
          </footer>
        </main>
      </div>
      {toast && (
        <div className="toast" role="status">
          <Check size={17} />
          <span>{toast}</span>
          <button
            onClick={() => setToast("")}
            aria-label="Dismiss notification"
          >
            <X size={15} />
          </button>
        </div>
      )}
      {modal?.type === "customer" && (
        <CustomerForm
          record={modal.record}
          team={team}
          busy={busy}
          close={() => setModal(null)}
          onSave={(v: Row) => save("customers", v)}
        />
      )}
      {modal?.type === "service" && (
        <ServiceForm
          record={modal.record}
          busy={busy}
          close={() => setModal(null)}
          onSave={(v: Row) => save("services", v)}
        />
      )}
      {modal?.type === "appointment" && (
        <BookingForm
          data={data}
          record={modal.record}
          team={team}
          busy={busy}
          close={() => setModal(null)}
          onSave={(v: Row) => save("appointments", v)}
        />
      )}
      {modal?.type === "payment" && (
        <PaymentForm
          data={data}
          record={modal.record}
          busy={busy}
          close={() => setModal(null)}
          onSave={(v: Row) => save("payments", v)}
        />
      )}
      {modal?.type === "customer-detail" && modal.record && (
        <Modal
          title="Customer profile"
          subtitle="The little details that make every visit feel personal."
          close={() => setModal(null)}
          wide
        >
          <CustomerDetail
            customer={modal.record}
            data={data}
            onEdit={() => setModal({ type: "customer", record: modal.record })}
            onBook={() =>
              setModal({
                type: "appointment",
                record: { id: "", customerId: modal.record!.id } as Row,
              })
            }
            onArchive={() =>
              save("customers", {
                ...modal.record,
                archived: !modal.record?.archived,
              }).catch(() => {})
            }
            busy={busy}
          />
        </Modal>
      )}
      {modal?.type === "booking-detail" && modal.record && (
        <BookingDetail
          record={modal.record}
          customer={customersById[modal.record.customerId]}
          service={servicesById[modal.record.serviceId]}
          paid={paid(modal.record.id)}
          busy={busy}
          close={() => setModal(null)}
          onEdit={() => setModal({ type: "appointment", record: modal.record })}
          onPayment={() =>
            setModal({
              type: "payment",
              record: { id: "", appointmentId: modal.record!.id } as Row,
            })
          }
          onStatus={(status: string) =>
            save("appointments", { ...modal.record, status }).catch(() => {})
          }
        />
      )}
      {recovery && (
        <Modal
          title="Save your recovery code"
          subtitle="This is shown once. Keep it somewhere safe so you can recover your account."
          close={() => setRecovery("")}
        >
          <div className="modal-body">
            <div className="recovery-code">{recovery}</div>
            <BButton
              variant="secondary"
              onPress={() => {
                navigator.clipboard
                  .writeText(recovery)
                  .then(() => notify("Recovery code copied"))
                  .catch(() =>
                    notify("Select and copy the recovery code manually"),
                  );
              }}
            >
              <Copy size={15} />
              Copy recovery code
            </BButton>
          </div>
          <div className="modal-actions">
            <BButton onPress={() => setRecovery("")}>
              I’ve saved my code
            </BButton>
          </div>
        </Modal>
      )}
      {help && (
        <Modal
          title="A little help getting started"
          close={() => setHelp(false)}
        >
          <div className="modal-body help-content">
            <p>
              <strong>1. Make it yours</strong>Set your studio name and stylist
              names in Settings.
            </p>
            <p>
              <strong>2. Add your services</strong>Give each service a price and
              a duration before booking.
            </p>
            <p>
              <strong>3. Get to know your customers</strong>Add a name and phone
              number. Hair details and consent are optional.
            </p>
            <p>
              <strong>4. Book, care, collect</strong>Schedule appointments,
              update their status, and record deposits and payments.
            </p>
            <p>
              <strong>Your workspace is private</strong>Only the studio owner
              can sign in. Store your recovery code safely. Customer and payment
              exports are available in their respective sections.
            </p>
            <small>
              Payments are records of money you collect elsewhere. This app does
              not charge cards or send messages.
            </small>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Empty({ icon: Icon, title, text, action, onAction }: any) {
  return (
    <div className="empty-state">
      <span>
        <Icon size={26} />
      </span>
      <h3>{title}</h3>
      <p>{text}</p>
      <BButton variant="secondary" onPress={onAction}>
        <Plus size={15} />
        {action}
      </BButton>
    </div>
  );
}
function Stat({ label, value, icon: Icon, note, trend }: any) {
  return (
    <div className="card stat-card">
      <div className="stat-top">
        <span>{label}</span>
        <Icon size={18} />
      </div>
      <strong className="stat-value">{value}</strong>
      <div className="stat-foot">
        {trend && (
          <span className="stat-trend">
            <ArrowUpRight size={12} />
            {trend}
          </span>
        )}
        <span>{note}</span>
      </div>
    </div>
  );
}
function RevenueChart({
  payments,
  period,
}: {
  payments: Row[];
  period: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const oldest = payments.length
    ? payments.reduce((a, p) => (p.date < a ? p.date : a), today())
    : today();
  const span =
      period ||
      Math.max(
        1,
        Math.ceil(
          (new Date(today() + "T12:00:00").getTime() -
            new Date(oldest + "T12:00:00").getTime()) /
            86400000,
        ) + 1,
      ),
    steps = Math.min(span, period === 7 ? 7 : 12);
  const buckets = Array.from({ length: steps }, (_, i) => {
    const base = Date.parse(today() + "T00:00:00Z") - (span - 1) * 86400000;
    const start = new Date(base + Math.floor((i * span) / steps) * 86400000);
    const end = new Date(
      base + (Math.floor(((i + 1) * span) / steps) - 1) * 86400000,
    );
    const from = start.toISOString().slice(0, 10),
      to = end.toISOString().slice(0, 10);
    return {
      label: formatDate(from),
      value: payments
        .filter((p) => p.date >= from && p.date <= to)
        .reduce((s, p) => s + p.amountMinor, 0),
    };
  });
  const max = Math.max(...buckets.map((b) => b.value), 10000000),
    total = payments.reduce((s, p) => s + p.amountMinor, 0);
  return (
    <section className="card revenue-card">
      <div className="card-heading">
        <div>
          <h3>Revenue overview</h3>
          <p>A little perspective on your progress</p>
        </div>
        <span className="chart-key">
          <i />
          Revenue
        </span>
      </div>
      <div className="revenue-total">
        <strong>{money(hover === null ? total : buckets[hover].value)}</strong>
        <span>
          {hover === null ? "collected this period" : buckets[hover].label}
        </span>
      </div>
      <div className="chart">
        <div className="chart-y">
          {[1, 0.75, 0.5, 0.25, 0].map((v) => (
            <span key={v}>{money(max * v, true)}</span>
          ))}
        </div>
        <div className="chart-plot">
          <div className="chart-lines">
            {[0, 1, 2, 3, 4].map((i) => (
              <i key={i} />
            ))}
          </div>
          <div className="chart-bars">
            {buckets.map((b, i) => (
              <button
                key={i}
                className={hover === i ? "hovered" : ""}
                style={{
                  height: `${Math.max(b.value ? 3 : 1, (b.value / max) * 100)}%`,
                }}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                aria-label={`${b.label}: ${money(b.value)}`}
              >
                <span />
              </button>
            ))}
          </div>
          <div className="chart-x">
            {buckets
              .filter((_, i) => i % Math.ceil(steps / 6) === 0)
              .map((b) => (
                <span key={b.label}>{b.label}</span>
              ))}
          </div>
        </div>
      </div>
      <div className="chart-footer">
        <span>
          <span className="chart-dot" />
          Every appointment is a step forward.
        </span>
        <span>NGN</span>
      </div>
    </section>
  );
}

function CustomerForm({ record, team, busy, close, onSave }: any) {
  const [v, setV] = useState({ ...blankCustomer, ...record }),
    [tab, setTab] = useState(0),
    [error, setError] = useState("");
  const update = (key: string) => (value: any) =>
    setV((p: any) => ({ ...p, [key]: value }));
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await onSave(v);
    } catch (e: any) {
      setError(e.message);
    }
  };
  return (
    <Modal
      title={record ? "Edit customer" : "A new face at the studio"}
      subtitle="Start with the essentials. You can always fill in the little details later."
      close={close}
      wide
    >
      <form onSubmit={submit}>
        <div className="form-tabs">
          {["Contact & profile", "Hair & care", "Preferences"].map((t, i) => (
            <button
              type="button"
              key={t}
              className={tab === i ? "active" : ""}
              onClick={() => setTab(i)}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="modal-body">
          <div hidden={tab !== 0}>
            <div className="form-section-label">THE ESSENTIALS</div>
            <div className="form-grid">
              <Text
                label="Full name *"
                value={v.name}
                onChange={update("name")}
                required
                maxLength={100}
                placeholder="e.g. Temi Adebayo"
                wide
              />
              <Text
                label="Phone / WhatsApp *"
                value={v.phone}
                onChange={update("phone")}
                required
                type="tel"
                maxLength={30}
                pattern="[+0-9\s()\-]{7,30}"
                placeholder="+234"
              />
              <Text
                label="Email address"
                value={v.email}
                onChange={update("email")}
                type="email"
                maxLength={254}
                placeholder="Optional"
              />
              <Text
                label="City / area"
                value={v.city}
                onChange={update("city")}
                maxLength={100}
                placeholder="e.g. Lekki, Lagos"
              />
              <Text
                label="Birthday (month-day)"
                value={v.birthday}
                onChange={update("birthday")}
                placeholder="MM-DD"
                pattern="(0[1-9]|1[0-2])-([0-2][0-9]|3[01])"
                hint="Optional. No birth year needed."
              />
              <Select
                label="How did they find you?"
                value={v.source}
                onChange={update("source")}
                options={[
                  "",
                  "Instagram",
                  "Referral",
                  "Walk-in",
                  "Google",
                  "TikTok",
                  "Other",
                ]}
              />
              <Select
                label="Preferred contact method"
                value={v.contactPreference}
                onChange={update("contactPreference")}
                options={["WhatsApp", "Phone", "Email"]}
              />
            </div>
          </div>
          <div hidden={tab !== 1}>
            <div className="form-section-label">UNDERSTAND THEIR HAIR</div>
            <div className="form-grid">
              <Select
                label="Hair type"
                value={v.hairType}
                onChange={update("hairType")}
                options={["", "Straight", "Wavy", "Curly", "Coily", "Locs"]}
              />
              <Select
                label="Hair texture"
                value={v.hairTexture}
                onChange={update("hairTexture")}
                options={["", "Fine", "Medium", "Coarse"]}
              />
              <Select
                label="Hair length"
                value={v.hairLength}
                onChange={update("hairLength")}
                options={[
                  "",
                  "Short",
                  "Shoulder length",
                  "Mid-back",
                  "Waist length",
                ]}
              />
              <Select
                label="Preferred stylist"
                value={v.preferredStylist}
                onChange={update("preferredStylist")}
                options={["", ...team]}
              />
              <Text
                label="Favourite styles / colour preferences"
                value={v.preferredStyles}
                onChange={update("preferredStyles")}
                placeholder="e.g. Medium knotless braids, natural black"
                maxLength={300}
                wide
              />
              <Field
                label="Product allergies or sensitivities"
                wide
                hint="Only record information the customer chooses to share."
              >
                <textarea
                  value={v.sensitivities}
                  onChange={(e) => update("sensitivities")(e.target.value)}
                  maxLength={500}
                  placeholder="e.g. Avoid fragranced products"
                  rows={3}
                />
              </Field>
              <Field label="Stylist notes" wide>
                <textarea
                  value={v.notes}
                  onChange={(e) => update("notes")(e.target.value)}
                  maxLength={2000}
                  placeholder="Care preferences, formulas, or details for their next visit"
                  rows={3}
                />
              </Field>
            </div>
          </div>
          <div hidden={tab !== 2}>
            <div className="form-section-label">LET THE CUSTOMER CHOOSE</div>
            <p className="form-note">
              Keep these off unless the customer has explicitly agreed. You can
              update their choice at any time.
            </p>
            <BoardCheckbox
              className="consent-card"
              isSelected={v.marketingConsent}
              onChange={update("marketingConsent")}
            >
              <span>
                <strong>Offers & studio updates</strong>
                <small>
                  They agree to receive optional promotions through their
                  preferred contact method.
                </small>
              </span>
            </BoardCheckbox>
            <BoardCheckbox
              className="consent-card"
              isSelected={v.photoConsent}
              onChange={update("photoConsent")}
            >
              <span>
                <strong>Style photos & portfolio</strong>
                <small>
                  They agree that photos of their hairstyle may be used in the
                  studio’s portfolio or social pages.
                </small>
              </span>
            </BoardCheckbox>
            <div className="privacy-note">
              <ShieldCheck size={18} />
              <span>
                Customer information stays in your private workspace. Collect
                only what helps you provide the service.
              </span>
            </div>
          </div>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
        </div>
        <div className="modal-actions">
          <span>* Required fields</span>
          <BButton variant="secondary" onPress={close}>
            Cancel
          </BButton>
          <BButton type="submit" disabled={busy} onPress={() => setTab(0)}>
            {busy ? "Saving…" : record ? "Save changes" : "Add customer"}
          </BButton>
        </div>
      </form>
    </Modal>
  );
}
function ServiceForm({ record, busy, close, onSave }: any) {
  const [v, setV] = useState({
      name: "",
      category: "Braids & locs",
      duration: 60,
      amountMinor: 0,
      active: true,
      ...record,
    }),
    [error, setError] = useState("");
  const change = (key: string) => (val: any) =>
    setV((p: any) => ({ ...p, [key]: val }));
  return (
    <Modal
      title={record ? "Edit service" : "Add a signature service"}
      subtitle="Set a price and allow enough time for your best work."
      close={close}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await onSave(v);
          } catch (e: any) {
            setError(e.message);
          }
        }}
      >
        <div className="modal-body form-grid">
          <Text
            label="Service name *"
            value={v.name}
            onChange={change("name")}
            required
            maxLength={100}
            wide
          />
          <Select
            label="Category"
            value={v.category}
            onChange={change("category")}
            options={[
              "Braids & locs",
              "Styling",
              "Hair care",
              "Wigs",
              "Colour",
              "Other",
            ]}
          />
          <Text
            label="Duration (minutes) *"
            value={v.duration}
            onChange={(n: string) => change("duration")(Number(n))}
            type="number"
            min={15}
            max={720}
            step={15}
            required
          />
          <Text
            label="Price (NGN) *"
            value={v.amountMinor / 100}
            onChange={(n: string) =>
              change("amountMinor")(Math.round(Number(n) * 100))
            }
            type="number"
            min={0}
            max={10000000}
            step="0.01"
            required
            wide
          />
          <label className="check-label wide">
            <input
              type="checkbox"
              checked={v.active}
              onChange={(e) => change("active")(e.target.checked)}
            />
            Available for new bookings
          </label>
          {error && (
            <p className="form-error wide" role="alert">
              {error}
            </p>
          )}
        </div>
        <div className="modal-actions">
          <BButton variant="secondary" onPress={close}>
            Cancel
          </BButton>
          <BButton type="submit" disabled={busy}>
            {busy ? "Saving…" : "Save service"}
          </BButton>
        </div>
      </form>
    </Modal>
  );
}
function BookingForm({ data, record, team, busy, close, onSave }: any) {
  const [v, setV] = useState({
      customerId: "",
      serviceId: "",
      date: today(),
      time: "09:00",
      stylist: team[0] || "",
      duration: 60,
      amountMinor: 0,
      status: "Confirmed",
      notes: "",
      ...record,
    }),
    [error, setError] = useState("");
  const change = (key: string) => (val: any) =>
    setV((p: any) => ({ ...p, [key]: val }));
  const services = data.services.filter(
      (s: Row) => s.active || s.id === v.serviceId,
    ),
    customers = data.customers.filter(
      (c: Row) => !c.archived || c.id === v.customerId,
    );
  return (
    <Modal
      title={
        record?.id ? "Edit appointment" : "Make their next visit a good one"
      }
      subtitle="A time, a style, and someone to bring it to life."
      close={close}
      wide
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const mins = (t: string) =>
            Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
          const conflict = data.appointments.some(
            (a: Row) =>
              a.id !== v.id &&
              a.date === v.date &&
              a.stylist === v.stylist &&
              !["Cancelled", "No-show"].includes(a.status) &&
              mins(a.time) < mins(v.time) + v.duration &&
              mins(v.time) < mins(a.time) + a.duration,
          );
          if (conflict && !["Cancelled", "No-show"].includes(v.status)) {
            setError("This stylist already has a booking at that time");
            return;
          }
          try {
            await onSave(v);
          } catch (e: any) {
            setError(e.message);
          }
        }}
      >
        <div className="modal-body">
          <div className="form-grid">
            <Select
              label="Customer *"
              value={v.customerId}
              onChange={change("customerId")}
              required
              options={[
                {
                  value: "",
                  label: customers.length
                    ? "Choose a customer"
                    : "Add a customer first",
                },
                ...customers.map((c: Row) => ({ value: c.id, label: c.name })),
              ]}
              wide
            />
            <Select
              label="Service *"
              value={v.serviceId}
              required
              onChange={(id: string) => {
                const s = services.find((s: Row) => s.id === id);
                setV((p: any) => ({
                  ...p,
                  serviceId: id,
                  duration: s?.duration || 60,
                  amountMinor: s?.amountMinor || 0,
                }));
              }}
              options={[
                {
                  value: "",
                  label: services.length
                    ? "Choose a service"
                    : "Add a service first",
                },
                ...services.map((s: Row) => ({
                  value: s.id,
                  label: s.name + " · " + money(s.amountMinor),
                })),
              ]}
              wide
            />
            <Text
              label="Date *"
              value={v.date}
              onChange={change("date")}
              type="date"
              required
            />
            <Text
              label="Time *"
              value={v.time}
              onChange={change("time")}
              type="time"
              required
            />
            <Select
              label="Stylist *"
              value={v.stylist}
              onChange={change("stylist")}
              options={Array.from(new Set([...team, v.stylist]))}
              required
            />
            <Text
              label="Duration (minutes) *"
              value={v.duration}
              onChange={(n: string) => change("duration")(Number(n))}
              type="number"
              min={15}
              max={720}
              step={15}
              required
            />
            <Text
              label="Agreed price (NGN) *"
              value={v.amountMinor / 100}
              onChange={(n: string) =>
                change("amountMinor")(Math.round(Number(n) * 100))
              }
              type="number"
              min={0}
              max={10000000}
              step="0.01"
              required
            />
            <Select
              label="Status"
              value={v.status}
              onChange={change("status")}
              options={[
                "Confirmed",
                "Arrived",
                "In progress",
                "Completed",
                "Cancelled",
                "No-show",
              ]}
            />
            <Field label="Booking notes" wide>
              <textarea
                value={v.notes}
                onChange={(e) => change("notes")(e.target.value)}
                rows={3}
                maxLength={1000}
                placeholder="Anything to remember before they arrive?"
              />
            </Field>
          </div>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {(!customers.length || !services.length) && (
            <p className="form-note">
              Add at least one customer and one service before making a booking.
            </p>
          )}
        </div>
        <div className="modal-actions">
          <BButton variant="secondary" onPress={close}>
            Cancel
          </BButton>
          <BButton
            type="submit"
            disabled={busy || !customers.length || !services.length}
          >
            {busy ? "Saving…" : "Save appointment"}
          </BButton>
        </div>
      </form>
    </Modal>
  );
}
function PaymentForm({ data, record, busy, close, onSave }: any) {
  const paid = (id: string) =>
    data.payments
      .filter((p: Row) => p.appointmentId === id)
      .reduce((s: number, p: Row) => s + p.amountMinor, 0);
  const eligible = data.appointments.filter(
    (a: Row) =>
      !["Cancelled", "No-show"].includes(a.status) &&
      a.amountMinor > paid(a.id),
  );
  const initial =
    eligible.find((a: Row) => a.id === record?.appointmentId) || eligible[0];
  const [v, setV] = useState({
      appointmentId: initial?.id || "",
      amountMinor: initial ? initial.amountMinor - paid(initial.id) : 0,
      date: today(),
      method: "Bank transfer",
      note: "",
    }),
    [error, setError] = useState("");
  const change = (key: string) => (val: any) =>
    setV((p) => ({ ...p, [key]: val }));
  const balance = eligible.find((a: Row) => a.id === v.appointmentId);
  return (
    <Modal
      title="Record a payment"
      subtitle="For deposits and payments collected outside the app."
      close={close}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            !balance ||
            v.amountMinor > balance.amountMinor - paid(balance.id) ||
            v.amountMinor <= 0
          ) {
            setError("Enter an amount within the outstanding balance");
            return;
          }
          try {
            await onSave(v);
          } catch (e: any) {
            setError(e.message);
          }
        }}
      >
        <div className="modal-body form-grid">
          <Select
            label="Booking *"
            value={v.appointmentId}
            required
            wide
            onChange={(id: string) => {
              const a = eligible.find((a: Row) => a.id === id);
              setV((p) => ({
                ...p,
                appointmentId: id,
                amountMinor: a ? a.amountMinor - paid(a.id) : 0,
              }));
            }}
            options={
              eligible.length
                ? eligible.map((a: Row) => ({
                    value: a.id,
                    label: `${data.customers.find((c: Row) => c.id === a.customerId)?.name} · ${formatDate(a.date)} · ${money(a.amountMinor - paid(a.id))} due`,
                  }))
                : [{ value: "", label: "No outstanding bookings" }]
            }
          />
          <Text
            label="Amount received (NGN) *"
            type="number"
            value={v.amountMinor / 100}
            onChange={(n: string) =>
              change("amountMinor")(Math.round(Number(n) * 100))
            }
            min="0.01"
            max={balance ? (balance.amountMinor - paid(balance.id)) / 100 : 0}
            step="0.01"
            required
          />
          <Select
            label="Payment method"
            value={v.method}
            onChange={change("method")}
            options={["Bank transfer", "Cash", "POS", "Online"]}
          />
          <Text
            label="Payment date *"
            type="date"
            value={v.date}
            onChange={change("date")}
            required
          />
          <Text
            label="Reference / note"
            value={v.note}
            onChange={change("note")}
            maxLength={500}
          />
          {error && (
            <p className="form-error wide" role="alert">
              {error}
            </p>
          )}
        </div>
        <div className="modal-actions">
          <BButton variant="secondary" onPress={close}>
            Cancel
          </BButton>
          <BButton type="submit" disabled={busy || !eligible.length}>
            {busy ? "Saving…" : "Record payment"}
          </BButton>
        </div>
      </form>
    </Modal>
  );
}
function CustomerDetail({
  customer: c,
  data,
  onEdit,
  onBook,
  onArchive,
  busy,
}: any) {
  const visits = data.appointments
    .filter((a: Row) => a.customerId === c.id)
    .sort((a: Row, b: Row) => b.date.localeCompare(a.date));
  return (
    <>
      <div className="modal-body">
        <div className="profile-header">
          <Avatar name={c.name} />
          <div>
            <h2>{c.name}</h2>
            <p>
              {c.city || "Your studio customer"}
              {c.archived ? " · Archived" : ""}
            </p>
          </div>
          <BButton variant="secondary" onPress={onEdit}>
            Edit profile
          </BButton>
        </div>
        <div className="detail-grid">
          {[
            ["Phone", c.phone],
            ["Email", c.email],
            [
              "Hair profile",
              [c.hairType, c.hairTexture, c.hairLength]
                .filter(Boolean)
                .join(" · "),
            ],
            ["Favourite styles", c.preferredStyles],
            ["Preferred stylist", c.preferredStylist],
            ["Contact preference", c.contactPreference],
            ["Birthday", c.birthday],
            ["How they found you", c.source],
            [
              "Offers & updates",
              c.marketingConsent ? "Agreed" : "Not opted in",
            ],
            ["Portfolio photos", c.photoConsent ? "Agreed" : "Not opted in"],
          ].map(([k, v]) => (
            <div key={k}>
              <span>{k}</span>
              <strong>{v || "Not added"}</strong>
            </div>
          ))}
        </div>
        {c.sensitivities && (
          <div className="sensitivity-note">
            <strong>Product sensitivities</strong>
            <p>{c.sensitivities}</p>
          </div>
        )}
        {c.notes && (
          <div className="profile-notes">
            <h4>Stylist notes</h4>
            <p>{c.notes}</p>
          </div>
        )}
        <h4 className="history-title">
          Visit history <span>{visits.length}</span>
        </h4>
        {visits.length ? (
          <div className="history-list">
            {visits.map((a: Row) => (
              <div key={a.id}>
                <span>
                  <strong>
                    {data.services.find((s: Row) => s.id === a.serviceId)?.name}
                  </strong>
                  <small>
                    {formatDate(a.date, {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}{" "}
                    · {a.stylist}
                  </small>
                </span>
                <Status status={a.status} />
                <strong>{money(a.amountMinor)}</strong>
              </div>
            ))}
          </div>
        ) : (
          <p className="form-note">
            Their story with your studio starts with their first appointment.
          </p>
        )}
      </div>
      <div className="modal-actions">
        <button
          className="text-button archive-button"
          disabled={busy}
          onClick={onArchive}
        >
          {c.archived ? "Restore customer" : "Archive customer"}
        </button>
        {!c.archived && (
          <BButton onPress={onBook}>
            <Plus size={15} />
            Book appointment
          </BButton>
        )}
      </div>
    </>
  );
}
function BookingDetail({
  record: a,
  customer,
  service,
  paid,
  busy,
  close,
  onEdit,
  onPayment,
  onStatus,
}: any) {
  return (
    <Modal
      title="Appointment details"
      subtitle={`${formatDate(a.date, { weekday: "long", day: "numeric", month: "long" })} · ${a.time}`}
      close={close}
    >
      <div className="modal-body">
        <div className="profile-header">
          <Avatar name={customer?.name || "Customer"} />
          <div>
            <h2>{customer?.name}</h2>
            <p>{service?.name}</p>
          </div>
          <Status status={a.status} />
        </div>
        <div className="detail-grid">
          {[
            ["Stylist", a.stylist],
            ["Duration", a.duration + " minutes"],
            ["Agreed price", money(a.amountMinor)],
            ["Paid so far", money(paid)],
            ["Outstanding", money(Math.max(0, a.amountMinor - paid))],
            ["Contact", customer?.phone],
          ].map(([k, v]) => (
            <div key={k}>
              <span>{k}</span>
              <strong>{v}</strong>
            </div>
          ))}
        </div>
        {customer?.sensitivities && (
          <div className="sensitivity-note">
            <strong>Product sensitivities</strong>
            <p>{customer.sensitivities}</p>
          </div>
        )}
        {a.notes && <p className="profile-notes">{a.notes}</p>}
        <Select
          label="Update appointment status"
          value={a.status}
          onChange={onStatus}
          options={[
            "Confirmed",
            "Arrived",
            "In progress",
            "Completed",
            "Cancelled",
            "No-show",
          ]}
        />
      </div>
      <div className="modal-actions">
        <BButton variant="secondary" onPress={onEdit} disabled={busy}>
          Edit appointment
        </BButton>
        {a.amountMinor > paid &&
          !["Cancelled", "No-show"].includes(a.status) && (
            <BButton onPress={onPayment} disabled={busy}>
              Record payment
            </BButton>
          )}
      </div>
    </Modal>
  );
}
function SettingsForm({ settings, onSave, busy, demo }: any) {
  const [v, setV] = useState({ ...settings }),
    [error, setError] = useState("");
  useEffect(() => setV({ ...settings }), [settings]);
  const change = (key: string) => (val: any) =>
    setV((p: any) => ({ ...p, [key]: val }));
  return (
    <form
      className="card settings-card"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await onSave(v);
        } catch (e: any) {
          setError(e.message);
        }
      }}
    >
      <div className="card-heading">
        <div>
          <h3>Studio details</h3>
          <p>A few essentials for your everyday.</p>
        </div>
        <Settings size={19} />
      </div>
      <div className="settings-body form-grid">
        <Text
          label="Studio name *"
          value={v.name}
          onChange={change("name")}
          required
          maxLength={100}
        />
        <Text
          label="Owner display name *"
          value={v.owner}
          onChange={change("owner")}
          required
          maxLength={100}
        />
        <Text
          label="Studio phone"
          value={v.phone}
          onChange={change("phone")}
          type="tel"
          maxLength={30}
        />
        <Text
          label="Studio email"
          value={v.email}
          onChange={change("email")}
          type="email"
          maxLength={254}
        />
        <Text
          label="Location"
          value={v.city}
          onChange={change("city")}
          maxLength={100}
        />
        <Text
          label="Monthly revenue target (NGN)"
          value={v.monthlyTargetMinor / 100}
          onChange={(n: string) =>
            change("monthlyTargetMinor")(Math.round(Number(n) * 100))
          }
          type="number"
          min={0}
          max={10000000}
        />
        <Text
          label="Stylist names *"
          value={v.team}
          onChange={change("team")}
          required
          maxLength={500}
          hint="Separate each name with a comma. e.g. Isabel, Teni, Dara"
          wide
        />
        <div className="settings-info wide">
          <ShieldCheck size={19} />
          <div>
            <strong>{demo ? "Demo workspace" : "Owner-only workspace"}</strong>
            <p>
              Currency: NGN · Time zone: Africa/Lagos
              <br />
              Your login email and recovery code protect access to the studio.
            </p>
          </div>
        </div>
        {error && (
          <p className="form-error wide" role="alert">
            {error}
          </p>
        )}
      </div>
      <div className="modal-actions">
        <BButton type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save studio details"}
        </BButton>
      </div>
    </form>
  );
}
