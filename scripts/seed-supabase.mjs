/**
 * Seeds the Admin user (Supabase Auth + public.admin_users) and default event
 * from .env settings.
 *
 * Usage: npm run db:seed
 */
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadDotEnv() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadDotEnv();

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const adminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
const adminPassword = process.env.ADMIN_PASSWORD || "";
const adminName = (process.env.ADMIN_NAME || "Bravewood Admin").trim();

if (!supabaseUrl || !serviceRoleKey) {
  console.error("Missing VITE_SUPABASE_URL or SUPABASE_SECRET_KEY / SUPABASE_SERVICE_ROLE_KEY in .env");
  console.error("Copy .env.example to .env and fill in your Supabase credentials first.");
  process.exit(1);
}

if (!adminEmail || !adminPassword) {
  console.error("Missing ADMIN_EMAIL or ADMIN_PASSWORD in .env");
  process.exit(1);
}

if (
  adminPassword.length < 10 ||
  !/[A-Z]/.test(adminPassword) ||
  !/[a-z]/.test(adminPassword) ||
  !/[0-9]/.test(adminPassword) ||
  !/[^A-Za-z0-9]/.test(adminPassword)
) {
  console.error(
    "ADMIN_PASSWORD must be at least 10 characters and include uppercase, lowercase, a number, and a symbol."
  );
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function main() {
  console.log(`Connecting to Supabase: ${supabaseUrl}`);

  // 1. Ensure Admin Auth User exists (create or update password)
  const { data: listData, error: listErr } = await supabase.auth.admin.listUsers({
    page: 1,
    perPage: 200,
  });
  if (listErr) throw listErr;

  const existingUser = listData.users.find(
    (u) => (u.email || "").toLowerCase() === adminEmail
  );

  if (existingUser) {
    const { error: updErr } = await supabase.auth.admin.updateUserById(existingUser.id, {
      password: adminPassword,
      email_confirm: true,
      app_metadata: { role: "admin" },
      user_metadata: { full_name: adminName },
    });
    if (updErr) throw updErr;
    console.log(`Updated existing Supabase Auth admin user: ${adminEmail}`);
  } else {
    const { error: createErr } = await supabase.auth.admin.createUser({
      email: adminEmail,
      password: adminPassword,
      email_confirm: true,
      app_metadata: { role: "admin" },
      user_metadata: { full_name: adminName },
    });
    if (createErr) throw createErr;
    console.log(`Created Supabase Auth admin user: ${adminEmail}`);
  }

  // 2. Ensure admin email is in public.admin_users allowlist
  const { error: allowErr } = await supabase
    .from("admin_users")
    .upsert({ email: adminEmail, full_name: adminName }, { onConflict: "email" });
  if (allowErr) throw allowErr;
  console.log(`Registered ${adminEmail} in public.admin_users`);

  // 3. Ensure default event exists
  const { data: eventRow, error: evErr } = await supabase
    .from("events")
    .upsert(
      {
        slug: "default",
        title: "Bravewood Gift Exchange 2026",
        budget_limit: "No budget cap",
        exchange_date: "December 14, 2026",
        location: "In the office",
      },
      { onConflict: "slug" }
    )
    .select("id")
    .single();
  if (evErr) throw evErr;

  // 4. Write audit log
  await supabase.from("audit_logs").insert({
    event_id: eventRow.id,
    actor: adminName,
    action: `Seeded admin account (${adminEmail}) via CLI.`,
  });

  console.log("\nDone! You can now sign in to the Admin Dashboard with:");
  console.log(`  Email: ${adminEmail}`);
  console.log("  Password: (the ADMIN_PASSWORD value from your .env)");
}

main().catch((err) => {
  console.error("\nSeed failed:", err.message || err);
  console.error("Make sure you have run db/supabase_schema.sql in your Supabase SQL Editor first.");
  process.exit(1);
});
