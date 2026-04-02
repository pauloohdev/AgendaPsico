import React, { useEffect, useState, useCallback } from "react";
import {
  Plus, Pencil, Trash2, X, Loader2, Copy, CheckCheck,
  CalendarDays, BookMarked, Users, AlertCircle, FileText, Presentation,
} from "lucide-react";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useAuth } from "../context/AuthContext";
import {
  eventsApi, subjectsApi, classesApi,
  type AgendaEvent, type Subject, type ClassData, type EventType,
} from "../lib/api";
import { Layout } from "../components/shared/Layout";
import { DatePicker } from "../components/ui/DatePicker";
import { TimePicker } from "../components/ui/TimePicker";
import { toast } from "sonner";

const EVENT_TYPES: { value: EventType; label: string }[] = [
  { value: "prova", label: "Prova / Avaliação" },
  { value: "trabalho", label: "Trabalho / Entrega" },
  { value: "seminario", label: "Seminário / Apresentação" },
  { value: "outro", label: "Outro" },
];

const EVENT_TYPE_META = {
  prova: { label: "Prova", light: "bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 border-red-100 dark:border-red-800" },
  trabalho: { label: "Trabalho", light: "bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 border-amber-100 dark:border-amber-800" },
  seminario: { label: "Seminário", light: "bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-400 border-purple-100 dark:border-purple-800" },
  outro: { label: "Outro", light: "bg-slate-50 dark:bg-slate-700 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-600" },
} as const;

const SUBJECT_COLORS = [
  "#3B82F6", "#10B981", "#8B5CF6", "#F59E0B",
  "#EF4444", "#14B8A6", "#EC4899", "#6366F1",
];

type Tab = "eventos" | "materias" | "turma";

// ── Input styles ─────────────────────────────────────────────────────────────

const inputCls = "w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 transition";
const labelCls = "block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5";

// ── Modal wrapper ─────────────────────────────────────────────────────────────

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full sm:max-w-md bg-white dark:bg-slate-800 rounded-t-2xl sm:rounded-2xl shadow-xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-700">
          <h3 className="font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition">
            <X size={20} />
          </button>
        </div>
        <div className="px-5 py-5 max-h-[75vh] overflow-y-auto">
          {children}
        </div>
      </div>
    </div>
  );
}

// ── Event Form ────────────────────────────────────────────────────────────────

function EventForm({
  initial, subjects, classId, onSave, onClose,
}: {
  initial?: Partial<AgendaEvent>;
  subjects: Subject[];
  classId: string;
  onSave: (ev: AgendaEvent) => void;
  onClose: () => void;
}) {
  const { token } = useAuth();
  const [form, setForm] = useState({
    title: initial?.title || "",
    description: initial?.description || "",
    type: initial?.type || "outro",
    date: initial?.date || "",
    time: initial?.time || "",
    subject_id: initial?.subject_id || "",
  });
  const [loading, setLoading] = useState(false);

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.date) {
      toast.error("Título e data são obrigatórios.");
      return;
    }
    setLoading(true);
    try {
      const data = {
        ...form,
        class_id: classId,
        subject_id: form.subject_id || null,
        time: form.time || null,
      };
      let result;
      if (initial?.id) {
        result = await eventsApi.update(initial.id, { ...data, id: initial.id }, token!);
      } else {
        result = await eventsApi.create(data, token!);
      }
      onSave(result.event);
      toast.success(initial?.id ? "Evento atualizado!" : "Evento criado!");
      onClose();
    } catch (err: any) {
      toast.error(err.message || "Erro ao salvar evento.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className={labelCls}>Título *</label>
        <input
          type="text"
          value={form.title}
          onChange={(e) => set("title", e.target.value)}
          placeholder="Ex: Prova P1 – Psicologia Social"
          className={inputCls}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelCls}>Data *</label>
          <DatePicker value={form.date} onChange={(v) => set("date", v)} />
        </div>
        <div>
          <label className={labelCls}>Horário</label>
          <TimePicker value={form.time} onChange={(v) => set("time", v)} />
        </div>
      </div>

      <div>
        <label className={labelCls}>Tipo</label>
        <select
          value={form.type}
          onChange={(e) => set("type", e.target.value)}
          className={inputCls}
        >
          {EVENT_TYPES.map((t) => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </select>
      </div>

      {subjects.length > 0 && (
        <div>
          <label className={labelCls}>Matéria</label>
          <select
            value={form.subject_id}
            onChange={(e) => set("subject_id", e.target.value)}
            className={inputCls}
          >
            <option value="">Nenhuma</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label className={labelCls}>Descrição</label>
        <textarea
          value={form.description}
          onChange={(e) => set("description", e.target.value)}
          placeholder="Conteúdo, observações, local..."
          rows={3}
          className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 transition resize-none"
        />
      </div>

      <div className="flex gap-3 pt-1">
        <button
          type="button"
          onClick={onClose}
          className="flex-1 h-10 border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300 text-sm font-medium rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={loading}
          className="flex-1 h-10 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition flex items-center justify-center gap-2"
        >
          {loading && <Loader2 size={15} className="animate-spin" />}
          {loading ? "Salvando..." : "Salvar"}
        </button>
      </div>
    </form>
  );
}

// ── Subject Form ──────────────────────────────────────────────────────────────

function SubjectForm({
  initial, classId, onSave, onClose,
}: {
  initial?: Partial<Subject>;
  classId: string;
  onSave: (s: Subject) => void;
  onClose: () => void;
}) {
  const { token } = useAuth();
  const [form, setForm] = useState({
    name: initial?.name || "",
    professor: initial?.professor || "",
    color: initial?.color || SUBJECT_COLORS[0],
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error("Nome da matéria é obrigatório.");
      return;
    }
    setLoading(true);
    try {
      const data = { ...form, class_id: classId };
      let result;
      if (initial?.id) {
        result = await subjectsApi.update(initial.id, { ...data, id: initial.id }, token!);
      } else {
        result = await subjectsApi.create(data, token!);
      }
      onSave(result.subject);
      toast.success(initial?.id ? "Matéria atualizada!" : "Matéria criada!");
      onClose();
    } catch (err: any) {
      toast.error(err.message || "Erro ao salvar matéria.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className={labelCls}>Nome da matéria *</label>
        <input
          type="text"
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          placeholder="Ex: Psicologia Social"
          className={inputCls}
        />
      </div>
      <div>
        <label className={labelCls}>Professor(a)</label>
        <input
          type="text"
          value={form.professor}
          onChange={(e) => setForm((f) => ({ ...f, professor: e.target.value }))}
          placeholder="Ex: Prof. Dr. Maria Silva"
          className={inputCls}
        />
      </div>
      <div>
        <label className={labelCls}>Cor</label>
        <div className="flex gap-2 flex-wrap">
          {SUBJECT_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setForm((f) => ({ ...f, color: c }))}
              className={`w-8 h-8 rounded-full transition ring-offset-2 dark:ring-offset-slate-800 ${form.color === c ? "ring-2 ring-blue-500" : ""}`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
      </div>
      <div className="flex gap-3 pt-1">
        <button
          type="button"
          onClick={onClose}
          className="flex-1 h-10 border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300 text-sm font-medium rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={loading}
          className="flex-1 h-10 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition flex items-center justify-center gap-2"
        >
          {loading && <Loader2 size={15} className="animate-spin" />}
          {loading ? "Salvando..." : "Salvar"}
        </button>
      </div>
    </form>
  );
}

// ── Delete Confirm ────────────────────────────────────────────────────────────

function DeleteConfirm({
  label, onConfirm, onClose, loading,
}: { label: string; onConfirm: () => void; onClose: () => void; loading: boolean }) {
  return (
    <div className="text-center py-2">
      <div className="w-12 h-12 rounded-full bg-red-50 dark:bg-red-900/20 flex items-center justify-center mx-auto mb-4">
        <Trash2 size={22} className="text-red-500" />
      </div>
      <p className="text-sm font-medium text-slate-800 dark:text-slate-100 mb-1">Excluir {label}?</p>
      <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">Esta ação não pode ser desfeita.</p>
      <div className="flex gap-3">
        <button
          onClick={onClose}
          className="flex-1 h-10 border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300 text-sm font-medium rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition"
        >
          Cancelar
        </button>
        <button
          onClick={onConfirm}
          disabled={loading}
          className="flex-1 h-10 bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition flex items-center justify-center gap-2"
        >
          {loading && <Loader2 size={15} className="animate-spin" />}
          Excluir
        </button>
      </div>
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

export default function AdminPage() {
  const { token, profile, classData, refreshProfile } = useAuth();
  const [tab, setTab] = useState<Tab>("eventos");
  const [events, setEvents] = useState<AgendaEvent[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);

  const [eventModal, setEventModal] = useState<{ open: boolean; data?: AgendaEvent }>({ open: false });
  const [subjectModal, setSubjectModal] = useState<{ open: boolean; data?: Subject }>({ open: false });
  const [deleteModal, setDeleteModal] = useState<{
    open: boolean; type?: "event" | "subject"; id?: string; label?: string;
  }>({ open: false });
  const [deleteLoading, setDeleteLoading] = useState(false);

  const [editingClass, setEditingClass] = useState(false);
  const [classForm, setClassForm] = useState({ name: "", course: "", semester: "" });
  const [classLoading, setClassLoading] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);

  const load = useCallback(async () => {
    if (!token || !classData?.id) return;
    setLoading(true);
    try {
      const [evData, subData] = await Promise.all([
        eventsApi.list(classData.id, token),
        subjectsApi.list(classData.id, token),
      ]);
      setEvents((evData.events || []).sort((a: AgendaEvent, b: AgendaEvent) => a.date.localeCompare(b.date)));
      setSubjects(subData.subjects || []);
    } catch (err) {
      toast.error("Erro ao carregar dados.");
    } finally {
      setLoading(false);
    }
  }, [token, classData?.id]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (classData) {
      setClassForm({ name: classData.name || "", course: classData.course || "", semester: classData.semester || "" });
    }
  }, [classData]);

  const saveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!classData?.id || !token) return;
    setClassLoading(true);
    try {
      await classesApi.update(classData.id, classForm, token);
      await refreshProfile();
      setEditingClass(false);
      toast.success("Turma atualizada!");
    } catch (err: any) {
      toast.error(err.message || "Erro ao atualizar turma.");
    } finally {
      setClassLoading(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteModal.id || !classData?.id || !token) return;
    setDeleteLoading(true);
    try {
      if (deleteModal.type === "event") {
        await eventsApi.delete(deleteModal.id, classData.id, token);
        setEvents((prev) => prev.filter((e) => e.id !== deleteModal.id));
        toast.success("Evento excluído.");
      } else {
        await subjectsApi.delete(deleteModal.id, classData.id, token);
        setSubjects((prev) => prev.filter((s) => s.id !== deleteModal.id));
        toast.success("Matéria excluída.");
      }
      setDeleteModal({ open: false });
    } catch (err: any) {
      toast.error(err.message || "Erro ao excluir.");
    } finally {
      setDeleteLoading(false);
    }
  };

  const copyCode = () => {
    if (classData?.join_code) {
      navigator.clipboard.writeText(classData.join_code);
      setCodeCopied(true);
      setTimeout(() => setCodeCopied(false), 2000);
    }
  };

  const subjectById = (id: string | null) => subjects.find((s) => s.id === id);

  const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: "eventos", label: "Eventos", icon: <CalendarDays size={15} /> },
    { id: "materias", label: "Matérias", icon: <BookMarked size={15} /> },
    { id: "turma", label: "Turma", icon: <Users size={15} /> },
  ];

  return (
    <Layout>
      <div className="max-w-3xl mx-auto px-4 py-6">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Gerenciar</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {classData?.name} — painel do representante
          </p>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 p-1 bg-slate-100 dark:bg-slate-700/50 rounded-xl mb-6">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-sm font-medium transition ${
                tab === t.id
                  ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-40">
            <div className="w-6 h-6 rounded-full border-2 border-blue-600 border-t-transparent animate-spin" />
          </div>
        ) : (
          <>
            {/* ── Tab: Eventos ──────────────────────────────────────────── */}
            {tab === "eventos" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-500 dark:text-slate-400">{events.length} evento(s)</span>
                  <button
                    onClick={() => setEventModal({ open: true })}
                    className="flex items-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition"
                  >
                    <Plus size={15} /> Novo evento
                  </button>
                </div>

                {events.length === 0 ? (
                  <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-8 text-center">
                    <CalendarDays size={30} className="text-slate-300 dark:text-slate-600 mx-auto mb-3" />
                    <p className="text-sm text-slate-500 dark:text-slate-400">Nenhum evento cadastrado</p>
                    <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Clique em "Novo evento" para começar</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {events.map((ev) => {
                      const t = EVENT_TYPE_META[ev.type as keyof typeof EVENT_TYPE_META] || EVENT_TYPE_META.outro;
                      const sub = subjectById(ev.subject_id);
                      let dateStr = "";
                      try { dateStr = format(parseISO(ev.date), "dd/MM/yyyy", { locale: ptBR }); } catch { dateStr = ev.date; }

                      return (
                        <div
                          key={ev.id}
                          className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 flex items-center gap-3"
                        >
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-medium text-slate-800 dark:text-slate-100 truncate">{ev.title}</span>
                              <span className={`text-xs px-2 py-0.5 rounded-full border font-medium flex-shrink-0 ${t.light}`}>
                                {t.label}
                              </span>
                            </div>
                            <div className="flex items-center gap-3 mt-1">
                              <span className="text-xs text-slate-400 dark:text-slate-500">{dateStr}{ev.time ? ` · ${ev.time}` : ""}</span>
                              {sub && (
                                <span className="flex items-center gap-1 text-xs font-medium" style={{ color: sub.color }}>
                                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: sub.color }} />
                                  {sub.name}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 flex-shrink-0">
                            <button
                              onClick={() => setEventModal({ open: true, data: ev })}
                              className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-600 dark:hover:text-slate-200 transition"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              onClick={() => setDeleteModal({ open: true, type: "event", id: ev.id, label: ev.title })}
                              className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 dark:hover:bg-red-900/20 hover:text-red-500 transition"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ── Tab: Matérias ─────────────────────────────────────────── */}
            {tab === "materias" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-500 dark:text-slate-400">{subjects.length} matéria(s)</span>
                  <button
                    onClick={() => setSubjectModal({ open: true })}
                    className="flex items-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition"
                  >
                    <Plus size={15} /> Nova matéria
                  </button>
                </div>

                {subjects.length === 0 ? (
                  <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-8 text-center">
                    <BookMarked size={30} className="text-slate-300 dark:text-slate-600 mx-auto mb-3" />
                    <p className="text-sm text-slate-500 dark:text-slate-400">Nenhuma matéria cadastrada</p>
                    <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Clique em "Nova matéria" para começar</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {subjects.map((s) => (
                      <div
                        key={s.id}
                        className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 flex items-center gap-3"
                      >
                        <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: s.color }} />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{s.name}</p>
                          {s.professor && <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">{s.professor}</p>}
                        </div>
                        <div className="flex items-center gap-1 flex-shrink-0">
                          <button
                            onClick={() => setSubjectModal({ open: true, data: s })}
                            className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-600 dark:hover:text-slate-200 transition"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            onClick={() => setDeleteModal({ open: true, type: "subject", id: s.id, label: s.name })}
                            className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 dark:hover:bg-red-900/20 hover:text-red-500 transition"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ── Tab: Turma ────────────────────────────────────────────── */}
            {tab === "turma" && classData && (
              <div className="space-y-4">
                {/* Join code */}
                <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-5">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-200 mb-3">Código de entrada da turma</p>
                  <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl px-4 py-3">
                    <span className="text-xl font-mono font-bold text-slate-800 dark:text-slate-100 tracking-[0.2em]">
                      {classData.join_code}
                    </span>
                    <button
                      onClick={copyCode}
                      className="flex items-center gap-1.5 text-sm text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 font-medium transition"
                    >
                      {codeCopied ? (
                        <><CheckCheck size={15} className="text-green-500" /> Copiado!</>
                      ) : (
                        <><Copy size={15} /> Copiar</>
                      )}
                    </button>
                  </div>
                  <p className="text-xs text-slate-400 dark:text-slate-500 mt-2">
                    Compartilhe este código para que novos alunos possam entrar na turma.
                  </p>
                </div>

                {/* Class info */}
                <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-5">
                  <div className="flex items-center justify-between mb-4">
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-200">Dados da turma</p>
                    {!editingClass && (
                      <button
                        onClick={() => setEditingClass(true)}
                        className="flex items-center gap-1.5 text-sm text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 font-medium"
                      >
                        <Pencil size={13} /> Editar
                      </button>
                    )}
                  </div>

                  {editingClass ? (
                    <form onSubmit={saveClass} className="space-y-3">
                      {[
                        { key: "name", label: "Nome da turma", placeholder: classData.name },
                        { key: "course", label: "Curso", placeholder: classData.course },
                        { key: "semester", label: "Semestre", placeholder: classData.semester },
                      ].map(({ key, label, placeholder }) => (
                        <div key={key}>
                          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">{label}</label>
                          <input
                            type="text"
                            value={(classForm as any)[key]}
                            onChange={(e) => setClassForm((f) => ({ ...f, [key]: e.target.value }))}
                            placeholder={placeholder}
                            className={inputCls}
                          />
                        </div>
                      ))}
                      <div className="flex gap-3 pt-1">
                        <button
                          type="button"
                          onClick={() => setEditingClass(false)}
                          className="flex-1 h-9 border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300 text-sm rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          disabled={classLoading}
                          className="flex-1 h-9 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition flex items-center justify-center gap-2"
                        >
                          {classLoading && <Loader2 size={14} className="animate-spin" />}
                          Salvar
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="space-y-3">
                      {[
                        { label: "Nome", value: classData.name },
                        { label: "Curso", value: classData.course },
                        { label: "Semestre", value: classData.semester },
                      ].map(({ label, value }) => value ? (
                        <div key={label}>
                          <p className="text-xs text-slate-400 dark:text-slate-500">{label}</p>
                          <p className="text-sm text-slate-800 dark:text-slate-100 mt-0.5">{value}</p>
                        </div>
                      ) : null)}
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Modals */}
      {eventModal.open && (
        <Modal title={eventModal.data ? "Editar evento" : "Novo evento"} onClose={() => setEventModal({ open: false })}>
          <EventForm
            initial={eventModal.data}
            subjects={subjects}
            classId={classData?.id || ""}
            onSave={(ev) => {
              setEvents((prev) =>
                eventModal.data
                  ? prev.map((e) => (e.id === ev.id ? ev : e)).sort((a, b) => a.date.localeCompare(b.date))
                  : [...prev, ev].sort((a, b) => a.date.localeCompare(b.date))
              );
            }}
            onClose={() => setEventModal({ open: false })}
          />
        </Modal>
      )}
      {subjectModal.open && (
        <Modal title={subjectModal.data ? "Editar matéria" : "Nova matéria"} onClose={() => setSubjectModal({ open: false })}>
          <SubjectForm
            initial={subjectModal.data}
            classId={classData?.id || ""}
            onSave={(s) => {
              setSubjects((prev) =>
                subjectModal.data ? prev.map((x) => (x.id === s.id ? s : x)) : [...prev, s]
              );
            }}
            onClose={() => setSubjectModal({ open: false })}
          />
        </Modal>
      )}
      {deleteModal.open && (
        <Modal title="Confirmar exclusão" onClose={() => setDeleteModal({ open: false })}>
          <DeleteConfirm
            label={deleteModal.label || ""}
            onConfirm={handleDeleteConfirm}
            onClose={() => setDeleteModal({ open: false })}
            loading={deleteLoading}
          />
        </Modal>
      )}
    </Layout>
  );
}
