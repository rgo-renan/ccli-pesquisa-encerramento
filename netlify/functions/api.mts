// API do painel de gestão. Tudo protegido pela chave GESTAO_CHAVE (cabeçalho x-chave).
// r/<protocolo>   respostas do formulário (gravadas por enviar.mts)
// g/<protocolo>   classificação da gestão (motivo final, status, nota, vínculo manual)
// base/gestao, base/frequencia, base/meta   planilhas convertidas no navegador
import { getStore } from "@netlify/blobs";
import type { Config, Context } from "@netlify/functions";

const store = () => getStore({ name: "encerramento", consistency: "strong" });
const json = (d: unknown, status = 200) => Response.json(d, { status, headers: { "cache-control": "no-store" } });
const ID = /^ENC-\d{8}-[A-Z0-9]{4}$/;

async function lerPrefixo(prefix: string) {
  const s = store();
  const { blobs } = await s.list({ prefix });
  const out: Record<string, unknown> = {};
  await Promise.all(blobs.map(async (b) => { out[b.key.slice(prefix.length)] = await s.get(b.key, { type: "json" }); }));
  return out;
}

export default async (req: Request, context: Context) => {
  const chave = Netlify.env.get("GESTAO_CHAVE");
  if (!chave || req.headers.get("x-chave") !== chave) return json({ error: "chave inválida" }, 401);
  const url = new URL(req.url);
  const rota = url.pathname.replace(/^\/api\//, "");
  const s = store();

  if (rota === "ping") return json({ ok: true });

  if (rota === "respostas" && req.method === "GET") {
    const [r, g] = await Promise.all([lerPrefixo("r/"), lerPrefixo("g/")]);
    return json({ respostas: Object.values(r), gestao: g });
  }

  if (rota === "classificacao" && req.method === "PUT") {
    const id = url.searchParams.get("id") || "";
    if (!ID.test(id)) return json({ error: "protocolo inválido" }, 400);
    const b = await req.json().catch(() => null);
    if (!b || typeof b !== "object") return json({ error: "dados inválidos" }, 400);
    const limpo = {
      motivoFinal: typeof b.motivoFinal === "string" ? b.motivoFinal.slice(0, 40) : "",
      status: typeof b.status === "string" ? b.status.slice(0, 30) : "",
      nota: typeof b.nota === "string" ? b.nota.slice(0, 2000) : "",
      vinculoManual: typeof b.vinculoManual === "string" ? b.vinculoManual.slice(0, 160) : "",
      atualizadoEm: new Date().toISOString(),
    };
    await s.setJSON(`g/${id}`, limpo);
    return json({ ok: true, data: limpo });
  }

  if (rota === "resposta" && req.method === "DELETE") {
    const id = url.searchParams.get("id") || "";
    if (!ID.test(id)) return json({ error: "protocolo inválido" }, 400);
    await Promise.all([s.delete(`r/${id}`), s.delete(`g/${id}`)]);
    return json({ ok: true });
  }

  if (rota === "base" && req.method === "GET") {
    const [gestao, frequencia, meta] = await Promise.all([
      s.get("base/gestao", { type: "json" }), s.get("base/frequencia", { type: "json" }), s.get("base/meta", { type: "json" }),
    ]);
    return json({ gestao, frequencia, meta: meta || {} });
  }

  if (rota === "base" && req.method === "PUT") {
    const tipo = url.searchParams.get("tipo");
    if (tipo !== "gestao" && tipo !== "frequencia") return json({ error: "tipo inválido" }, 400);
    const b = await req.json().catch(() => null);
    if (!b || typeof b !== "object" || !b.dados) return json({ error: "dados inválidos" }, 400);
    await s.setJSON(`base/${tipo}`, b.dados);
    const meta: any = (await s.get("base/meta", { type: "json" })) || {};
    meta[tipo] = { arquivo: String(b.arquivo || "").slice(0, 200), em: new Date().toISOString(), resumo: String(b.resumo || "").slice(0, 300) };
    await s.setJSON("base/meta", meta);
    return json({ ok: true, meta });
  }

  return json({ error: "rota desconhecida" }, 404);
};

export const config: Config = { path: "/api/*", excludedPath: ["/api/enviar"] };
