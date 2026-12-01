/* Lógica compartilhada: formulário, painel de gestão e testes (Node).
   Motivos, classificação do motivo provável, leitura das planilhas e risco por frequência. */
(function (root) {
  "use strict";

  // ---------- Motivos ----------
  // label: como o aluno vê | curto: como a gestão vê | esfera: 1 controlável, 2 mitigável, 3 incontrolável, 4 conclusão
  const MOTIVOS = {
    tempo:       { label: "Minha rotina mudou e não consigo mais manter os horários", curto: "Tempo / agenda", esfera: 2 },
    financeiro:  { label: "O investimento não cabe no meu orçamento agora", curto: "Financeiro", esfera: 2 },
    evolucao:    { label: "Não estou sentindo a evolução que eu esperava", curto: "Evolução abaixo do esperado", esfera: 1 },
    aderencia:   { label: "As aulas não estavam ligadas ao que eu preciso no dia a dia", curto: "Aulas desconectadas do objetivo", esfera: 1 },
    metodologia: { label: "Não me adaptei ao formato ou à metodologia", curto: "Formato / metodologia", esfera: 1 },
    consultor:   { label: "A combinação com o consultor não funcionou para mim", curto: "Encaixe com o consultor", esfera: 1 },
    motivacao:   { label: "Perdi a motivação para continuar", curto: "Desmotivação", esfera: 1 },
    outra_forma: { label: "Vou estudar de outro jeito (outra escola, app, intercâmbio)", curto: "Outra forma de estudo", esfera: 1 },
    corporativo: { label: "A empresa encerrou o benefício ou eu saí da empresa", curto: "Corporativo (benefício/desligamento)", esfera: 3 },
    objetivo:    { label: "Atingi o objetivo que eu tinha", curto: "Objetivo atingido", esfera: 4 },
    pessoal:     { label: "Saúde ou questão pessoal/familiar", curto: "Saúde / pessoal", esfera: 2 },
    mudanca:     { label: "Mudança de cidade, de país ou de planos", curto: "Mudança", esfera: 2 },
    outro:       { label: "Outro motivo", curto: "Outro", esfera: null },
    valor:       { label: "", curto: "Baixa percepção de valor (inferido)", esfera: 1, interno: true },
  };
  // Versão curta para a pergunta de fatores secundários
  const SECUNDARIOS = {
    tempo: "Falta de tempo / agenda",
    financeiro: "Valor do investimento",
    evolucao: "Pouca evolução percebida",
    aderencia: "Conteúdo pouco ligado ao meu objetivo",
    metodologia: "Formato ou metodologia",
    consultor: "Encaixe com o consultor",
    motivacao: "Falta de motivação",
    pessoal: "Saúde ou questão pessoal",
    mudanca: "Mudança de cidade ou de planos",
  };
  const ESFERAS = { 1: "Esfera 1 · Controlável", 2: "Esfera 2 · Mitigável", 3: "Esfera 3 · Incontrolável", 4: "Esfera 4 · Conclusão" };
  const SONDA = ["tempo", "financeiro"]; // motivos "fáceis de declarar": recebem a pergunta de contraprova
  const PRIORIDADE_E1 = ["evolucao", "aderencia", "metodologia", "consultor", "motivacao"];

  function classificar(r) {
    const principal = r.principal || "outro";
    const sec = Array.isArray(r.secundarios) ? r.secundarios : [];
    const sinais = [];
    const n = (v) => (v == null || v === "" ? null : Number(v));
    const evol = n(r.evolucao), valor = n(r.valor), cons = n(r.consultor);
    const e1Sec = PRIORIDADE_E1.filter((c) => sec.includes(c) && c !== principal);
    let provavel = principal, sinal = "coerente";

    if (SONDA.includes(principal)) {
      const cand = [];
      if (r.continuaria === "nao") sinais.push("Não continuaria mesmo com o " + (principal === "tempo" ? "tempo" : "valor") + " resolvido");
      if (r.continuaria === "talvez") sinais.push("Talvez continuaria com o " + (principal === "tempo" ? "tempo" : "valor") + " resolvido");
      if (e1Sec.length) { sinais.push("Fatores controláveis marcados: " + e1Sec.map((c) => SECUNDARIOS[c]).join(", ")); cand.push(e1Sec[0]); }
      if (evol != null && evol <= 2) { sinais.push("Evolução percebida " + evol + "/5"); cand.push("evolucao"); }
      if (valor != null && valor <= 2) { sinais.push("Aulas valiam o tempo: " + valor + "/5"); cand.push("valor"); }
      if (cons != null && cons <= 2) { sinais.push("Relação com consultor " + cons + "/5"); cand.push("consultor"); }
      if (r.continuaria === "nao" || r.continuaria === "talvez") cand.push("valor");
      if (cand.length) { sinal = "encoberto"; provavel = cand[0]; }
    } else {
      if (e1Sec.length && MOTIVOS[principal] && MOTIVOS[principal].esfera !== 1) { sinal = "atencao"; sinais.push("Fatores controláveis marcados: " + e1Sec.map((c) => SECUNDARIOS[c]).join(", ")); }
      if (cons != null && cons <= 2 && principal !== "consultor") { sinal = "atencao"; sinais.push("Relação com consultor " + cons + "/5"); }
      if (evol != null && evol <= 2 && !["evolucao", "objetivo"].includes(principal) && MOTIVOS[principal]?.esfera !== 3) { sinal = "atencao"; sinais.push("Evolução percebida " + evol + "/5"); }
    }
    const m = MOTIVOS[provavel] || MOTIVOS.outro;
    return { declarado: principal, provavel, provavelLabel: m.curto, esfera: m.esfera, sinal, sinais };
  }

  // ---------- Utilidades ----------
  function norm(s) {
    return String(s == null ? "" : s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  }
  const PARTICULAS = new Set(["de", "da", "do", "das", "dos", "e"]);
  function primeiroUltimo(s) {
    const t = norm(s).split(" ").filter((x) => x && !PARTICULAS.has(x));
    return t.length >= 2 ? t[0] + " " + t[t.length - 1] : t[0] || "";
  }
  function parsePct(v) {
    if (v == null || v === "") return null;
    if (typeof v === "number") return isFinite(v) ? (v > 1.0001 ? v / 100 : v) : null;
    const s = String(v).replace("%", "").replace(",", ".").trim();
    if (!s) return null;
    const x = parseFloat(s);
    if (!isFinite(x)) return null;
    return String(v).includes("%") || x > 1.0001 ? x / 100 : x;
  }
  const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const MES_NOME = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
  function mesKey(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); }
  function mesLabel(k) { if (!k) return "—"; const [y, m] = k.split("-"); return MES_NOME[+m - 1] + "/" + y.slice(2); }
  function mesAnterior(k) { let [y, m] = k.split("-").map(Number); m -= 1; if (m === 0) { m = 12; y -= 1; } return y + "-" + String(m).padStart(2, "0"); }
  function toISODate(v) {
    if (v == null || v === "") return null;
    if (v instanceof Date && !isNaN(v)) return v.getFullYear() + "-" + String(v.getMonth() + 1).padStart(2, "0") + "-" + String(v.getDate()).padStart(2, "0");
    if (typeof v === "number" && v > 20000 && v < 80000) { const d = new Date(Math.round((v - 25569) * 864e5)); return d.toISOString().slice(0, 10); }
    const m = String(v).match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
    if (m) { const y = m[3].length === 2 ? "20" + m[3] : m[3]; return y + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0"); }
    const m2 = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m2 ? m2[0] : null;
  }

  // ---------- Planilhas ----------
  function parseGestao(XLSX, wb) {
    const nome = wb.SheetNames.find((s) => norm(s) === "alunos") || wb.SheetNames[0];
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[nome], { defval: null, raw: true });
    const pick = (row, ...keys) => {
      for (const k of Object.keys(row)) { const nk = norm(k); if (keys.some((x) => nk === x)) return row[k]; }
      return null;
    };
    const out = [];
    for (const row of rows) {
      const n = pick(row, "nome");
      if (!n || !String(n).trim()) continue;
      const txt = (v) => (v == null ? null : String(v).trim() || null);
      out.push({
        n: String(n).replace(/\s+/g, " ").trim(),
        st: txt(pick(row, "status")),
        cons: txt(pick(row, "consultores", "consultor")),
        mod: txt(pick(row, "modalidade")),
        tipo: txt(pick(row, "tipo")),
        vinc: txt(pick(row, "vinculo")),
        emp: txt(pick(row, "empresa antigo", "empresa")),
        idi: txt(pick(row, "idioma")),
        niv: txt(pick(row, "nivel")),
        ini: toISODate(pick(row, "inicio")),
        ter: toISODate(pick(row, "termino")),
        mot: txt(pick(row, "motivo de cancelamento")),
        esf: txt(pick(row, "esfera")),
        ltv: pick(row, "ltv"),
        cid: txt(pick(row, "cidade")),
      });
    }
    if (!out.length) throw new Error("Não encontrei alunos na planilha de Gestão (coluna 'Nome').");
    return { aba: nome, alunos: out };
  }

  function parseFrequencia(XLSX, wb) {
    const meses = [], dados = {}, nomes = {};
    for (const s of wb.SheetNames) {
      const m = norm(s).match(/^(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez) ?(\d{2})\b/);
      if (!m) continue;
      const key = "20" + m[2] + "-" + String(MESES.indexOf(m[1]) + 1).padStart(2, "0");
      const parcial = /\(/.test(s);
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[s], { defval: null, raw: true });
      let n = 0;
      for (const row of rows) {
        let nomeA = null, freq = null, real = null;
        for (const k of Object.keys(row)) {
          const nk = norm(k);
          if (nk === "aluno" || nk === "nome") nomeA = row[k];
          else if (nk === "frequencia") freq = row[k];
          else if (nk === "realizadas") real = row[k];
        }
        if (!nomeA) continue;
        const f = parsePct(freq);
        if (f == null) continue;
        const nk = norm(nomeA);
        (dados[nk] = dados[nk] || {})[key] = Math.round(f * 1000) / 1000;
        nomes[nk] = String(nomeA).replace(/\s+/g, " ").trim();
        n++;
      }
      meses.push({ key, aba: s, parcial, alunos: n });
    }
    if (!meses.length) throw new Error("Não encontrei abas de mês (ex.: Jan26) na planilha de Frequência.");
    meses.sort((a, b) => a.key.localeCompare(b.key));
    return { meses, dados, nomes };
  }

  // ---------- Índices e casamento de nomes ----------
  function indexar(lista, getNome) {
    const exato = {}, pu = {};
    lista.forEach((item, i) => {
      const nk = norm(getNome(item));
      (exato[nk] = exato[nk] || []).push(i);
      const p = primeiroUltimo(getNome(item));
      (pu[p] = pu[p] || []).push(i);
    });
    return { exato, pu };
  }
  // Prefere o registro de saída (Cancelado/Evasão) quando houver homônimos
  function casarGestao(nome, base, idioma) {
    if (!base || !base.gestao) return null;
    const idx = base._gIdx || (base._gIdx = indexar(base.gestao.alunos, (a) => a.n));
    let cands = idx.exato[norm(nome)];
    let via = "exato";
    if (!cands || !cands.length) { cands = idx.pu[primeiroUltimo(nome)]; via = "primeiro+último"; }
    if (!cands || !cands.length) {
      // todos os nomes digitados contidos no nome completo da Gestão (ex.: "Ana Regina Chinelato")
      const tk = norm(nome).split(" ").filter((x) => x && !PARTICULAS.has(x));
      if (tk.length >= 2) {
        cands = [];
        base.gestao.alunos.forEach((a, i) => { const at = new Set(norm(a.n).split(" ")); if (tk.every((t) => at.has(t))) cands.push(i); });
        via = "nomes parciais";
      }
    }
    if (!cands || !cands.length) return null;
    const alunos = cands.map((i) => base.gestao.alunos[i]);
    // aluno com mais de um curso: fica com a matrícula do idioma informado
    const doIdioma = idioma ? alunos.filter((a) => norm(a.idi) === norm(idioma)) : [];
    const base1 = doIdioma.length ? doIdioma : alunos;
    const saida = base1.filter((a) => /cancel|evas/i.test(a.st || ""));
    const pool = saida.length ? saida : base1;
    pool.sort((a, b) => String(b.ter || "").localeCompare(String(a.ter || "")));
    return { aluno: pool[0], via, ambiguo: pool.length > 1 && via !== "exato" };
  }
  function serieFrequencia(nome, base) {
    if (!base || !base.frequencia) return null;
    const F = base.frequencia;
    const nk = norm(nome);
    if (F.dados[nk]) return F.dados[nk];
    if (!base._fPU) {
      base._fPU = {};
      for (const k of Object.keys(F.dados)) { const p = primeiroUltimo(k); (base._fPU[p] = base._fPU[p] || []).push(k); }
    }
    const c = base._fPU[primeiroUltimo(nome)];
    return c && c.length === 1 ? F.dados[c[0]] : null;
  }

  // ---------- Risco ----------
  // crítico: média 2m <40% ou últ. mês <30% | alto: média 2m 40–50% ou últ. mês <50% | moderado: média 2m 50–60% ou novo <60%
  const NIVEIS = ["ok", "moderado", "alto", "critico"];
  const NIVEL_LABEL = { ok: "Sem risco", moderado: "Moderado", alto: "Alto risco", critico: "Crítico", sem: "Sem registro" };
  function riscoNoFechamento(serie, k) {
    if (!serie || serie[k] == null) return { nivel: "sem" };
    const ult = serie[k], ant = serie[mesAnterior(k)];
    const novo = ant == null;
    const media = novo ? ult : (ult + ant) / 2;
    let nivel = "ok";
    if ((!novo && media < 0.4) || ult < 0.3) nivel = "critico";
    else if ((!novo && media < 0.5) || ult < 0.5) nivel = "alto";
    else if ((!novo && media < 0.6) || (novo && ult < 0.6)) nivel = "moderado";
    return { nivel, media: novo ? null : media, ult, novo };
  }
  function perfilFrequencia(nome, mesSaida, base) {
    const serie = serieFrequencia(nome, base);
    const out = { temSerie: !!serie, freqSaida: null, saidaParcial: false, media2026: null, riscoAntes: { nivel: "sem" }, mesRef: null, maiorRisco2026: "sem", mesesEmRisco: [] };
    if (!serie || !mesSaida) return out;
    const F = base.frequencia;
    const meta = Object.fromEntries(F.meses.map((m) => [m.key, m]));
    out.freqSaida = serie[mesSaida] ?? null;
    out.saidaParcial = !!(meta[mesSaida] && meta[mesSaida].parcial);
    const ano = mesSaida.slice(0, 4) >= "2026" ? "2026" : mesSaida.slice(0, 4);
    const vals = Object.keys(serie).filter((k) => k.startsWith(ano) && k <= mesSaida).map((k) => serie[k]);
    out.media2026 = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
    out.mesRef = mesAnterior(mesSaida);
    out.riscoAntes = riscoNoFechamento(serie, out.mesRef);
    let maior = -1;
    for (const m of F.meses) {
      if (!m.key.startsWith("2026") || m.key > out.mesRef || m.parcial) continue;
      const r = riscoNoFechamento(serie, m.key);
      if (r.nivel === "sem") continue;
      const i = NIVEIS.indexOf(r.nivel);
      if (i > 0) out.mesesEmRisco.push({ mes: m.key, nivel: r.nivel });
      if (i > maior) maior = i;
    }
    out.maiorRisco2026 = maior >= 0 ? NIVEIS[maior] : "sem";
    return out;
  }

  const api = { MOTIVOS, SECUNDARIOS, ESFERAS, SONDA, NIVEIS, NIVEL_LABEL, classificar, norm, primeiroUltimo, parsePct, mesKey, mesLabel, mesAnterior, toISODate,
    parseGestao, parseFrequencia, casarGestao, serieFrequencia, riscoNoFechamento, perfilFrequencia };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.CCLI = api;
})(typeof window !== "undefined" ? window : globalThis);
