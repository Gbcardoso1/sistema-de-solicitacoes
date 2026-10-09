import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import bcrypt from "bcryptjs";

const supabaseAdmin = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const login = typeof body.login === "string" ? body.login.trim() : "";
    const senha = typeof body.senha === "string" ? body.senha : "";

    if (!login || !senha) {
      return NextResponse.json({ error: "Credenciais invalidas" }, { status: 401 });
    }

    const { data: credential, error } = await supabaseAdmin
      .from("admin_credentials")
      .select("password_hash")
      .eq("login", login)
      .eq("ativo", true)
      .maybeSingle();

    if (error) throw error;

    const isValid = credential
      ? await bcrypt.compare(senha, credential.password_hash)
      : false;

    if (!isValid) {
      return NextResponse.json(
        { error: "Credenciais invalidas" },
        { status: 401 }
      );
    }

    const cookieStore = await cookies();
    cookieStore.set("admin_session", "authenticated", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24,
      path: "/",
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Erro interno do servidor" },
      { status: 500 }
    );
  }
}
