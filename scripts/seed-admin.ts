import { createClient } from "@supabase/supabase-js";

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const adminEmail = (process.env.ADMIN_EMAIL || "gokulkumarsk1@gmail.com").trim().toLowerCase();
  const adminPassword = process.env.ADMIN_INITIAL_PASSWORD?.trim();

  if (!url || !serviceKey) {
    throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY/SUPABASE_SERVICE_ROLE_KEY first.");
  }
  if (!adminPassword || adminPassword.length < 12) {
    throw new Error("Set ADMIN_INITIAL_PASSWORD (at least 12 characters) before seeding.");
  }

  const supabase = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: usersList, error: listErr } = await supabase.auth.admin.listUsers();
  if (listErr) throw listErr;

  const existing = usersList.users.find(
    (u) => u.email?.toLowerCase() === adminEmail
  );

  if (existing) {
    const { error: updateErr } = await supabase.auth.admin.updateUserById(existing.id, {
      password: adminPassword,
      email_confirm: true,
      app_metadata: { ...(existing.app_metadata ?? {}), role: "admin" },
    });
    if (updateErr) throw updateErr;
    console.log(`Updated existing admin user: ${adminEmail} (${existing.id})`);
    return;
  }

  const { data: created, error: createErr } = await supabase.auth.admin.createUser({
    email: adminEmail,
    password: adminPassword,
    email_confirm: true,
    app_metadata: { role: "admin" },
  });

  if (createErr) throw createErr;
  console.log(`Created admin user: ${adminEmail} (${created.user.id})`);
}

main().catch((err) => {
  console.error("Admin seed failed:", err);
  process.exit(1);
});
