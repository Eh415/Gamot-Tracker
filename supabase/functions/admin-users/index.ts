// Supabase Edge Function "admin-users": lets an administrator create accounts and reset passwords from the app.
// The service-role key stays on the server (Supabase provides it to the function); the browser never sees it.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const reply = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
    const { data: u } = await admin.auth.getUser(token);
    if (!u?.user) return reply({ error: "Not signed in." }, 401);
    const { data: me } = await admin.from("profiles").select("role,active").eq("id", u.user.id).maybeSingle();
    if (!me || !me.active || me.role !== "admin") return reply({ error: "Administrators only." }, 403);
    const b = await req.json();
    const pw = String(b.password ?? "");
    if (pw.length < 8) return reply({ error: "The password must be at least 8 characters." }, 400);
    const username = String(b.username ?? "").trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,30}$/.test(username)) return reply({ error: "Username: 3 to 30 letters, numbers, dot, dash or underscore." }, 400);
    if (b.action === "create") {
      const name = String(b.name ?? "").trim();
      if (!name || !["admin", "staff", "assistant"].includes(b.role)) return reply({ error: "A name and a valid role are required." }, 400);
      const { data, error } = await admin.auth.admin.createUser({ email: `${username}@fchmci.local`, password: pw, email_confirm: true });
      if (error || !data.user) return reply({ error: error?.message ?? "Could not create the login." }, 400);
      const { error: pe } = await admin.from("profiles").insert({ id: data.user.id, name, username, role: b.role });
      if (pe) { await admin.auth.admin.deleteUser(data.user.id); return reply({ error: pe.message }, 400); }
      return reply({ ok: true, id: data.user.id });
    }
    if (b.action === "reset") {
      const { data: p } = await admin.from("profiles").select("id").eq("username", username).maybeSingle();
      if (!p) return reply({ error: "No such user." }, 404);
      const { error } = await admin.auth.admin.updateUserById(p.id, { password: pw });
      if (error) return reply({ error: error.message }, 400);
      return reply({ ok: true });
    }
    return reply({ error: "Unknown action." }, 400);
  } catch (e) { return reply({ error: String((e as Error)?.message ?? e) }, 500); }
});
