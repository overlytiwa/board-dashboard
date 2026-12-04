import {
  validateRecord,
  validateSettings,
  validatePassword,
  ValidationError,
} from "./validation.mjs";
const encoder = new TextEncoder();
const hex = (a) =>
  Array.from(new Uint8Array(a), (v) => v.toString(16).padStart(2, "0")).join(
    "",
  );
const token = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const hash = async (s) =>
  hex(await crypto.subtle.digest("SHA-256", encoder.encode(s)));
const passwordHash = async (p, s) => {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(p),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  return hex(
    await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        salt: encoder.encode(s),
        iterations: 100000,
        hash: "SHA-256",
      },
      key,
      256,
    ),
  );
};
const equal = (a, b) => {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length)
    return false;
  let n = 0;
  for (let i = 0; i < a.length; i++) n |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return n === 0;
};
const json = (v, status = 200, headers = {}) =>
  Response.json(v, {
    status,
    headers: { "Cache-Control": "no-store", ...headers },
  });
const cookie = (v, age = 604800, secure = true) =>
  `${secure ? "__Host-" : ""}studio_session=${v}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${secure ? "; Secure" : ""}`;
async function limited(env, request, action) {
  const key = await hash(
    `${action}:${request.headers.get("CF-Connecting-IP") || "local"}`,
  );
  const now = Date.now();
  const r = await env.DB.prepare(
    "INSERT INTO rate_limits(key,count,reset_at) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN reset_at<? THEN 1 ELSE count+1 END,reset_at=CASE WHEN reset_at<? THEN excluded.reset_at ELSE reset_at END RETURNING count",
  )
    .bind(key, now + 900000, now, now)
    .first();
  return r.count > 10;
}
async function userFromRequest(req, env) {
  const m = req.headers
    .get("Cookie")
    ?.match(/(?:^|;\s*)(?:__Host-)?studio_session=([a-f0-9]{64})(?:;|$)/);
  if (!m) return null;
  return env.DB.prepare(
    "SELECT users.id,users.name,users.email FROM sessions JOIN users ON users.id=sessions.user_id WHERE token_hash=? AND expires_at>?",
  )
    .bind(await hash(m[1]), Date.now())
    .first();
}
async function newSession(user, env, secure) {
  const s = token();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(
      Date.now(),
    ),
    env.DB.prepare("DELETE FROM rate_limits WHERE reset_at < ?").bind(
      Date.now(),
    ),
    env.DB.prepare(
      "INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)",
    ).bind(await hash(s), user.id, Date.now() + 604800000),
  ]);
  return cookie(s, 604800, secure);
}
async function body(req) {
  if (Number(req.headers.get("Content-Length")) > 30000)
    throw new ValidationError("Request is too large");
  const raw = await req.text();
  if (raw.length > 30000) throw new ValidationError("Request is too large");
  try {
    return JSON.parse(raw);
  } catch {
    throw new ValidationError("Invalid JSON");
  }
}
async function api(req, env) {
  const url = new URL(req.url),
    path = url.pathname,
    secure = url.protocol === "https:";
  if (!env.DB)
    return json({ error: "The database has not been configured" }, 503);
  if (!["GET", "HEAD"].includes(req.method)) {
    if (req.headers.get("Origin") !== url.origin)
      return json({ error: "Request origin is not allowed" }, 403);
    if (!req.headers.get("Content-Type")?.startsWith("application/json"))
      return json({ error: "JSON is required" }, 415);
  }
  if (path === "/api/auth/session" && req.method === "GET") {
    const user = await userFromRequest(req, env);
    const owner = await env.DB.prepare("SELECT id FROM users LIMIT 1").first();
    return json({ user, needsSetup: !owner });
  }
  if (
    ["/api/auth/setup", "/api/auth/login", "/api/auth/recover"].includes(
      path,
    ) &&
    req.method === "POST"
  ) {
    if (await limited(env, req, path))
      return json(
        { error: "Too many attempts. Try again in 15 minutes" },
        429,
        { "Retry-After": "900" },
      );
    const d = await body(req);
    let user;
    if (path.endsWith("/setup")) {
      if (!env.SETUP_TOKEN)
        return json({ error: "Owner setup is not configured" }, 503);
      if (
        !equal(
          await hash(String(d.setupToken || "")),
          await hash(env.SETUP_TOKEN),
        )
      )
        return json({ error: "The setup code is incorrect" }, 403);
      validatePassword(d.password);
      if (
        typeof d.name !== "string" ||
        !d.name.trim() ||
        d.name.length > 100 ||
        typeof d.email !== "string" ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email) ||
        d.email.length > 254
      )
        throw new ValidationError("Enter your name and a valid email");
      const salt = token(),
        recovery = token();
      user = {
        id: "owner",
        name: d.name.trim(),
        email: d.email.trim().toLowerCase(),
      };
      try {
        await env.DB.prepare(
          "INSERT INTO users(id,name,email,password_hash,password_salt,recovery_hash) VALUES(?,?,?,?,?,?)",
        )
          .bind(
            user.id,
            user.name,
            user.email,
            await passwordHash(d.password, salt),
            salt,
            await hash(recovery),
          )
          .run();
      } catch (e) {
        if (String(e).includes("UNIQUE"))
          return json(
            { error: "The owner account is already configured" },
            409,
          );
        throw e;
      }
      const settings = validateSettings({
        name: "Llysabel Studio",
        owner: user.name,
        team: user.name,
        monthlyTargetMinor: 150000000,
      });
      await env.DB.prepare(
        "INSERT OR IGNORE INTO settings(id,data) VALUES(?,?)",
      )
        .bind("studio", JSON.stringify(settings))
        .run();
      return json({ user, recoveryCode: recovery }, 201, {
        "Set-Cookie": await newSession(user, env, secure),
      });
    }
    const owner = await env.DB.prepare(
      "SELECT * FROM users WHERE id='owner'",
    ).first();
    if (path.endsWith("/recover")) {
      if (
        !owner ||
        !equal(await hash(String(d.recoveryCode || "")), owner.recovery_hash)
      )
        return json({ error: "The recovery code is incorrect" }, 401);
      validatePassword(d.password);
      const salt = token(),
        recovery = token();
      await env.DB.batch([
        env.DB.prepare(
          "UPDATE users SET password_hash=?,password_salt=?,recovery_hash=? WHERE id='owner'",
        ).bind(
          await passwordHash(d.password, salt),
          salt,
          await hash(recovery),
        ),
        env.DB.prepare("DELETE FROM sessions WHERE user_id='owner'"),
      ]);
      user = { id: owner.id, name: owner.name, email: owner.email };
      return json({ user, recoveryCode: recovery }, 200, {
        "Set-Cookie": await newSession(user, env, secure),
      });
    }
    const match = await passwordHash(
      String(d.password || "").slice(0, 128),
      owner?.password_salt || "invalid-login-salt",
    );
    if (
      !owner ||
      typeof d.password !== "string" ||
      d.password.length > 128 ||
      String(d.email || "")
        .trim()
        .toLowerCase() !== owner.email ||
      !equal(match, owner.password_hash)
    )
      return json({ error: "Email or password is incorrect" }, 401);
    user = { id: owner.id, name: owner.name, email: owner.email };
    return json({ user }, 200, {
      "Set-Cookie": await newSession(user, env, secure),
    });
  }
  const user = await userFromRequest(req, env);
  if (!user) return json({ error: "Please sign in to continue" }, 401);
  if (path === "/api/auth/logout" && req.method === "POST") {
    const m = req.headers
      .get("Cookie")
      ?.match(/(?:__Host-)?studio_session=([a-f0-9]{64})/);
    if (m)
      await env.DB.prepare("DELETE FROM sessions WHERE token_hash=?")
        .bind(await hash(m[1]))
        .run();
    return json({ ok: true }, 200, { "Set-Cookie": cookie("", 0, secure) });
  }
  if (path === "/api/state" && req.method === "GET") {
    const records = await env.DB.prepare(
      "SELECT * FROM records ORDER BY updated_at DESC",
    ).all();
    const settings = await env.DB.prepare(
      "SELECT * FROM settings WHERE id='studio'",
    ).first();
    const state = {
      customers: [],
      appointments: [],
      services: [],
      payments: [],
      settings: settings
        ? { ...JSON.parse(settings.data), version: settings.version }
        : null,
      user,
    };
    for (const r of records.results)
      state[r.type].push({
        ...JSON.parse(r.data),
        id: r.id,
        version: r.version,
      });
    return json(state);
  }
  if (path === "/api/settings" && req.method === "PUT") {
    const d = await body(req),
      settings = validateSettings(d);
    const r = await env.DB.prepare(
      "UPDATE settings SET data=?,version=version+1 WHERE id='studio' AND version=? RETURNING version",
    )
      .bind(JSON.stringify(settings), d.version)
      .first();
    if (!r)
      return json(
        { error: "Settings changed in another tab. Refresh and try again" },
        409,
      );
    return json({ ...settings, version: r.version });
  }
  const route = path.match(
    /^\/api\/records\/(customers|appointments|services|payments)(?:\/([a-zA-Z0-9-]+))?$/,
  );
  if (route && ["POST", "PUT"].includes(req.method)) {
    const [, type, id] = route;
    if ((req.method === "PUT") !== Boolean(id))
      return json({ error: "Invalid record route" }, 400);
    const d = await body(req),
      data = validateRecord(type, d);
    if (type === "appointments") {
      const linked = await env.DB.prepare(
        "SELECT id,type,data FROM records WHERE (id=? AND type='customers') OR (id=? AND type='services')",
      )
        .bind(data.customerId, data.serviceId)
        .all();
      if (linked.results.length !== 2)
        throw new ValidationError("Select an existing customer and service");
      if (
        !id &&
        linked.results.some((r) =>
          r.type === "customers"
            ? JSON.parse(r.data).archived
            : !JSON.parse(r.data).active,
        )
      )
        throw new ValidationError("Select an active customer and service");
      const others = await env.DB.prepare(
        "SELECT id,data FROM records WHERE type='appointments' AND json_extract(data,'$.date')=? AND json_extract(data,'$.stylist')=?",
      )
        .bind(data.date, data.stylist)
        .all();
      const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
      if (
        !["Cancelled", "No-show"].includes(data.status) &&
        others.results.some((r) => {
          const a = JSON.parse(r.data);
          return (
            r.id !== id &&
            !["Cancelled", "No-show"].includes(a.status) &&
            mins(a.time) < mins(data.time) + data.duration &&
            mins(data.time) < mins(a.time) + a.duration
          );
        })
      )
        return json(
          { error: "This stylist already has a booking at that time" },
          409,
        );
    }
    if (type === "payments") {
      const appointment = await env.DB.prepare(
        "SELECT data FROM records WHERE id=? AND type='appointments'",
      )
        .bind(data.appointmentId)
        .first();
      if (!appointment) throw new ValidationError("Appointment not found");
      const paid = await env.DB.prepare(
        "SELECT COALESCE(SUM(json_extract(data,'$.amountMinor')),0) total FROM records WHERE type='payments' AND json_extract(data,'$.appointmentId')=?",
      )
        .bind(data.appointmentId)
        .first();
      if (
        data.amountMinor + paid.total >
        JSON.parse(appointment.data).amountMinor
      )
        throw new ValidationError("Payment exceeds the outstanding balance");
      if (id) throw new ValidationError("Payments cannot be edited");
    }
    // The final write checks availability and balances atomically in D1.
    // A second browser tab cannot bypass these checks between read and write.
    let guard = "",
      guardArgs = [];
    if (type === "appointments") {
      const existing = id
        ? await env.DB.prepare("SELECT data FROM records WHERE id=?")
            .bind(id)
            .first()
        : null;
      const total = await env.DB.prepare(
        "SELECT COALESCE(SUM(json_extract(data,'$.amountMinor')),0) total FROM records WHERE type='payments' AND json_extract(data,'$.appointmentId')=?",
      )
        .bind(id || "")
        .first();
      if (total.total > data.amountMinor)
        throw new ValidationError(
          "The agreed price cannot be less than payments already received",
        );
      if (
        total.total &&
        existing &&
        JSON.parse(existing.data).customerId !== data.customerId
      )
        throw new ValidationError(
          "A paid booking cannot be moved to another customer",
        );
      if (!["Cancelled", "No-show"].includes(data.status)) {
        const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
        guard =
          " AND NOT EXISTS (SELECT 1 FROM records busy WHERE busy.type='appointments' AND busy.id<>? AND json_extract(busy.data,'$.date')=? AND json_extract(busy.data,'$.stylist')=? AND json_extract(busy.data,'$.status') NOT IN ('Cancelled','No-show') AND (CAST(substr(json_extract(busy.data,'$.time'),1,2) AS INTEGER)*60+CAST(substr(json_extract(busy.data,'$.time'),4,2) AS INTEGER))<? AND (CAST(substr(json_extract(busy.data,'$.time'),1,2) AS INTEGER)*60+CAST(substr(json_extract(busy.data,'$.time'),4,2) AS INTEGER)+json_extract(busy.data,'$.duration'))>?)";
        guardArgs = [
          id || "",
          data.date,
          data.stylist,
          mins(data.time) + data.duration,
          mins(data.time),
        ];
      }
    }
    if (type === "payments") {
      guard =
        " AND ? + COALESCE((SELECT SUM(json_extract(p.data,'$.amountMinor')) FROM records p WHERE p.type='payments' AND json_extract(p.data,'$.appointmentId')=?),0) <= (SELECT json_extract(a.data,'$.amountMinor') FROM records a WHERE a.id=? AND a.type='appointments' AND json_extract(a.data,'$.status') NOT IN ('Cancelled','No-show'))";
      guardArgs = [data.amountMinor, data.appointmentId, data.appointmentId];
    }
    if (id) {
      const r = await env.DB.prepare(
        "UPDATE records SET data=?,version=version+1,updated_at=datetime('now') WHERE id=? AND type=? AND version=?" +
          guard +
          " RETURNING version",
      )
        .bind(JSON.stringify(data), id, type, d.version, ...guardArgs)
        .first();
      if (!r)
        return json(
          {
            error:
              "The record or booking availability changed. Refresh and try again",
          },
          409,
        );
      return json({ ...data, id, version: r.version });
    }
    const newId = crypto.randomUUID();
    const result = await env.DB.prepare(
      "INSERT INTO records(id,type,data) SELECT ?,?,? WHERE 1=1" + guard,
    )
      .bind(newId, type, JSON.stringify(data), ...guardArgs)
      .run();
    if (!result.meta.changes)
      return json(
        {
          error:
            type === "payments"
              ? "The outstanding balance changed. Refresh and try again"
              : "This time is no longer available. Please choose another time",
        },
        409,
      );
    return json({ ...data, id: newId, version: 1 }, 201);
  }
  return json({ error: "Not found" }, 404);
}
export default {
  async fetch(req, env) {
    let response;
    try {
      const url = new URL(req.url);
      response = url.pathname.startsWith("/api/")
        ? await api(req, env)
        : await env.ASSETS.fetch(req);
    } catch (e) {
      response =
        e instanceof ValidationError
          ? json({ error: e.message }, 400)
          : json({ error: "Something went wrong. Please try again" }, 500);
      if (!(e instanceof ValidationError))
        console.error("Request failed:", e.message);
    }
    const h = new Headers(response.headers);
    h.set("X-Content-Type-Options", "nosniff");
    h.set("Referrer-Policy", "same-origin");
    h.set("X-Frame-Options", "DENY");
    h.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    h.set(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
    );
    if (new URL(req.url).protocol === "https:")
      h.set("Strict-Transport-Security", "max-age=31536000");
    return new Response(response.body, { status: response.status, headers: h });
  },
};
