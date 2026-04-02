import React, { useState, useRef, useEffect } from "react";
import {
  format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay,
  isToday, parseISO, addMonths, subMonths, getDay,
} from "date-fns";
import { ptBR } from "date-fns/locale";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";

interface DatePickerProps {
  value: string; // YYYY-MM-DD
  onChange: (value: string) => void;
  placeholder?: string;
}

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export function DatePicker({ value, onChange, placeholder = "Selecionar data" }: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const [viewDate, setViewDate] = useState<Date>(() => {
    try { return value ? parseISO(value) : new Date(); } catch { return new Date(); }
  });
  const containerRef = useRef<HTMLDivElement>(null);

  // Update viewDate when value changes externally
  useEffect(() => {
    if (value) {
      try { setViewDate(parseISO(value)); } catch {}
    }
  }, [value]);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handle = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [open]);

  const calendarDays = eachDayOfInterval({
    start: startOfMonth(viewDate),
    end: endOfMonth(viewDate),
  });
  const firstDayOffset = getDay(startOfMonth(viewDate));

  const selectedDate = value ? (() => { try { return parseISO(value); } catch { return null; } })() : null;

  const displayValue = selectedDate
    ? format(selectedDate, "dd/MM/yyyy", { locale: ptBR })
    : null;

  return (
    <div ref={containerRef} className="relative">
      {/* Trigger button */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full h-10 px-3 flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
      >
        <CalendarDays size={15} className="text-slate-400 dark:text-slate-500 flex-shrink-0" />
        <span className={`flex-1 text-left ${!displayValue ? "text-slate-400 dark:text-slate-500" : ""}`}>
          {displayValue || placeholder}
        </span>
        {value && (
          <span
            onClick={(e) => { e.stopPropagation(); onChange(""); }}
            className="text-slate-300 hover:text-slate-500 dark:text-slate-600 dark:hover:text-slate-400 transition cursor-pointer"
          >
            <X size={13} />
          </span>
        )}
      </button>

      {/* Calendar dropdown */}
      {open && (
        <div className="absolute z-50 top-full mt-1.5 left-0 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg p-3 w-72">
          {/* Month navigation */}
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={() => setViewDate((d) => subMonths(d, 1))}
              className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 transition"
            >
              <ChevronLeft size={14} />
            </button>
            <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 capitalize">
              {format(viewDate, "MMMM yyyy", { locale: ptBR })}
            </span>
            <button
              type="button"
              onClick={() => setViewDate((d) => addMonths(d, 1))}
              className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 transition"
            >
              <ChevronRight size={14} />
            </button>
          </div>

          {/* Weekday headers */}
          <div className="grid grid-cols-7 mb-1">
            {WEEKDAYS.map((d) => (
              <div key={d} className="text-center text-xs font-medium text-slate-400 dark:text-slate-500 py-1">
                {d}
              </div>
            ))}
          </div>

          {/* Day cells */}
          <div className="grid grid-cols-7 gap-y-0.5">
            {Array.from({ length: firstDayOffset }).map((_, i) => (
              <div key={`b-${i}`} />
            ))}
            {calendarDays.map((day) => {
              const isSel = selectedDate && isSameDay(day, selectedDate);
              const _isToday = isToday(day);
              return (
                <button
                  key={day.toISOString()}
                  type="button"
                  onClick={() => {
                    onChange(format(day, "yyyy-MM-dd"));
                    setOpen(false);
                  }}
                  className={`flex items-center justify-center h-8 w-full rounded-lg text-sm transition ${
                    isSel
                      ? "bg-blue-600 text-white font-semibold"
                      : _isToday
                      ? "bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 font-semibold"
                      : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                  }`}
                >
                  {format(day, "d")}
                </button>
              );
            })}
          </div>

          {/* Today shortcut */}
          <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-700">
            <button
              type="button"
              onClick={() => {
                const today = new Date();
                onChange(format(today, "yyyy-MM-dd"));
                setViewDate(today);
                setOpen(false);
              }}
              className="text-xs text-blue-600 dark:text-blue-400 font-medium hover:underline"
            >
              Hoje
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
