// Store para gerenciar solicitações - Conectado ao Supabase
import { createClient } from "@/lib/supabase/client"

export interface ItemDetalhado {
  tipo?: string;
  genero?: string;
  tamanho?: string;
  quantidade: number;
  categoria?: string;
}

// Gerar numero de solicitacao aleatorio no formato: SOL-XXXXXX
export function gerarNumeroSolicitacao(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let codigo = "";
  for (let i = 0; i < 6; i++) {
    codigo += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `SOL-${codigo}`;
}

export interface Solicitacao {
  id: string;
  numeroSolicitacao: string;
  tipo: "kits-uniformes" | "uniformes" | "kits" | "almoxarifado" | "patrimonio" | "transferencia";
  dataHora: string;
  nome: string;
  matricula: string;
  instituicao: string;
  dados: Record<string, unknown>;
  // Para kits/uniformes
  uniformes?: number;
  calcados?: number;
  kitsAluno?: number;
  polosProf?: number;
  mochilas?: number;
  // Detalhes específicos
  uniformesDetalhes?: ItemDetalhado[];
  calcadosDetalhes?: ItemDetalhado[];
  kitsAlunoDetalhes?: ItemDetalhado[];
  polosProfDetalhes?: ItemDetalhado[];
  mochilasDetalhes?: ItemDetalhado[];
  // Para patrimônio
  itens?: { tipo: string; quantidade: number; numeroLacre?: string; lacresIndividuais?: string[] }[];
  // Para almoxarifado
  papelaria?: ItemDetalhado[];
  cozinha?: ItemDetalhado[];
  creche?: ItemDetalhado[];
  // Para transferência
  unidadeOrigem?: string;
  unidadeDestino?: string;
  responsavelDestino?: string;
  matriculaDestino?: string;
  numeroPatrimonio?: string;
  descricaoItem?: string;
  tmbpPms?: string;
  situacao?: string;
  condicao?: string;
  itensTransferencia?: { id: number; numeroPatrimonio: string; descricaoItem: string }[];
  arquivoLaudo?: string | null;
  status?: "Pendente" | "Processamento" | "Finalizado";
  // Membro da equipe responsavel pelo atendimento
  responsavel?: string;
  // Processamento
  encaminhadoLogistica?: boolean;
  statusLogistica?: "Pendente" | "Separacao" | "Aguardando Envio" | "Concluido" | "Enviada" | "Preparando" | "Em Separacao" | "Embalado" | "Finalizada";
  quantidadeLogistica?: number;
  observacaoLogistica?: string;
  enviadoParaRomaneio?: boolean;
  // Entrega
  entregaRegistrada?: boolean;
  dataEntrega?: string;
  comprovanteUrl?: string;
  comprovanteNome?: string;
  romaneioGerado?: boolean;
  // Cancelamento
  solicitacaoCancelamento?: boolean;
  motivoCancelamento?: string;
  dataCancelamento?: string;
  statusCancelamento?: "Pendente" | "Em Analise" | "Aprovado" | "Recusado";
}

export interface EstoqueItem {
  id: string;
  nome: string;
  categoria: "Uniforme" | "Kit" | "Almoxarifado" | "Patrimonio" | "Calcado" | "Mochila";
  quantidade: number;
  estoqueMinimo: number;
  ultimaAtualizacao: string;
}

export interface ChatMessage {
  id: string;
  remetente: "escola" | "patrimonio";
  nomeRemetente: string;
  instituicao: string;
  mensagem: string;
  dataHora: string;
  lida: boolean;
  conversaId: string;
}

export interface InventarioItem {
  id: string;
  numeroPlaca: string;
  caracteristica: string;
  marcaModelo: string;
  numeroSerie: string;
  medidas: string;
  observacao: string;
  setor: string;
}

export interface SolicitacaoInventario {
  id: string;
  dataHora: string;
  escola: string;
  secretaria: string;
  setor?: string;
  solicitante: string;
  matricula: string;
  salaResponsavel?: string;
  assinatura?: string;
  ano: string;
  itens: InventarioItem[];
  status: "Pendente" | "Em Analise" | "Finalizado";
}

export interface InventarioSetorItem {
  codigo: string;
  descricao: string;
}

export interface SolicitacaoInventarioSetor {
  id: string;
  dataHora: string;
  secretaria: string;
  denominacao: string;
  endereco: string;
  salaResponsavel?: string;
  respNome: string;
  respCPF: string;
  respMatricula: string;
  agenteNome: string;
  agenteCPF: string;
  agenteMatricula: string;
  itens: InventarioSetorItem[];
  status: "Pendente" | "Em Analise" | "Finalizado";
}

// ============ HELPERS DE CONVERSÃO ============

// Converte dados do banco (snake_case) para a interface do app (camelCase)
function dbToSolicitacao(row: Record<string, unknown>): Solicitacao {
  const dados = (row.dados_itens as Record<string, unknown>) || {};
  const statusMap: Record<string, Solicitacao["status"]> = {
    pendente: "Pendente",
    em_analise: "Processamento",
    aprovado: "Processamento",
    rejeitado: "Finalizado",
    concluido: "Finalizado",
    cancelado: "Finalizado",
  };
  const tipo = row.tipo === "kits-uniformes" ? "kits" : row.tipo;
  return {
    ...(dados as Partial<Solicitacao>),
    id: row.id as string,
    numeroSolicitacao: row.codigo as string,
    tipo: tipo as Solicitacao["tipo"],
    dataHora: (row.created_at as string) || new Date().toISOString(),
    nome: row.nome_solicitante as string,
    matricula: (row.matricula as string) || "",
    instituicao: row.instituicao_nome as string,
    dados,
    unidadeOrigem: row.instituicao_origem_nome as string | undefined,
    unidadeDestino: row.instituicao_destino_nome as string | undefined,
    responsavelDestino: row.responsavel_destino as string | undefined,
    status: statusMap[row.status as string] || "Pendente",
    responsavel: row.atendido_por as string | undefined,
    motivoCancelamento: row.motivo_rejeicao as string | undefined,
  };
}

// Converte dados do app (camelCase) para o banco (snake_case)
function solicitacaoToDb(sol: Partial<Solicitacao>): Record<string, unknown> {
  const tipo = sol.tipo === "kits-uniformes" ? "kits" : sol.tipo;
  const status = sol.status === "Processamento" ? "em_analise" : sol.status === "Finalizado" ? "concluido" : "pendente";
  const dadosItens: Record<string, unknown> = {
    ...(sol.dados || {}),
    ...(sol.uniformes !== undefined ? { uniformes: sol.uniformes } : {}),
    ...(sol.calcados !== undefined ? { calcados: sol.calcados } : {}),
    ...(sol.tamanhoUniforme ? { tamanhoUniforme: sol.tamanhoUniforme } : {}),
    ...(sol.tamanhoCalcado ? { tamanhoCalcado: sol.tamanhoCalcado } : {}),
    ...(sol.quantidade !== undefined ? { quantidade: sol.quantidade } : {}),
    ...(sol.descricao ? { descricao: sol.descricao } : {}),
    ...(sol.categoria ? { categoria: sol.categoria } : {}),
    ...(sol.itens ? { itens: sol.itens } : {}),
  };
  return {
    ...(tipo ? { tipo } : {}),
    ...(sol.numeroSolicitacao ? { codigo: sol.numeroSolicitacao } : {}),
    ...(sol.nome ? { nome_solicitante: sol.nome } : {}),
    ...(sol.matricula !== undefined ? { matricula: sol.matricula } : {}),
    ...(sol.instituicao ? { instituicao_nome: sol.instituicao } : {}),
    dados_itens: dadosItens,
    ...(sol.unidadeOrigem ? { instituicao_origem_nome: sol.unidadeOrigem } : {}),
    ...(sol.unidadeDestino ? { instituicao_destino_nome: sol.unidadeDestino } : {}),
    ...(sol.responsavelDestino ? { responsavel_destino: sol.responsavelDestino } : {}),
    ...(sol.responsavel ? { atendido_por: sol.responsavel } : {}),
    ...(sol.motivoCancelamento ? { motivo_rejeicao: sol.motivoCancelamento } : {}),
    ...(sol.status !== undefined ? { status } : {}),
  };
}

function dbToChat(row: Record<string, unknown>): ChatMessage {
  return {
    id: row.id as string,
    remetente: row.remetente as ChatMessage["remetente"],
    nomeRemetente: row.nome_remetente as string,
    instituicao: row.instituicao as string,
    mensagem: row.mensagem as string,
    dataHora: row.data_hora as string,
    lida: row.lida as boolean,
    conversaId: row.conversa_id as string,
  };
}

function dbToInventario(row: Record<string, unknown>): SolicitacaoInventario {
  return {
    id: row.id as string,
    dataHora: row.data_hora as string,
    escola: row.escola as string,
    secretaria: row.secretaria as string,
    setor: row.setor as string | undefined,
    solicitante: row.solicitante as string,
    matricula: row.matricula as string,
    salaResponsavel: row.sala_responsavel as string | undefined,
    assinatura: row.assinatura as string | undefined,
    ano: row.ano as string,
    itens: (row.itens as InventarioItem[]) || [],
    status: row.status as SolicitacaoInventario["status"],
  };
}

function dbToInventarioSetor(row: Record<string, unknown>): SolicitacaoInventarioSetor {
  return {
    id: row.id as string,
    dataHora: row.data_hora as string,
    secretaria: row.secretaria as string,
    denominacao: row.denominacao as string,
    endereco: row.endereco as string,
    salaResponsavel: row.sala_responsavel as string | undefined,
    respNome: row.resp_nome as string,
    respCPF: row.resp_cpf as string,
    respMatricula: row.resp_matricula as string,
    agenteNome: row.agente_nome as string,
    agenteCPF: row.agente_cpf as string,
    agenteMatricula: row.agente_matricula as string,
    itens: (row.itens as InventarioSetorItem[]) || [],
    status: row.status as SolicitacaoInventarioSetor["status"],
  };
}

// ============ SOLICITAÇÕES ============

// Cache local para evitar refetch excessivo
let _solicitacoesCache: Solicitacao[] | null = null;
let _solicitacoesCacheTime = 0;
const CACHE_DURATION = 5000; // 5 segundos

function invalidarCacheSolicitacoes() {
  _solicitacoesCache = null;
  _solicitacoesCacheTime = 0;
}

export function getSolicitacoes(): Solicitacao[] {
  // Retorna cache se ainda válido (para uso síncrono imediato)
  if (_solicitacoesCache && (Date.now() - _solicitacoesCacheTime) < CACHE_DURATION) {
    return _solicitacoesCache;
  }
  // Retorna cache existente ou array vazio enquanto carrega
  return _solicitacoesCache || [];
}

// Versão assíncrona que busca do banco
export async function fetchSolicitacoes(): Promise<Solicitacao[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("solicitacoes")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Erro ao buscar solicitações:", error);
    return _solicitacoesCache || [];
  }

  const solicitacoes = (data || []).map(dbToSolicitacao);
  _solicitacoesCache = solicitacoes;
  _solicitacoesCacheTime = Date.now();
  return solicitacoes;
}

export async function addSolicitacao(
  solicitacao: Omit<Solicitacao, "id" | "dataHora" | "numeroSolicitacao">,
  numeroSolicitacao?: string
): Promise<Solicitacao> {
  const supabase = createClient();
  const numero = numeroSolicitacao || gerarNumeroSolicitacao();
  const dataHora = new Date().toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  const dbData = solicitacaoToDb({
    ...solicitacao,
    numeroSolicitacao: numero,
    dataHora,
    status: "Pendente",
  });

  const { status: _status, ...requestData } = dbData;
  const { error } = await supabase
    .from("solicitacoes")
    .insert([requestData]);

  if (error) {
    console.error("Erro ao adicionar solicitação:", error);
    throw new Error(error.message);
  }

  const nova = dbToSolicitacao({
    ...dbData,
    id: `pending-${crypto.randomUUID()}`,
    created_at: new Date().toISOString(),
  });
  invalidarCacheSolicitacoes();
  return nova;
}

export async function deleteSolicitacao(id: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from("solicitacoes")
    .delete()
    .eq("id", id);

  if (error) {
    console.error("Erro ao remover solicitação:", error);
    throw error;
  }
}

export async function updateSolicitacao(id: string, updates: Partial<Solicitacao>): Promise<void> {
  const supabase = createClient();
  const dbUpdates = solicitacaoToDb(updates);

  const { error } = await supabase
    .from("solicitacoes")
    .update(dbUpdates)
    .eq("id", id);

  if (error) {
    console.error("Erro ao atualizar solicitação:", error);
    throw new Error(error.message);
  }

  invalidarCacheSolicitacoes();
}

export async function getSolicitacaoPorNumero(numeroSolicitacao: string): Promise<Solicitacao | undefined> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("solicitacoes")
    .select("*")
    .ilike("codigo", numeroSolicitacao)
    .single();

  if (error && error.code !== "PGRST116") {
    console.error("Erro ao buscar solicitação:", error);
    return undefined;
  }

  return data ? dbToSolicitacao(data) : undefined;
}

export async function getSolicitacoesPorTipo(tipo: Solicitacao["tipo"]): Promise<Solicitacao[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("solicitacoes")
    .select("*")
    .eq("tipo", tipo)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Erro ao buscar por tipo:", error);
    return [];
  }

  return (data || []).map(dbToSolicitacao);
}

export async function getSolicitacoesPorInstituicao(
  instituicao: string,
  nome?: string,
  matricula?: string,
): Promise<Solicitacao[]> {
  if (!nome || !matricula) return [];
  const supabase = createClient();
  const { data, error } = await supabase.rpc("buscar_solicitacoes_do_usuario", {
    p_nome: nome.trim(),
    p_matricula: matricula.trim(),
    p_instituicao: instituicao.trim(),
  });

  if (error) {
    console.error("Erro ao buscar solicitações do usuário:", error);
    return [];
  }

  return (data || []).map((row: Record<string, unknown>) => dbToSolicitacao(row));
}

// ============ CHAT ============

let _chatCache: ChatMessage[] | null = null;
let _chatCacheTime = 0;

function invalidarCacheChat() {
  _chatCache = null;
  _chatCacheTime = 0;
}

export function getChatMessages(): ChatMessage[] {
  if (_chatCache && (Date.now() - _chatCacheTime) < CACHE_DURATION) {
    return _chatCache;
  }
  return _chatCache || [];
}

export async function fetchChatMessages(): Promise<ChatMessage[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("chat_messages")
    .select("*")
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Erro ao buscar mensagens:", error);
    return _chatCache || [];
  }

  const messages = (data || []).map(dbToChat);
  _chatCache = messages;
  _chatCacheTime = Date.now();
  return messages;
}

export async function addChatMessage(mensagem: Omit<ChatMessage, "id" | "dataHora" | "lida">): Promise<ChatMessage> {
  const supabase = createClient();
  const dataHora = new Date().toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  const { error } = await supabase.from("chat_messages").insert([{
    remetente: mensagem.remetente,
    nome_remetente: mensagem.nomeRemetente,
    instituicao: mensagem.instituicao,
    mensagem: mensagem.mensagem.trim().slice(0, 5000),
    data_hora: dataHora,
    conversa_id: mensagem.conversaId,
  }]);

  if (error) {
    console.error("Erro ao enviar mensagem:", error);
    throw new Error(error.message);
  }

  invalidarCacheChat();
  return { ...mensagem, id: `pending-${crypto.randomUUID()}`, dataHora, lida: false };
}

export async function getChatPorInstituicao(instituicao: string): Promise<ChatMessage[]> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("buscar_chat_da_instituicao", {
    p_instituicao: instituicao.trim(),
  });

  if (error) {
    console.error("Erro ao buscar chat:", error);
    return [];
  }

  return (data || []).map((row: Record<string, unknown>) => dbToChat(row));
}

export async function marcarMensagensComoLidas(instituicao: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from("chat_messages")
    .update({ lida: true })
    .ilike("instituicao", instituicao);

  if (error) {
    console.error("Erro ao marcar como lidas:", error);
  }
  invalidarCacheChat();
}

export async function getMensagensNaoLidas(): Promise<ChatMessage[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("chat_messages")
    .select("*")
    .eq("lida", false)
    .eq("remetente", "escola");

  if (error) {
    console.error("Erro ao buscar não lidas:", error);
    return [];
  }

  return (data || []).map(dbToChat);
}

export async function getConversasUnicas(): Promise<{ instituicao: string; ultimaMensagem: ChatMessage; naoLidas: number }[]> {
  const messages = await fetchChatMessages();
  const conversas: Record<string, { instituicao: string; ultimaMensagem: ChatMessage; naoLidas: number }> = {};

  messages.forEach((m) => {
    if (!conversas[m.instituicao]) {
      conversas[m.instituicao] = {
        instituicao: m.instituicao,
        ultimaMensagem: m,
        naoLidas: 0,
      };
    }
    conversas[m.instituicao].ultimaMensagem = m;
    if (!m.lida && m.remetente === "escola") {
      conversas[m.instituicao].naoLidas++;
    }
  });

  return Object.values(conversas).sort(
    (a, b) => new Date(b.ultimaMensagem.dataHora).getTime() - new Date(a.ultimaMensagem.dataHora).getTime()
  );
}

// ============ INVENTÁRIO ============

export async function getInventarios(): Promise<SolicitacaoInventario[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("inventarios")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Erro ao buscar inventários:", error);
    return [];
  }

  return (data || []).map(dbToInventario);
}

export async function addInventario(inventario: Omit<SolicitacaoInventario, "id" | "dataHora" | "status">): Promise<SolicitacaoInventario> {
  const supabase = createClient();
  const dataHora = new Date().toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  const { error } = await supabase.from("inventarios").insert([{
    data_hora: dataHora,
    escola: inventario.escola,
    secretaria: inventario.secretaria,
    setor: inventario.setor,
    solicitante: inventario.solicitante,
    matricula: inventario.matricula,
    sala_responsavel: inventario.salaResponsavel,
    assinatura: inventario.assinatura,
    ano: inventario.ano,
    itens: inventario.itens,
  }]);

  if (error) {
    console.error("Erro ao criar inventário:", error);
    throw new Error(error.message);
  }

  return { ...inventario, id: `pending-${crypto.randomUUID()}`, dataHora, status: "Pendente" };
}

export async function updateInventario(id: string, updates: Partial<SolicitacaoInventario>): Promise<void> {
  const supabase = createClient();
  const dbUpdates: Record<string, unknown> = {};
  if (updates.status !== undefined) dbUpdates.status = updates.status;
  if (updates.itens !== undefined) dbUpdates.itens = updates.itens;
  if (updates.salaResponsavel !== undefined) dbUpdates.sala_responsavel = updates.salaResponsavel;

  const { error } = await supabase
    .from("inventarios")
    .update(dbUpdates)
    .eq("id", id);

  if (error) {
    console.error("Erro ao atualizar inventário:", error);
  }
}

export async function getInventariosPorEscola(escola: string): Promise<SolicitacaoInventario[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("inventarios")
    .select("*")
    .ilike("escola", `%${escola}%`)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Erro ao buscar inventários por escola:", error);
    return [];
  }

  return (data || []).map(dbToInventario);
}

// ============ INVENTÁRIO POR SETOR ============

export async function getInventariosSetor(): Promise<SolicitacaoInventarioSetor[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("inventarios_setor")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Erro ao buscar inventários setor:", error);
    return [];
  }

  return (data || []).map(dbToInventarioSetor);
}

export async function addInventarioSetor(
  inventario: Omit<SolicitacaoInventarioSetor, "id" | "dataHora" | "status">
): Promise<SolicitacaoInventarioSetor> {
  const supabase = createClient();
  const dataHora = new Date().toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  const { error } = await supabase.from("inventarios_setor").insert([{
    data_hora: dataHora,
    secretaria: inventario.secretaria,
    denominacao: inventario.denominacao,
    endereco: inventario.endereco,
    sala_responsavel: inventario.salaResponsavel,
    resp_nome: inventario.respNome,
    resp_cpf: inventario.respCPF,
    resp_matricula: inventario.respMatricula,
    agente_nome: inventario.agenteNome,
    agente_cpf: inventario.agenteCPF,
    agente_matricula: inventario.agenteMatricula,
    itens: inventario.itens,
  }]);

  if (error) {
    console.error("Erro ao criar inventário setor:", error);
    throw new Error(error.message);
  }

  return { ...inventario, id: `pending-${crypto.randomUUID()}`, dataHora, status: "Pendente" };
}

export async function updateInventarioSetor(id: string, updates: Partial<SolicitacaoInventarioSetor>): Promise<void> {
  const supabase = createClient();
  const dbUpdates: Record<string, unknown> = {};
  if (updates.status !== undefined) dbUpdates.status = updates.status;
  if (updates.itens !== undefined) dbUpdates.itens = updates.itens;

  const { error } = await supabase
    .from("inventarios_setor")
    .update(dbUpdates)
    .eq("id", id);

  if (error) {
    console.error("Erro ao atualizar inventário setor:", error);
  }
}

// ============ RECIBOS ============
export interface Recibo {
  id: string;
  numeroRecibo: string;
  dataHora: string;
  solicitacaoId: string;
  numeroSolicitacao: string;
  tipoMaterial: "Patrimonio" | "Almoxarifado" | "Uniformes e Kits" | "Transferencia";
  instituicao: string;
  solicitante: string;
  observacao?: string;
  arquivoRecibo?: string;
  nomeArquivo?: string;
  criadoPor: string;
}

export function gerarNumeroRecibo(): string {
  const chars = "0123456789";
  let codigo = "";
  for (let i = 0; i < 8; i++) {
    codigo += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `REC-${codigo}`;
}

function dbToRecibo(row: Record<string, unknown>): Recibo {
  return {
    id: row.id as string,
    numeroRecibo: row.numero_recibo as string,
    dataHora: row.data_hora as string,
    solicitacaoId: row.solicitacao_id as string,
    numeroSolicitacao: row.numero_solicitacao as string,
    tipoMaterial: row.tipo_material as Recibo["tipoMaterial"],
    instituicao: row.instituicao as string,
    solicitante: row.solicitante as string,
    observacao: row.observacao as string | undefined,
    arquivoRecibo: row.arquivo_recibo as string | undefined,
    nomeArquivo: row.nome_arquivo as string | undefined,
    criadoPor: row.criado_por as string,
  };
}

export async function getRecibos(): Promise<Recibo[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("recibos")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Erro ao buscar recibos:", error);
    return [];
  }

  return (data || []).map(dbToRecibo);
}

export async function addRecibo(recibo: Omit<Recibo, "id" | "numeroRecibo" | "dataHora">): Promise<Recibo> {
  const supabase = createClient();
  const dataHora = new Date().toLocaleString("pt-BR");
  const numeroRecibo = gerarNumeroRecibo();

  const { data, error } = await supabase
    .from("recibos")
    .insert([{
      numero_recibo: numeroRecibo,
      data_hora: dataHora,
      solicitacao_id: recibo.solicitacaoId,
      numero_solicitacao: recibo.numeroSolicitacao,
      tipo_material: recibo.tipoMaterial,
      instituicao: recibo.instituicao,
      solicitante: recibo.solicitante,
      observacao: recibo.observacao,
      arquivo_recibo: recibo.arquivoRecibo,
      nome_arquivo: recibo.nomeArquivo,
      criado_por: recibo.criadoPor,
    }])
    .select()
    .single();

  if (error) {
    console.error("Erro ao criar recibo:", error);
    throw new Error(error.message);
  }

  return dbToRecibo(data);
}

export async function getRecibosPorTipo(tipo: Recibo["tipoMaterial"]): Promise<Recibo[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("recibos")
    .select("*")
    .eq("tipo_material", tipo)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Erro ao buscar recibos por tipo:", error);
    return [];
  }

  return (data || []).map(dbToRecibo);
}

export async function getReciboPorSolicitacao(solicitacaoId: string): Promise<Recibo | undefined> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("recibos")
    .select("*")
    .eq("solicitacao_id", solicitacaoId)
    .single();

  if (error && error.code !== "PGRST116") {
    console.error("Erro ao buscar recibo:", error);
    return undefined;
  }

  return data ? dbToRecibo(data) : undefined;
}

export async function deleteRecibo(id: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from("recibos")
    .delete()
    .eq("id", id);

  if (error) {
    console.error("Erro ao excluir recibo:", error);
  }
}
