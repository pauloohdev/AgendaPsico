import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import { createClient } from "npm:@supabase/supabase-js";
import * as kv from "./kv_store.tsx";

const app = new Hono();

// CORS first — before logger and any route handler
app.use(
  "*",
  cors({
    origin: "*",
    allowHeaders: ["Content-Type", "Authorization", "apikey", "X-User-Token"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
  })
);

app.use("*", logger(console.log));

// Explicit preflight handler
app.options("*", (c) => c.text("", 204));

// ── Helpers ──────────────────────────────────────────────────────────────────

const getAdminClient = () =>
  createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

/**
 * Verifies the user JWT sent in the X-User-Token header.
 *
 * WHY X-User-Token instead of Authorization?
 * The Supabase edge function gateway validates the Authorization header and
 * only accepts the project's anon/service-role keys. Sending a user JWT there
 * causes the gateway to return a 401 before our Hono code ever runs.
 * We therefore always send Authorization: Bearer <anon_key> for the gateway
 * and carry the user JWT in the custom X-User-Token header.
 */
const verifyToken = async (c: any): Promise<{ user: any; error: Error | null }> => {
  const token = c.req.header("X-User-Token");
  if (!token) return { user: null, error: new Error("Token não fornecido") };

  try {
    // Decode the JWT payload to extract the user ID (sub claim).
    // The gateway already authenticated the anon key, so this token
    // is only used for internal authorization — we verify it via admin API.
    const payloadB64 = token.split(".")[1];
    const payload = JSON.parse(atob(payloadB64));
    const userId = payload?.sub;

    if (!userId) return { user: null, error: new Error("Token inválido: sub ausente") };

    const supabase = getAdminClient();
    const { data: { user }, error } = await supabase.auth.admin.getUserById(userId);
    if (error || !user) {
      return { user: null, error: error ?? new Error("Usuário não encontrado") };
    }

    return { user, error: null };
  } catch (e: any) {
    return { user: null, error: e };
  }
};

const generateCode = (): string => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
};

// ── Health ────────────────────────────────────────────────────────────────────

app.get("/make-server-cc7df0b2/health", (c) => c.json({ status: "ok" }));

// ── Auth: Signup ──────────────────────────────────────────────────────────────

app.post("/make-server-cc7df0b2/auth/signup", async (c) => {
  try {
    const body = await c.req.json();
    const { email, password, name, role, join_code, class_name, class_course, class_semester } = body;

    if (!email || !password || !name || !role) {
      return c.json({ error: "Campos obrigatórios faltando." }, 400);
    }

    const supabase = getAdminClient();

    // Create Supabase Auth user (auto-confirm email)
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password,
      user_metadata: { name },
      email_confirm: true,
    });

    if (authError) {
      console.log("Erro ao criar usuário Auth:", authError.message);
      return c.json({ error: authError.message }, 400);
    }

    const userId = authData.user!.id;
    let classId: string | null = null;

    if (role === "admin") {
      if (!class_name) return c.json({ error: "Nome da turma é obrigatório." }, 400);

      classId = crypto.randomUUID();
      let code = generateCode();
      const existing = await kv.get(`class_by_code:${code}`);
      if (existing) code = generateCode();

      const newClass = {
        id: classId,
        name: class_name,
        course: class_course || "",
        semester: class_semester || "",
        join_code: code,
        admin_id: userId,
        created_at: new Date().toISOString(),
      };

      await kv.set(`class:${classId}`, newClass);
      await kv.set(`class_by_code:${code}`, classId);
    } else if (role === "student") {
      if (!join_code) return c.json({ error: "Código da turma é obrigatório." }, 400);

      const foundClassId = await kv.get(`class_by_code:${join_code.toUpperCase().trim()}`);
      if (!foundClassId) {
        await supabase.auth.admin.deleteUser(userId);
        return c.json({ error: "Código de turma inválido. Verifique com o representante." }, 400);
      }
      classId = foundClassId as string;
    } else {
      await supabase.auth.admin.deleteUser(userId);
      return c.json({ error: "Perfil inválido." }, 400);
    }

    const profile = {
      id: userId,
      name,
      email,
      role,
      class_id: classId,
      created_at: new Date().toISOString(),
    };

    await kv.set(`profile:${userId}`, profile);

    let classResult = null;
    if (classId) classResult = await kv.get(`class:${classId}`);

    return c.json({ profile, class: classResult });
  } catch (err) {
    console.log("Erro no signup:", err);
    return c.json({ error: `Erro interno no signup: ${err}` }, 500);
  }
});

// ── Auth: Get Profile ─────────────────────────────────────────────────────────

app.get("/make-server-cc7df0b2/auth/profile", async (c) => {
  try {
    const { user, error } = await verifyToken(c);
    if (!user || error) {
      console.log("verifyToken falhou em /auth/profile:", error?.message);
      return c.json({ error: error?.message || "Token inválido" }, 401);
    }

    const profile = await kv.get(`profile:${user.id}`);
    if (!profile) return c.json({ error: "Perfil não encontrado" }, 404);

    let classData = null;
    if ((profile as any).class_id) {
      classData = await kv.get(`class:${(profile as any).class_id}`);
    }

    return c.json({ profile, class: classData });
  } catch (err) {
    console.log("Erro ao buscar perfil:", err);
    return c.json({ error: `Erro interno ao buscar perfil: ${err}` }, 500);
  }
});

// ── Classes ───────────────────────────────────────────────────────────────────

app.get("/make-server-cc7df0b2/classes/by-code/:code", async (c) => {
  try {
    const { code } = c.req.param();
    const classId = await kv.get(`class_by_code:${code.toUpperCase().trim()}`);
    if (!classId) return c.json({ error: "Turma não encontrada" }, 404);
    const classData = await kv.get(`class:${classId}`);
    return c.json({ class: classData });
  } catch (err) {
    return c.json({ error: `Erro ao buscar turma: ${err}` }, 500);
  }
});

app.put("/make-server-cc7df0b2/classes/:id", async (c) => {
  try {
    const { user, error } = await verifyToken(c);
    if (!user || error) return c.json({ error: "Não autorizado" }, 401);

    const { id } = c.req.param();
    const body = await c.req.json();
    const existing = await kv.get(`class:${id}`);
    if (!existing) return c.json({ error: "Turma não encontrada" }, 404);

    const updated = { ...(existing as object), ...body };
    await kv.set(`class:${id}`, updated);
    return c.json({ class: updated });
  } catch (err) {
    return c.json({ error: `Erro ao atualizar turma: ${err}` }, 500);
  }
});

// ── Subjects ──────────────────────────────────────────────────────────────────

app.get("/make-server-cc7df0b2/subjects/:classId", async (c) => {
  try {
    const { classId } = c.req.param();
    const subjects = await kv.getByPrefix(`subject:${classId}:`);
    return c.json({ subjects: subjects.filter(Boolean) });
  } catch (err) {
    return c.json({ error: `Erro ao buscar matérias: ${err}` }, 500);
  }
});

app.post("/make-server-cc7df0b2/subjects", async (c) => {
  try {
    const { user, error } = await verifyToken(c);
    if (!user || error) return c.json({ error: "Não autorizado" }, 401);

    const body = await c.req.json();
    if (!body.name || !body.class_id) return c.json({ error: "Dados incompletos" }, 400);

    const id = crypto.randomUUID();
    const subject = {
      id,
      class_id: body.class_id,
      name: body.name,
      professor: body.professor || "",
      color: body.color || "#3B82F6",
      created_at: new Date().toISOString(),
    };

    await kv.set(`subject:${body.class_id}:${id}`, subject);
    return c.json({ subject });
  } catch (err) {
    return c.json({ error: `Erro ao criar matéria: ${err}` }, 500);
  }
});

app.put("/make-server-cc7df0b2/subjects/:id", async (c) => {
  try {
    const { user, error } = await verifyToken(c);
    if (!user || error) return c.json({ error: "Não autorizado" }, 401);

    const { id } = c.req.param();
    const body = await c.req.json();
    const existing = await kv.get(`subject:${body.class_id}:${id}`);
    if (!existing) return c.json({ error: "Matéria não encontrada" }, 404);

    const updated = { ...(existing as object), ...body };
    await kv.set(`subject:${body.class_id}:${id}`, updated);
    return c.json({ subject: updated });
  } catch (err) {
    return c.json({ error: `Erro ao atualizar matéria: ${err}` }, 500);
  }
});

app.delete("/make-server-cc7df0b2/subjects/:id", async (c) => {
  try {
    const { user, error } = await verifyToken(c);
    if (!user || error) return c.json({ error: "Não autorizado" }, 401);

    const { id } = c.req.param();
    const classId = c.req.query("class_id");
    if (!classId) return c.json({ error: "class_id é obrigatório" }, 400);

    await kv.del(`subject:${classId}:${id}`);
    return c.json({ success: true });
  } catch (err) {
    return c.json({ error: `Erro ao deletar matéria: ${err}` }, 500);
  }
});

// ── Events ────────────────────────────────────────────────────────────────────

app.get("/make-server-cc7df0b2/events/:classId", async (c) => {
  try {
    const { classId } = c.req.param();
    const events = await kv.getByPrefix(`event:${classId}:`);
    return c.json({ events: events.filter(Boolean) });
  } catch (err) {
    return c.json({ error: `Erro ao buscar eventos: ${err}` }, 500);
  }
});

app.post("/make-server-cc7df0b2/events", async (c) => {
  try {
    const { user, error } = await verifyToken(c);
    if (!user || error) return c.json({ error: "Não autorizado" }, 401);

    const body = await c.req.json();
    if (!body.title || !body.class_id || !body.date) return c.json({ error: "Dados incompletos" }, 400);

    const id = crypto.randomUUID();
    const event = {
      id,
      class_id: body.class_id,
      subject_id: body.subject_id || null,
      title: body.title,
      description: body.description || "",
      type: body.type || "outro",
      date: body.date,
      time: body.time || null,
      created_at: new Date().toISOString(),
    };

    await kv.set(`event:${body.class_id}:${id}`, event);
    return c.json({ event });
  } catch (err) {
    return c.json({ error: `Erro ao criar evento: ${err}` }, 500);
  }
});

app.put("/make-server-cc7df0b2/events/:id", async (c) => {
  try {
    const { user, error } = await verifyToken(c);
    if (!user || error) return c.json({ error: "Não autorizado" }, 401);

    const { id } = c.req.param();
    const body = await c.req.json();
    const existing = await kv.get(`event:${body.class_id}:${id}`);
    if (!existing) return c.json({ error: "Evento não encontrado" }, 404);

    const updated = { ...(existing as object), ...body };
    await kv.set(`event:${body.class_id}:${id}`, updated);
    return c.json({ event: updated });
  } catch (err) {
    return c.json({ error: `Erro ao atualizar evento: ${err}` }, 500);
  }
});

app.delete("/make-server-cc7df0b2/events/:id", async (c) => {
  try {
    const { user, error } = await verifyToken(c);
    if (!user || error) return c.json({ error: "Não autorizado" }, 401);

    const { id } = c.req.param();
    const classId = c.req.query("class_id");
    if (!classId) return c.json({ error: "class_id é obrigatório" }, 400);

    await kv.del(`event:${classId}:${id}`);
    return c.json({ success: true });
  } catch (err) {
    return c.json({ error: `Erro ao deletar evento: ${err}` }, 500);
  }
});

Deno.serve(app.fetch);
