// Limpeza e conferência das configurações (inclusive as que vêm de um arquivo importado).
// Não mexe na tela.

// Aceita "1.200,50", "1200.5" e "90". Vazio = null ("a confirmar"). Inválido = undefined.
export function lerValor(texto) {
  let t = String(texto ?? '').trim();
  if (t === '') return null;
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, '');
  t = t.replace(',', '.');
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : undefined;
}

// Texto preto ou branco, o que for mais legível sobre a cor.
export function textoSobre(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#17242b' : '#ffffff';
}

const texto = (v, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');
const valor = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);
const cor = (v, padrao) => (/^#[0-9a-f]{6}$/i.test(v) ? v : padrao);
const imagem = (v) =>
  typeof v === 'string' && (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v) || /^img\/[a-z0-9-]+\.svg$/.test(v)) ? v : '';
export const idSeguro = (v) => texto(v, 60).replace(/[^A-Za-z0-9-]/g, '');

export function normalizarTabela(x) {
  if (!Array.isArray(x?.servicos) || typeof x.regras !== 'object' || !x.regras) throw new Error('arquivo inválido');
  const servicos = x.servicos.map((s) => {
    const precos = {};
    for (const [btu, p] of Object.entries(s.precos ?? {})) if (/^\d+$/.test(btu)) precos[btu] = valor(p);
    return {
      id: idSeguro(s.id), nome: texto(s.nome, 80), porBTU: Boolean(s.porBTU),
      usaTubulacao: Boolean(s.usaTubulacao), precos, preco: valor(s.preco),
    };
  }).filter((s) => s.id);
  const regras = {};
  for (const k of ['metrosInclusos', 'precoMetroExtra', 'acessoDificilPct', 'ajusteEletrico', 'descontoMaximoPct', 'validadeDias']) {
    regras[k] = valor(x.regras[k]);
  }
  if (regras.validadeDias !== null) regras.validadeDias = Math.round(regras.validadeDias);
  const lista = Array.isArray(x.btus) ? x.btus : servicos.flatMap((s) => Object.keys(s.precos));
  const btus = [...new Set(lista.map(Number).filter((n) => Number.isInteger(n) && n > 0))].sort((a, b) => a - b);
  return { servicos, regras, btus };
}

export function normalizarConfig(x) {
  const tabela = normalizarTabela(x);
  const e = x.empresa ?? {};
  return {
    empresa: { nome: texto(e.nome, 80), contato: texto(e.contato), logo: imagem(e.logo) },
    cores: { principal: cor(x.cores?.principal, '#0b6e8f'), topo: cor(x.cores?.topo, '#ffffff') },
    avisoDemonstracao: x.avisoDemonstracao !== false,
    ...tabela,
    servicos: tabela.servicos.map((s) => ({ ...s, imagem: imagem(x.servicos.find((o) => idSeguro(o.id) === s.id)?.imagem) })),
    textoMensagem: texto(x.textoMensagem, 3000),
  };
}

// Orçamentos vindos de um arquivo: só entram os campos conhecidos.
export function normalizarOrcamento(o) {
  const id = idSeguro(o?.id);
  if (!id || !Array.isArray(o.itens) || !/^\d{4}-\d{2}-\d{2}$/.test(o.data)) throw new Error('arquivo inválido');
  return {
    id, data: o.data, cliente: texto(o.cliente), observacoes: texto(o.observacoes, 2000),
    descontoPct: texto(o.descontoPct, 10),
    fotos: Array.isArray(o.fotos) ? o.fotos.map(idSeguro).filter(Boolean).slice(0, 6) : [],
    status: ['enviado', 'aprovado', 'recusado'].includes(o.status) ? o.status : 'enviado',
    itens: o.itens.map((i) => ({
      servicoId: idSeguro(i.servicoId), quantidade: texto(i.quantidade, 10),
      btus: texto(String(i.btus ?? ''), 10).replace(/\D/g, ''), metros: texto(i.metros, 10),
      acessoDificil: Boolean(i.acessoDificil), ajusteEletrico: Boolean(i.ajusteEletrico),
    })),
    tabela: normalizarTabela(o.tabela),
  };
}
