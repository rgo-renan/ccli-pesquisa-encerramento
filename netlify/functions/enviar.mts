// Recebe o formulário público de encerramento e grava no Netlify Blobs.
import { getStore } from "@netlify/blobs";
import type { Config, Context } from "@netlify/functions";

const CODIGOS = ["tempo", "financeiro", "evolucao", "aderencia", "metodologia", "consultor", "motivacao", "outra_forma", "corporativo", "objetivo", "pessoal", "mudanca", "outro"];
const SEC = ["tempo", "financeiro", "evolucao", "aderencia", "metodologia", "consultor", "motivacao", "pessoal", "mudanca"];
const json = (d: unknown, status = 200) => Response.json(d, { status, headers: { "cache-control": "no-store" } });
const txt = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const longo = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const nota = (v: unknown) => { const n = Number(v); return Number.isInteger(n) && n >= 1 && n <= 5 ? n : null; };
const umDe = (v: unknown, ops: string[]) => (typeof v === "string" && ops.includes(v) ? v : null);

function protocolo(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  const r = crypto.getRandomValues(new Uint8Array(4));
  for (const b of r) s += abc[b % abc.length];
  return `ENC-${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}-${s}`;
}

export default async (req: Request, context: Context) => {
  if (req.method !== "POST") return json({ error: "método não suportado" }, 405);
  let b: any;
  try { b = await req.json(); } catch { return json({ error: "dados inválidos" }, 400); }
  if (b && b.site) return json({ ok: true, id: "ENC-OK" }); // honeypot

  const nome = txt(b.nome, 120);
  const email = txt(b.email, 160).toLowerCase();
  const principal = umDe(b.principal, CODIGOS);
  const erros: string[] = [];
  if (nome.split(" ").length < 2) erros.push("Informe nome e sobrenome.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) erros.push("Informe um e-mail válido.");
  if (!principal) erros.push("Escolha o principal motivo.");
  if (b.confirmacao !== true) erros.push("Confirme o pedido de encerramento.");
  if (erros.length) return json({ error: erros.join(" ") }, 400);

  const agora = new Date();
  const id = protocolo(agora);
  const registro = {
    id,
    criadoEm: agora.toISOString(),
    nome, email,
    whatsapp: txt(b.whatsapp, 30),
    idioma: txt(b.idioma, 30),
    vinculo: umDe(b.vinculo, ["empresa", "particular"]),
    principal,
    outroTexto: longo(b.outroTexto, 500),
    continuaria: umDe(b.continuaria, ["sim", "talvez", "nao"]),
    secundarios: Array.isArray(b.secundarios) ? b.secundarios.filter((x: unknown) => typeof x === "string" && SEC.includes(x) && x !== principal).slice(0, 9) : [],
    evolucao: nota(b.evolucao),
    valor: nota(b.valor),
    consultor: nota(b.consultor),
    ficaria: longo(b.ficaria, 1500),
    voltaria: umDe(b.voltaria, ["sim", "talvez", "nao"]),
    contato: umDe(b.contato, ["sim", "nao"]),
    confirmacao: true,
  };
  await getStore({ name: "encerramento", consistency: "strong" }).setJSON(`r/${id}`, registro, { onlyIfNew: true });
  return json({ ok: true, id, criadoEm: registro.criadoEm });
};

export const config: Config = {
  path: "/api/enviar",
  method: "POST",
  rateLimit: { windowLimit: 8, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
