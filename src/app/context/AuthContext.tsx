import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from "react";
import { supabase } from "../lib/supabase";
import { authApi, type Profile, type ClassData } from "../lib/api";

interface AuthState {
  token: string | null;
  profile: Profile | null;
  classData: ClassData | null;
  loading: boolean;
}

interface AuthContextType extends AuthState {
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({
    token: null,
    profile: null,
    classData: null,
    loading: true,
  });

  // Prevent duplicate loadProfile calls from both getSession and onAuthStateChange
  const profileLoadingRef = useRef(false);

  const loadProfile = useCallback(async (token: string): Promise<void> => {
    if (profileLoadingRef.current) return;
    profileLoadingRef.current = true;
    try {
      const data = await authApi.getProfile(token);
      setState({
        token,
        profile: data.profile,
        classData: data.class,
        loading: false,
      });
    } catch (err: any) {
      console.error("Erro ao carregar perfil:", err);
      // Don't sign out on profile load failure — store the token so user can retry
      setState({ token, profile: null, classData: null, loading: false });
      // Re-throw so signIn can surface the error
      throw err;
    } finally {
      profileLoadingRef.current = false;
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!mounted) return;
      if (session?.access_token) {
        loadProfile(session.access_token).catch(() => {
          // Silent fail on session restore — user can re-login
        });
      } else {
        setState((s) => ({ ...s, loading: false }));
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      if (!session?.access_token) {
        setState({ token: null, profile: null, classData: null, loading: false });
      }
      // Don't call loadProfile here to avoid duplicating with the explicit call in signIn
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const signIn = async (email: string, password: string): Promise<void> => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      console.error("Erro Supabase Auth signIn:", error);
      // Translate common Supabase error messages
      if (
        error.message.includes("Invalid login credentials") ||
        error.message.includes("invalid_credentials")
      ) {
        throw new Error("E-mail ou senha incorretos.");
      }
      if (
        error.message.toLowerCase().includes("fetch") ||
        error.message.toLowerCase().includes("network")
      ) {
        throw new Error(
          "Não foi possível conectar ao servidor de autenticação. Verifique sua conexão."
        );
      }
      throw new Error(error.message);
    }

    if (!data.session?.access_token) {
      throw new Error("Sessão inválida. Tente novamente.");
    }

    // Load profile — this will throw if the edge function is unreachable
    await loadProfile(data.session.access_token);
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setState({ token: null, profile: null, classData: null, loading: false });
  };

  const refreshProfile = async () => {
    if (state.token) {
      await loadProfile(state.token);
    }
  };

  return (
    <AuthContext.Provider value={{ ...state, signIn, signOut, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
