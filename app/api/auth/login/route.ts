import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Credenciais inválidas." }, { status: 400 });
    }

    const { login, senha } = body as { login?: unknown; senha?: unknown };
    if (
      typeof login !== "string" || login.length > 254 ||
      typeof senha !== "string" || senha.length < 1 || senha.length > 1024
    ) {
      return NextResponse.json({ error: "Credenciais inválidas." }, { status: 400 });
    }

    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: login.trim().toLowerCase(),
      password: senha,
    });

    if (error) {
      if (error.code === "email_not_confirmed") {
        return NextResponse.json({ error: "Confirme seu e-mail antes de entrar." }, { status: 403 });
      }
      if (error.status === 429) {
        return NextResponse.json({ error: "Muitas tentativas. Aguarde e tente novamente." }, { status: 429 });
      }
      if (error.status && error.status < 500) {
        return NextResponse.json({ error: "E-mail ou senha incorretos." }, { status: 401 });
      }
      console.error("Falha inesperada na autenticação Supabase.");
      return NextResponse.json({ error: "Não foi possível entrar agora." }, { status: 500 });
    }

    if (data.user.app_metadata?.role !== "admin") {
      await supabase.auth.signOut();
      return NextResponse.json({ error: "Esta conta não tem acesso administrativo." }, { status: 403 });
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Não foi possível entrar agora." }, { status: 500 });
  }
}
