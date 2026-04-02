import React, { useState } from "react";
import { useNavigate, Link } from "react-router";
import { useAuth } from "../context/AuthContext";
import { authApi } from "../lib/api";
import {
  BookOpen, Eye, EyeOff, Loader2,
  GraduationCap, ShieldCheck, ArrowLeft, ChevronRight, Copy, CheckCheck,
} from "lucide-react";
import { toast } from "sonner";

type Step = "info" | "role" | "class_admin" | "class_student" | "done";

interface FormData {
  name: string;
  email: string;
  password: string;
  role: "admin" | "student" | "";
  join_code: string;
  class_name: string;
  class_course: string;
  class_semester: string;
}

export default function SignupPage() {
  const { signIn } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState<Step>("info");
  const [form, setForm] = useState<FormData>({
    name: "", email: "", password: "",
    role: "",
    join_code: "", class_name: "", class_course: "", class_semester: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [joinCode, setJoinCode] = useState(""); // code returned after class creation
  const [codeCopied, setCodeCopied] = useState(false);

  const set = (key: keyof FormData, value: string) =>
    setForm((f) => ({ ...f, [key]: value }));

  // ── Step: Basic Info ────────────────────────────────────────────────────────

  const submitInfo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.password) {
      toast.error("Preencha todos os campos.");
      return;
    }
    if (form.password.length < 6) {
      toast.error("A senha deve ter pelo menos 6 caracteres.");
      return;
    }
    setStep("role");
  };

  // ── Step: Role Selection ────────────────────────────────────────────────────

  const selectRole = (role: "admin" | "student") => {
    set("role", role);
    setStep(role === "admin" ? "class_admin" : "class_student");
  };

  // ── Step: Final Submit ──────────────────────────────────────────────────────

  const submitSignup = async (e: React.FormEvent) => {
    e.preventDefault();

    if (form.role === "admin" && !form.class_name.trim()) {
      toast.error("Informe o nome da turma.");
      return;
    }
    if (form.role === "student" && !form.join_code.trim()) {
      toast.error("Informe o código da turma.");
      return;
    }

    setLoading(true);
    try {
      // Step 1: create user + profile in KV via edge function
      const result = await authApi.signup({
        email: form.email,
        password: form.password,
        name: form.name,
        role: form.role as "admin" | "student",
        join_code: form.role === "student" ? form.join_code : undefined,
        class_name: form.role === "admin" ? form.class_name : undefined,
        class_course: form.role === "admin" ? form.class_course : undefined,
        class_semester: form.role === "admin" ? form.class_semester : undefined,
      });

      // Step 2: sign in via Supabase Auth + load profile
      await signIn(form.email, form.password);

      if (form.role === "admin") {
        const code = (result as any)?.class?.join_code || "";
        setJoinCode(code);
        setStep("done");
      } else {
        toast.success("Conta criada com sucesso! Bem-vindo(a)!");
        navigate("/dashboard");
      }
    } catch (err: any) {
      console.error("Erro no cadastro:", err.message);
      toast.error(err.message || "Erro ao criar conta. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  const copyCode = () => {
    if (joinCode) {
      navigator.clipboard.writeText(joinCode);
      setCodeCopied(true);
      setTimeout(() => setCodeCopied(false), 2000);
    }
  };

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex flex-col items-center justify-center px-4 py-8">
      {/* Logo */}
      <div className="flex items-center gap-2.5 mb-8">
        <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center">
          <BookOpen size={18} className="text-white" />
        </div>
        <span className="text-xl font-semibold text-slate-800 dark:text-slate-100 tracking-tight">Agenda Psico</span>
      </div>

      <div className="w-full max-w-sm bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-8">

        {/* ── Step: Info ─────────────────────────────────────────────────── */}
        {step === "info" && (
          <>
            <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100 mb-1">Criar conta</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">Preencha seus dados para começar</p>
            <form onSubmit={submitInfo} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">Nome completo</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => set("name", e.target.value)}
                  placeholder="Seu nome"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">E-mail</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => set("email", e.target.value)}
                  placeholder="seu@email.com"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">Senha</label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={form.password}
                    onChange={(e) => set("password", e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="w-full h-10 px-3 pr-10 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                  />
                  <button type="button" onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
              <button type="submit"
                className="w-full h-10 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition flex items-center justify-center gap-1.5">
                Continuar <ChevronRight size={16} />
              </button>
            </form>
            <p className="mt-5 text-center text-sm text-slate-500 dark:text-slate-400">
              Já tem conta?{" "}
              <Link to="/" className="text-blue-600 dark:text-blue-400 font-medium hover:underline">Entrar</Link>
            </p>
          </>
        )}

        {/* ── Step: Role ─────────────────────────────────────────────────── */}
        {step === "role" && (
          <>
            <button onClick={() => setStep("info")} className="flex items-center gap-1 text-sm text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 mb-5 transition">
              <ArrowLeft size={14} /> Voltar
            </button>
            <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100 mb-1">Qual é o seu perfil?</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">Escolha como você vai usar o sistema</p>
            <div className="space-y-3">
              <button onClick={() => selectRole("admin")}
                className="w-full flex items-start gap-4 p-4 rounded-xl border-2 border-slate-200 dark:border-slate-600 hover:border-blue-400 dark:hover:border-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition text-left group">
                <div className="w-10 h-10 rounded-lg bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center flex-shrink-0">
                  <ShieldCheck size={20} className="text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <div className="font-medium text-slate-800 dark:text-slate-100 text-sm">Representante de turma</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Gerencia eventos, matérias e a turma</div>
                </div>
              </button>
              <button onClick={() => selectRole("student")}
                className="w-full flex items-start gap-4 p-4 rounded-xl border-2 border-slate-200 dark:border-slate-600 hover:border-blue-400 dark:hover:border-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition text-left group">
                <div className="w-10 h-10 rounded-lg bg-green-100 dark:bg-green-900/40 flex items-center justify-center flex-shrink-0">
                  <GraduationCap size={20} className="text-green-600 dark:text-green-400" />
                </div>
                <div>
                  <div className="font-medium text-slate-800 dark:text-slate-100 text-sm">Aluno</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Visualiza a agenda da sua turma</div>
                </div>
              </button>
            </div>
          </>
        )}

        {/* ── Step: Admin Class Setup ─────────────────────────────────────── */}
        {step === "class_admin" && (
          <>
            <button onClick={() => setStep("role")} className="flex items-center gap-1 text-sm text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 mb-5 transition">
              <ArrowLeft size={14} /> Voltar
            </button>
            <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100 mb-1">Criar sua turma</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">Informe os dados da turma que você representa</p>
            <form onSubmit={submitSignup} className="space-y-4">
              {[
                { key: "class_name", label: "Nome da turma *", placeholder: "Ex: Psicologia 2024/1" },
                { key: "class_course", label: "Curso", placeholder: "Ex: Psicologia" },
                { key: "class_semester", label: "Semestre", placeholder: "Ex: 2024/2" },
              ].map(({ key, label, placeholder }) => (
                <div key={key}>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">{label}</label>
                  <input
                    type="text"
                    value={(form as any)[key]}
                    onChange={(e) => set(key as any, e.target.value)}
                    placeholder={placeholder}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                  />
                </div>
              ))}
              <button type="submit" disabled={loading}
                className="w-full h-10 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition flex items-center justify-center gap-2">
                {loading && <Loader2 size={16} className="animate-spin" />}
                {loading ? "Criando conta..." : "Criar turma e conta"}
              </button>
            </form>
          </>
        )}

        {/* ── Step: Student Join ──────────────────────────────────────────── */}
        {step === "class_student" && (
          <>
            <button onClick={() => setStep("role")} className="flex items-center gap-1 text-sm text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 mb-5 transition">
              <ArrowLeft size={14} /> Voltar
            </button>
            <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100 mb-1">Entrar na turma</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">Use o código fornecido pelo representante</p>
            <form onSubmit={submitSignup} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">Código da turma *</label>
                <input
                  type="text"
                  value={form.join_code}
                  onChange={(e) => set("join_code", e.target.value.toUpperCase())}
                  placeholder="Ex: ABC123"
                  maxLength={8}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 text-sm font-mono tracking-widest uppercase text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                />
                <p className="text-xs text-slate-400 dark:text-slate-500 mt-1.5">Peça o código ao representante da sua turma</p>
              </div>
              <button type="submit" disabled={loading}
                className="w-full h-10 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition flex items-center justify-center gap-2">
                {loading && <Loader2 size={16} className="animate-spin" />}
                {loading ? "Entrando..." : "Entrar na turma"}
              </button>
            </form>
          </>
        )}

        {/* ── Step: Done (Admin) ──────────────────────────────────────────── */}
        {step === "done" && (
          <div className="text-center">
            <div className="w-14 h-14 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center mx-auto mb-4">
              <CheckCheck size={26} className="text-green-600 dark:text-green-400" />
            </div>
            <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100 mb-2">Turma criada!</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
              Compartilhe o código abaixo com os alunos para que eles possam entrar na turma.
            </p>
            <div className="bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl p-4 mb-4">
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">Código de entrada</p>
              <div className="flex items-center justify-center gap-3">
                <span className="text-2xl font-mono font-bold text-slate-800 dark:text-slate-100 tracking-widest">
                  {joinCode || "—"}
                </span>
                {joinCode && (
                  <button onClick={copyCode} className="text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition">
                    {codeCopied ? <CheckCheck size={18} className="text-green-500" /> : <Copy size={18} />}
                  </button>
                )}
              </div>
            </div>
            <button onClick={() => navigate("/dashboard")}
              className="w-full h-10 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition">
              Ir para a agenda
            </button>
          </div>
        )}
      </div>
    </div>
  );
}