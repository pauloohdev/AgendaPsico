import React, { useEffect, useState, useMemo } from "react";
import {
  format, startOfMonth, endOfMonth, eachDayOfInterval,
  isSameDay, isSameMonth, isToday, parseISO, isBefore, startOfDay,
  addMonths, subMonths, getDay,
} from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  ChevronLeft, ChevronRight, CalendarDays, Clock, BookMarked,
  AlertCircle, FileText, Presentation, MoreHorizontal,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { eventsApi, subjectsApi, type AgendaEvent, type Subject } from "../lib/api";
import { Layout } from "../components/shared/Layout";
import { toast } from "sonner";

const EVENT_TYPES = {
  prova: { label: "Prova", color: "bg-red-500", light: "bg-red-50 text-red-700 border-red-100", dot: "bg-red-500", icon: AlertCircle },
  trabalho: { label: "Trabalho", color: "bg-amber-500", light: "bg-amber-50 text-amber-700 border-amber-100", dot: "bg-amber-500", icon: FileText },
  seminario: { label: "Seminário", color: "bg-purple-500", light: "bg-purple-50 text-purple-700 border-purple-100", dot: "bg-purple-500", icon: Presentation },
  outro: { label: "Outro", color: "bg-slate-400", light: "bg-slate-50 text-slate-600 border-slate-200", dot: "bg-slate-400", icon: CalendarDays },
} as const;

export default function DashboardPage() {
  const { token, profile, classData } = useAuth();
  const [events, setEvents] = useState<AgendaEvent[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [calendarDate, setCalendarDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [filterSubject, setFilterSubject] = useState<string>("all");

  useEffect(() => {
    if (!token || !classData?.id) return;
    setLoading(true);
    Promise.all([
      eventsApi.list(classData.id, token),
      subjectsApi.list(classData.id, token),
    ])
      .then(([evData, subData]) => {
        setEvents(evData.events || []);
        setSubjects(subData.subjects || []);
      })
      .catch((err) => {
        console.log("Erro ao carregar dados:", err);
        toast.error("Erro ao carregar a agenda.");
      })
      .finally(() => setLoading(false));
  }, [token, classData?.id]);

  // ── Calendar ──────────────────────────────────────────────────────────────

  const calendarDays = useMemo(() => {
    const start = startOfMonth(calendarDate);
    const end = endOfMonth(calendarDate);
    return eachDayOfInterval({ start, end });
  }, [calendarDate]);

  const firstDayOffset = useMemo(() => getDay(startOfMonth(calendarDate)), [calendarDate]);

  const eventsForDay = (day: Date) =>
    events.filter((e) => {
      try { return isSameDay(parseISO(e.date), day); } catch { return false; }
    });

  // ── Event list ────────────────────────────────────────────────────────────

  const today = startOfDay(new Date());

  const filteredEvents = useMemo(() => {
    let filtered = events.filter((e) => {
      try {
        const d = parseISO(e.date);
        return !isBefore(startOfDay(d), today);
      } catch { return false; }
    });
    if (filterSubject !== "all") {
      filtered = filtered.filter((e) => e.subject_id === filterSubject);
    }
    if (selectedDate) {
      filtered = filtered.filter((e) => {
        try { return isSameDay(parseISO(e.date), selectedDate); } catch { return false; }
      });
    }
    return filtered.sort((a, b) => a.date.localeCompare(b.date) || (a.time || "").localeCompare(b.time || ""));
  }, [events, filterSubject, selectedDate, today]);

  // Group by date
  const groupedEvents = useMemo(() => {
    const groups: Record<string, AgendaEvent[]> = {};
    for (const e of filteredEvents) {
      if (!groups[e.date]) groups[e.date] = [];
      groups[e.date].push(e);
    }
    return groups;
  }, [filteredEvents]);

  const subjectById = (id: string | null) => subjects.find((s) => s.id === id);

  const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-64">
          <div className="w-6 h-6 rounded-full border-2 border-blue-600 border-t-transparent animate-spin" />
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">

        {/* ── Header ─────────────────────────────────────────────────── */}
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            Olá, {profile?.name?.split(" ")[0]}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {classData?.name}
            {classData?.semester ? ` · ${classData.semester}` : ""}
          </p>
        </div>

        {/* ── Stats strip ────────────────────────────────────────────── */}
        <div className="grid grid-cols-3 gap-3">
          {(["prova", "trabalho", "seminario"] as const).map((type) => {
            const count = events.filter(
              (e) => e.type === type && !isBefore(startOfDay(parseISO(e.date)), today)
            ).length;
            const t = EVENT_TYPES[type];
            const Icon = t.icon;
            return (
              <div key={type} className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-center">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center mx-auto mb-2 ${t.light}`}>
                  <Icon size={15} />
                </div>
                <div className="text-lg font-semibold text-slate-800 dark:text-slate-100">{count}</div>
                <div className="text-xs text-slate-400 dark:text-slate-500">{t.label}s</div>
              </div>
            );
          })}
        </div>

        {/* ── Calendar ───────────────────────────────────────────────── */}
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden">
          {/* Calendar header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-700">
            <button
              onClick={() => setCalendarDate((d) => subMonths(d, 1))}
              className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition"
            >
              <ChevronLeft size={16} className="text-slate-500 dark:text-slate-400" />
            </button>
            <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 capitalize">
              {format(calendarDate, "MMMM yyyy", { locale: ptBR })}
            </span>
            <button
              onClick={() => setCalendarDate((d) => addMonths(d, 1))}
              className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition"
            >
              <ChevronRight size={16} className="text-slate-500 dark:text-slate-400" />
            </button>
          </div>

          <div className="p-4">
            {/* Weekdays header */}
            <div className="grid grid-cols-7 mb-2">
              {WEEKDAYS.map((d) => (
                <div key={d} className="text-center text-xs font-medium text-slate-400 dark:text-slate-500 py-1">
                  {d}
                </div>
              ))}
            </div>

            {/* Days grid */}
            <div className="grid grid-cols-7 gap-y-1">
              {Array.from({ length: firstDayOffset }).map((_, i) => (
                <div key={`blank-${i}`} />
              ))}
              {calendarDays.map((day) => {
                const dayEvents = eventsForDay(day);
                const isSelected = selectedDate && isSameDay(day, selectedDate);
                const _isToday = isToday(day);
                return (
                  <button
                    key={day.toISOString()}
                    onClick={() => setSelectedDate(isSelected ? null : day)}
                    className={`relative flex flex-col items-center py-1.5 rounded-lg transition text-sm ${
                      isSelected
                        ? "bg-blue-600 text-white"
                        : _isToday
                        ? "bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 font-semibold"
                        : "hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300"
                    }`}
                  >
                    <span className="leading-none">{format(day, "d")}</span>
                    {dayEvents.length > 0 && (
                      <div className="flex gap-0.5 mt-1">
                        {dayEvents.slice(0, 3).map((ev, i) => {
                          const t = EVENT_TYPES[ev.type as keyof typeof EVENT_TYPES] || EVENT_TYPES.outro;
                          return (
                            <div
                              key={i}
                              className={`w-1.5 h-1.5 rounded-full ${isSelected ? "bg-white" : t.dot}`}
                            />
                          );
                        })}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {selectedDate && (
            <div className="px-4 pb-3 flex items-center justify-between border-t border-slate-100 dark:border-slate-700 pt-3">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {format(selectedDate, "dd 'de' MMMM", { locale: ptBR })}
                {" · "}
                {eventsForDay(selectedDate).length} evento(s)
              </span>
              <button
                onClick={() => setSelectedDate(null)}
                className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
              >
                Ver todos
              </button>
            </div>
          )}
        </div>

        {/* ── Filter by subject ──────────────────────────────────────── */}
        {subjects.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4">
            <button
              onClick={() => setFilterSubject("all")}
              className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border transition ${
                filterSubject === "all"
                  ? "bg-slate-800 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-800 dark:border-slate-100"
                  : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-600 hover:border-slate-300 dark:hover:border-slate-500"
              }`}
            >
              Todas
            </button>
            {subjects.map((s) => (
              <button
                key={s.id}
                onClick={() => setFilterSubject(filterSubject === s.id ? "all" : s.id)}
                className={`flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition ${
                  filterSubject === s.id
                    ? "text-white border-transparent"
                    : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-600 hover:border-slate-300"
                }`}
                style={filterSubject === s.id ? { backgroundColor: s.color, borderColor: s.color } : {}}
              >
                <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: s.color }} />
                {s.name}
              </button>
            ))}
          </div>
        )}

        {/* ── Events list ────────────────────────────────────────────── */}
        <div className="space-y-2">
          <h2 className="text-sm font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            {selectedDate ? "Eventos do dia" : "Próximos eventos"}
          </h2>

          {Object.keys(groupedEvents).length === 0 ? (
            <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-8 text-center">
              <CalendarDays size={32} className="text-slate-300 dark:text-slate-600 mx-auto mb-3" />
              <p className="text-sm text-slate-500 dark:text-slate-400">Nenhum evento encontrado</p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                {profile?.role === "admin"
                  ? "Adicione eventos na aba Gerenciar"
                  : "Aguarde o representante adicionar eventos"}
              </p>
            </div>
          ) : (
            Object.entries(groupedEvents).map(([date, dayEvs]) => {
              let dateLabel = "";
              try {
                const d = parseISO(date);
                if (isToday(d)) dateLabel = "Hoje";
                else dateLabel = format(d, "EEE, dd 'de' MMM", { locale: ptBR });
              } catch { dateLabel = date; }

              return (
                <div key={date}>
                  <div className="flex items-center gap-2 mb-2 mt-4 first:mt-0">
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 capitalize">{dateLabel}</span>
                    <div className="flex-1 h-px bg-slate-100 dark:bg-slate-700" />
                  </div>
                  <div className="space-y-2">
                    {dayEvs.map((ev) => {
                      const t = EVENT_TYPES[ev.type as keyof typeof EVENT_TYPES] || EVENT_TYPES.outro;
                      const Icon = t.icon;
                      const sub = subjectById(ev.subject_id);
                      return (
                        <div
                          key={ev.id}
                          className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 flex items-start gap-3"
                        >
                          <div className={`mt-0.5 w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 border ${t.light}`}>
                            <Icon size={14} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-100 leading-snug">{ev.title}</p>
                              <span className={`flex-shrink-0 text-xs px-2 py-0.5 rounded-full border font-medium ${t.light}`}>
                                {t.label}
                              </span>
                            </div>
                            {ev.description && (
                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">{ev.description}</p>
                            )}
                            <div className="flex items-center gap-3 mt-1.5">
                              {ev.time && (
                                <span className="flex items-center gap-1 text-xs text-slate-400 dark:text-slate-500">
                                  <Clock size={11} /> {ev.time}
                                </span>
                              )}
                              {sub && (
                                <span className="flex items-center gap-1 text-xs font-medium" style={{ color: sub.color }}>
                                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: sub.color }} />
                                  {sub.name}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </Layout>
  );
}