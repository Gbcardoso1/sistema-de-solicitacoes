import { createClient } from "@/lib/supabase/server"
import { NextRequest, NextResponse } from "next/server"

// GET - Listar solicitações com filtros opcionais
export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const { searchParams } = new URL(request.url)

  const tipo = searchParams.get("tipo")
  const instituicao = searchParams.get("instituicao")
  const ano = searchParams.get("ano")
  const codigo = searchParams.get("codigo") || searchParams.get("numero")

  // Buscar por código específico
  if (codigo) {
    const { data, error } = await supabase
      .from("solicitacoes")
      .select("*")
      .eq("codigo", codigo)
      .maybeSingle()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }
    return NextResponse.json(data || null)
  }

  let query = supabase
    .from("solicitacoes")
    .select("*")
    .order("created_at", { ascending: false })

  if (tipo) query = query.eq("tipo", tipo)
  if (instituicao) query = query.ilike("instituicao_nome", `%${instituicao}%`)
  if (ano) query = query.gte("created_at", `${ano}-01-01T00:00:00.000Z`).lt("created_at", `${Number(ano) + 1}-01-01T00:00:00.000Z`)

  const { data, error } = await query

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json(data || [])
}

// POST - Criar nova solicitação
export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const body = await request.json()

  const { data, error } = await supabase
    .from("solicitacoes")
    .insert([body])
    .select()
    .single()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json(data, { status: 201 })
}

// DELETE - Remover solicitação pelo ID ou código
export async function DELETE(request: NextRequest) {
  const supabase = await createClient()
  const { searchParams } = new URL(request.url)
  const id = searchParams.get("id")
  const codigo = searchParams.get("codigo")

  if (!id && !codigo) {
    return NextResponse.json({ error: "Informe id ou codigo" }, { status: 400 })
  }

  let query = supabase.from("solicitacoes").delete()
  if (id) query = query.eq("id", id)
  if (codigo) query = query.eq("codigo", codigo)

  const { data, error } = await query.select("id, codigo").maybeSingle()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  if (!data) {
    return NextResponse.json({ error: "Solicitação não encontrada" }, { status: 404 })
  }

  return NextResponse.json({ ok: true, removida: data })
}

// PATCH - Atualizar solicitação
export async function PATCH(request: NextRequest) {
  const supabase = await createClient()
  const body = await request.json()
  const { id, ...updates } = body

  if (!id) {
    return NextResponse.json({ error: "ID é obrigatório" }, { status: 400 })
  }

  const { data, error } = await supabase
    .from("solicitacoes")
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json(data)
}
