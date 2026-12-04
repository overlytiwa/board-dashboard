import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { validateRecord } from "../worker/validation.mjs";

let mf, session, customer, service, appointment, recoveryCode;
const origin = "https://studio.test";
const call = async (
  path,
  method = "GET",
  data,
  auth = true,
  customOrigin = origin,
) => {
  const headers = {
    ...(data
      ? { "Content-Type": "application/json", Origin: customOrigin }
      : {}),
    ...(auth && session ? { Cookie: session } : {}),
  };
  return mf.dispatchFetch(origin + path, {
    method,
    headers,
    ...(data ? { body: JSON.stringify(data) } : {}),
  });
};
before(async () => {
  mf = new Miniflare(
    convertV4MiniflareOptions({
      workers: [
        {
          compatibilityDate: "2026-12-01",
          modules: [
            {
              type: "ESModule",
              path: "worker/index.mjs",
              contents: await readFile(
                new URL("../worker/index.mjs", import.meta.url),
                "utf8",
              ),
            },
            {
              type: "ESModule",
              path: "worker/validation.mjs",
              contents: await readFile(
                new URL("../worker/validation.mjs", import.meta.url),
                "utf8",
              ),
            },
          ],
          d1Databases: ["DB"],
          bindings: { SETUP_TOKEN: "disposable-test-setup-token" },
        },
      ],
    }),
  );
  const db = await mf.getD1Database("DB");
  const sql = await readFile(
    new URL("../migrations/0001_initial.sql", import.meta.url),
    "utf8",
  );
  for (const statement of sql.split(";").filter((s) => s.trim()))
    await db.prepare(statement).run();
});
after(async () => {
  await mf?.dispose();
});

test("sensitive records require sign-in", async () => {
  assert.equal((await call("/api/state", "GET", null, false)).status, 401);
  assert.deepEqual(await (await call("/api/auth/session")).json(), {
    user: null,
    needsSetup: true,
  });
});
test("owner setup requires its private code and is single use", async () => {
  assert.equal(
    (
      await call("/api/auth/setup", "POST", {
        name: "Test Owner",
        email: "owner@example.com",
        password: "test-strong-password",
        setupToken: "wrong",
      })
    ).status,
    403,
  );
  const r = await call("/api/auth/setup", "POST", {
    name: "Test Owner",
    email: "owner@example.com",
    password: "test-strong-password",
    setupToken: "disposable-test-setup-token",
  });
  assert.equal(r.status, 201);
  session = r.headers.get("Set-Cookie").split(";")[0];
  assert.match(r.headers.get("Set-Cookie"), /HttpOnly/);
  assert.match(r.headers.get("Set-Cookie"), /Secure/);
  assert.match(r.headers.get("Set-Cookie"), /SameSite=Strict/);
  recoveryCode = (await r.json()).recoveryCode;
  assert.equal(recoveryCode.length, 64);
  assert.equal(
    (
      await call("/api/auth/setup", "POST", {
        name: "Other",
        email: "other@example.com",
        password: "test-strong-password",
        setupToken: "disposable-test-setup-token",
      })
    ).status,
    409,
  );
});
test("cross-origin writes and invalid customer details are rejected", async () => {
  const data = { name: "Test Client", phone: "+2348000000001" };
  assert.equal(
    (
      await call(
        "/api/records/customers",
        "POST",
        data,
        true,
        "https://other.test",
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await call("/api/records/customers", "POST", {
        ...data,
        email: "invalid",
      })
    ).status,
    400,
  );
  for (const birthday of ["13-01", "02-30", "99-99"])
    assert.throws(() => validateRecord("customers", { ...data, birthday }));
});
test("create and retrieve customer and service records", async () => {
  const r = await call("/api/records/customers", "POST", {
    name: "Test Client",
    phone: "+2348000000001",
    hairType: "Coily",
    marketingConsent: false,
    photoConsent: false,
  });
  assert.equal(r.status, 201);
  customer = await r.json();
  const s = await call("/api/records/services", "POST", {
    name: "Test braids",
    category: "Braids",
    duration: 120,
    amountMinor: 4500000,
    active: true,
  });
  assert.equal(s.status, 201);
  service = await s.json();
  const state = await (await call("/api/state")).json();
  assert.equal(state.customers.length, 1);
  assert.equal(state.customers[0].marketingConsent, false);
});
test("concurrent bookings cannot overlap for a stylist", async () => {
  const booking = {
    customerId: customer.id,
    serviceId: service.id,
    date: "2026-12-10",
    time: "10:00",
    duration: 120,
    amountMinor: 4500000,
    stylist: "Test Stylist",
    status: "Confirmed",
  };
  const results = await Promise.all([
    call("/api/records/appointments", "POST", booking),
    call("/api/records/appointments", "POST", booking),
  ]);
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  appointment = await results.find((r) => r.status === 201).json();
  const later = await call("/api/records/appointments", "POST", {
    ...booking,
    time: "12:00",
  });
  assert.equal(later.status, 201);
});
test("deposits are recorded and concurrent overpayments are prevented", async () => {
  const payment = {
    appointmentId: appointment.id,
    amountMinor: 3000000,
    date: "2026-12-10",
    method: "Cash",
  };
  const results = await Promise.all([
    call("/api/records/payments", "POST", payment),
    call("/api/records/payments", "POST", payment),
  ]);
  assert.equal(results.filter((r) => r.status === 201).length, 1);
  assert.ok(results.some((r) => [400, 409].includes(r.status)));
  assert.equal(
    (
      await call("/api/records/appointments/" + appointment.id, "PUT", {
        ...appointment,
        amountMinor: 1000000,
      })
    ).status,
    400,
  );
});
test("stale updates are rejected and archiving preserves history", async () => {
  const updated = await call("/api/records/customers/" + customer.id, "PUT", {
    ...customer,
    archived: true,
  });
  assert.equal(updated.status, 200);
  assert.equal(
    (
      await call("/api/records/customers/" + customer.id, "PUT", {
        ...customer,
        name: "Stale overwrite",
      })
    ).status,
    409,
  );
  const state = await (await call("/api/state")).json();
  assert.equal(state.customers[0].archived, true);
  assert.equal(state.appointments.length, 2);
});
test("logout revokes the session; incorrect passwords do not authenticate", async () => {
  assert.equal((await call("/api/auth/logout", "POST", {})).status, 200);
  assert.equal((await call("/api/state")).status, 401);
  assert.equal(
    (
      await call("/api/auth/login", "POST", {
        email: "owner@example.com",
        password: "wrong",
      })
    ).status,
    401,
  );
  const r = await call("/api/auth/login", "POST", {
    email: "owner@example.com",
    password: "test-strong-password",
  });
  assert.equal(r.status, 200);
  session = r.headers.get("Set-Cookie").split(";")[0];
});

test("recovery rotates its code and revokes existing sessions", async () => {
  const r = await call("/api/auth/recover", "POST", {
    recoveryCode,
    password: "a-new-test-password",
  });
  assert.equal(r.status, 200);
  const nextCode = (await r.json()).recoveryCode;
  assert.notEqual(nextCode, recoveryCode);
  assert.equal((await call("/api/state")).status, 401);
  assert.equal(
    (await call("/api/auth/recover", "POST", {
      recoveryCode,
      password: "another-test-password",
    })).status,
    401,
  );
});

test("repeated login attempts are throttled", async () => {
  const statuses = [];
  for (let i = 0; i < 10; i++) {
    statuses.push((await call("/api/auth/login", "POST", {
      email: "owner@example.com",
      password: "incorrect-password",
    })).status);
  }
  assert.equal(statuses.at(-1), 429);
});
