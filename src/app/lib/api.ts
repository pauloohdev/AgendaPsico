import { projectId, publicAnonKey } from "/utils/supabase/info";

const BASE = `https://${projectId}.supabase.co/functions/v1/make-server-cc7df0b2`;

async function apiFetch(path: string, options: RequestInit = {}, token?: string) {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    // The Supabase gateway always requires the anon key in Authorization.
    // Sending a user JWT here causes a 401 from the gateway before our code runs.
    "apikey": publicAnonKey,
    "Authorization": `Bearer ${publicAnonKey}`,
    // User JWT (when present) is passed in a custom header so our server
    // can verify the caller without the gateway blocking it.
    ...(token ? { "X-User-Token": token } : {}),
    ...(options.headers as Record<string, string>),
  };

  // Tenta até 2 vezes para tolerar cold starts da edge function
  for (let attempt = 1; attempt <= 2; attempt++) {
    let res: Response;
    try {
      res = await fetch(`${BASE}${path}`, { ...options, headers });
    } catch (networkErr: any) {
      console.error(`[apiFetch] Tentativa ${attempt} — erro de rede em ${path}:`, networkErr?.message ?? networkErr);
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 1000));
        continue;
      }
      throw new Error(
        "Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente."
      );
    }

    let data: any;
    try {
      data = await res.json();
    } catch {
      data = {};
    }

    if (!res.ok) {
      // Supabase gateway errors use "message"; our Hono errors use "error"
      const msg = data?.error || data?.message || `Erro ${res.status}: ${res.statusText || "Sem resposta"}`;
      console.error(`[apiFetch] Erro ${res.status} em ${path}:`, msg, data);
      throw new Error(msg);
    }

    return data;
  }
}

export type EventType = "prova" | "trabalho" | "seminario" | "outro";

export interface ClassData {
  id: string;
  name: string;
  course: string;
  semester: string;
  join_code: string;
  admin_id: string;
  created_at: string;
}

export interface Profile {
  id: string;
  name: string;
  email: string;
  role: "admin" | "student";
  class_id: string;
  created_at: string;
}

export interface Subject {
  id: string;
  class_id: string;
  name: string;
  professor: string;
  color: string;
  created_at: string;
}

export interface AgendaEvent {
  id: string;
  class_id: string;
  subject_id: string | null;
  title: string;
  description: string;
  type: EventType;
  date: string; // YYYY-MM-DD
  time: string | null;
  created_at: string;
}

// ── Auth ──────────────────────────────────────────────────────────────────────

export const authApi = {
  signup: (data: {
    email: string;
    password: string;
    name: string;
    role: "admin" | "student";
    join_code?: string;
    class_name?: string;
    class_course?: string;
    class_semester?: string;
  }) => apiFetch("/auth/signup", { method: "POST", body: JSON.stringify(data) }),

  getProfile: (token: string): Promise<{ profile: Profile; class: ClassData }> =>
    apiFetch("/auth/profile", {}, token),
};

// ── Subjects ──────────────────────────────────────────────────────────────────

export const subjectsApi = {
  list: (classId: string, token: string): Promise<{ subjects: Subject[] }> =>
    apiFetch(`/subjects/${classId}`, {}, token),

  create: (data: Partial<Subject>, token: string): Promise<{ subject: Subject }> =>
    apiFetch("/subjects", { method: "POST", body: JSON.stringify(data) }, token),

  update: (id: string, data: Partial<Subject>, token: string): Promise<{ subject: Subject }> =>
    apiFetch(`/subjects/${id}`, { method: "PUT", body: JSON.stringify(data) }, token),

  delete: (id: string, classId: string, token: string) =>
    apiFetch(`/subjects/${id}?class_id=${classId}`, { method: "DELETE" }, token),
};

// ── Events ────────────────────────────────────────────────────────────────────

export const eventsApi = {
  list: (classId: string, token: string): Promise<{ events: AgendaEvent[] }> =>
    apiFetch(`/events/${classId}`, {}, token),

  create: (data: Partial<AgendaEvent>, token: string): Promise<{ event: AgendaEvent }> =>
    apiFetch("/events", { method: "POST", body: JSON.stringify(data) }, token),

  update: (id: string, data: Partial<AgendaEvent>, token: string): Promise<{ event: AgendaEvent }> =>
    apiFetch(`/events/${id}`, { method: "PUT", body: JSON.stringify(data) }, token),

  delete: (id: string, classId: string, token: string) =>
    apiFetch(`/events/${id}?class_id=${classId}`, { method: "DELETE" }, token),
};

// ── Classes ───────────────────────────────────────────────────────────────────

export const classesApi = {
  update: (id: string, data: Partial<ClassData>, token: string): Promise<{ class: ClassData }> =>
    apiFetch(`/classes/${id}`, { method: "PUT", body: JSON.stringify(data) }, token),
};