import React, { useState, useRef, useEffect } from "react";
import { Clock, X } from "lucide-react";

interface TimePickerProps {
  value: string; // HH:MM
  onChange: (value: string) => void;
  placeholder?: string;
}

const SIZE = 244;
const CENTER = SIZE / 2;
const OUTER_R = 90;
const INNER_R = 58;

function toRad(angleDeg: number) {
  return angleDeg * (Math.PI / 180);
}
function clockAngle(index: number, total: number) {
  return toRad((index / total) * 360 - 90);
}
function polarToXY(angle: number, r: number) {
  return { x: CENTER + r * Math.cos(angle), y: CENTER + r * Math.sin(angle) };
}

// Hour items: 1-12 on outer ring, 13-23 + 0 on inner ring
const HOUR_OUTER = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const HOUR_INNER = [13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 0];
// Minute items: 0, 5, …, 55
const MINUTE_MARKS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

export function TimePicker({ value, onChange, placeholder = "Selecionar horário" }: TimePickerProps) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"hour" | "minute">("hour");
  const containerRef = useRef<HTMLDivElement>(null);

  const parseVal = (v: string) => {
    const [h, m] = v ? v.split(":").map(Number) : [8, 0];
    return { h: isNaN(h) ? 8 : h, m: isNaN(m) ? 0 : m };
  };

  const [selHour, setSelHour] = useState<number>(() => parseVal(value).h);
  const [selMin, setSelMin] = useState<number>(() => parseVal(value).m);

  useEffect(() => {
    if (value) {
      const { h, m } = parseVal(value);
      setSelHour(h);
      setSelMin(m);
    }
  }, [value]);

  useEffect(() => {
    if (open) setMode("hour");
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handle = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [open]);

  const selectHour = (h: number) => {
    setSelHour(h);
    setMode("minute");
  };

  const selectMinute = (m: number) => {
    setSelMin(m);
    onChange(`${String(selHour).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
    setOpen(false);
  };

  const handleConfirm = () => {
    onChange(`${String(selHour).padStart(2, "0")}:${String(selMin).padStart(2, "0")}`);
    setOpen(false);
  };

  // Clock hand
  const handAngle =
    mode === "hour"
      ? clockAngle(selHour % 12 === 0 ? 12 : selHour % 12, 12)
      : clockAngle(selMin / 5, 12);
  const handR =
    mode === "hour" ? (selHour >= 13 || selHour === 0 ? INNER_R : OUTER_R) : OUTER_R;
  const handTip = polarToXY(handAngle, handR);
  const handNear = polarToXY(handAngle, handR - 18);

  return (
    <div ref={containerRef} className="relative">
      {/* Trigger */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full h-10 px-3 flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 text-sm text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
      >
        <Clock size={15} className="text-slate-400 dark:text-slate-500 flex-shrink-0" />
        <span className={`flex-1 text-left ${!value ? "text-slate-400 dark:text-slate-500" : ""}`}>
          {value || placeholder}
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

      {/* Clock dropdown */}
      {open && (
        <div className="absolute z-50 top-full mt-1.5 left-0 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl overflow-hidden"
          style={{ width: SIZE + 32 }}>

          {/* Header */}
          <div className="flex items-center justify-center gap-1 px-4 py-3 bg-blue-600 dark:bg-blue-700">
            <button
              type="button"
              onClick={() => setMode("hour")}
              className={`text-3xl font-bold tabular-nums leading-none transition rounded px-1 ${mode === "hour" ? "text-white" : "text-blue-300 hover:text-blue-100"}`}
            >
              {String(selHour).padStart(2, "0")}
            </button>
            <span className="text-3xl font-bold text-blue-300 leading-none pb-0.5">:</span>
            <button
              type="button"
              onClick={() => setMode("minute")}
              className={`text-3xl font-bold tabular-nums leading-none transition rounded px-1 ${mode === "minute" ? "text-white" : "text-blue-300 hover:text-blue-100"}`}
            >
              {String(selMin).padStart(2, "0")}
            </button>
          </div>

          {/* Mode label */}
          <div className="flex justify-center gap-4 py-2 bg-blue-50 dark:bg-blue-900/20">
            <span className={`text-xs font-semibold transition ${mode === "hour" ? "text-blue-600 dark:text-blue-400" : "text-slate-400 dark:text-slate-500"}`}>
              HORA
            </span>
            <span className={`text-xs font-semibold transition ${mode === "minute" ? "text-blue-600 dark:text-blue-400" : "text-slate-400 dark:text-slate-500"}`}>
              MINUTO
            </span>
          </div>

          {/* Clock face */}
          <div className="flex justify-center py-3 px-4">
            <div className="relative" style={{ width: SIZE, height: SIZE }}>
              <svg width={SIZE} height={SIZE} className="absolute inset-0">
                {/* Clock background */}
                <circle
                  cx={CENTER} cy={CENTER} r={CENTER - 2}
                  className="fill-slate-100 dark:fill-slate-700"
                />
                {/* Clock hand line */}
                <line
                  x1={CENTER} y1={CENTER}
                  x2={handNear.x} y2={handNear.y}
                  stroke="#2563eb" strokeWidth={2} strokeLinecap="round"
                />
                {/* Center dot */}
                <circle cx={CENTER} cy={CENTER} r={4} fill="#2563eb" />
                {/* Hand tip highlight */}
                <circle cx={handTip.x} cy={handTip.y} r={20} fill="#2563eb" fillOpacity={0.12} />
              </svg>

              {/* Hour numbers */}
              {mode === "hour" && (
                <>
                  {HOUR_OUTER.map((h) => {
                    const angle = clockAngle(h % 12 === 0 ? 12 : h, 12);
                    const pos = polarToXY(angle, OUTER_R);
                    return (
                      <button
                        key={`ho-${h}`}
                        type="button"
                        onClick={() => selectHour(h)}
                        className={`absolute w-9 h-9 rounded-full flex items-center justify-center text-sm font-medium transition z-10 ${selHour === h ? "bg-blue-600 text-white" : "text-slate-700 dark:text-slate-200 hover:bg-blue-100 dark:hover:bg-blue-900/40"}`}
                        style={{ left: pos.x - 18, top: pos.y - 18 }}
                      >
                        {h}
                      </button>
                    );
                  })}
                  {HOUR_INNER.map((h, i) => {
                    const angle = clockAngle(i + 1, 12);
                    const pos = polarToXY(angle, INNER_R);
                    return (
                      <button
                        key={`hi-${h}`}
                        type="button"
                        onClick={() => selectHour(h)}
                        className={`absolute w-8 h-8 rounded-full flex items-center justify-center text-xs font-medium transition z-10 ${selHour === h ? "bg-blue-600 text-white" : "text-slate-500 dark:text-slate-400 hover:bg-blue-100 dark:hover:bg-blue-900/40"}`}
                        style={{ left: pos.x - 16, top: pos.y - 16 }}
                      >
                        {h === 0 ? "00" : h}
                      </button>
                    );
                  })}
                </>
              )}

              {/* Minute numbers */}
              {mode === "minute" && MINUTE_MARKS.map((m, i) => {
                const angle = clockAngle(i, 12);
                const pos = polarToXY(angle, OUTER_R);
                return (
                  <button
                    key={`m-${m}`}
                    type="button"
                    onClick={() => selectMinute(m)}
                    className={`absolute w-9 h-9 rounded-full flex items-center justify-center text-sm font-medium transition z-10 ${selMin === m ? "bg-blue-600 text-white" : "text-slate-700 dark:text-slate-200 hover:bg-blue-100 dark:hover:bg-blue-900/40"}`}
                    style={{ left: pos.x - 18, top: pos.y - 18 }}
                  >
                    {String(m).padStart(2, "0")}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 dark:border-slate-700">
            <button
              type="button"
              onClick={() => { onChange(""); setOpen(false); }}
              className="px-3 py-1.5 text-sm text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition"
            >
              Limpar
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="px-3 py-1.5 text-sm text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
