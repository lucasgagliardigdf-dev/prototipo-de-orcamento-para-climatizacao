// Cálculo do orçamento. Não mexe na tela: só recebe dados e devolve valores.
// Valores em centavos (números inteiros) para não haver erro de arredondamento.
// Regra principal: faltou informação, vira "a confirmar" (valor null).

// Aceita "4,5", "4.5" ou 4.5. Vazio ou inválido vira null.
export function lerNumero(texto) {
  if (texto === null || texto === undefined) return null;
  const limpo = String(texto).trim().replace(',', '.');
  if (limpo === '') return null;
  const n = Number(limpo);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

const centavos = (reais) => Math.round(reais * 100);
const temPreco = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;

function calcularItem(item, tabela) {
  const servico = tabela.servicos.find((s) => s.id === item.servicoId);
  if (!servico) {
    return [{ descricao: 'Serviço', valor: null, motivo: 'escolher o serviço' }];
  }

  const q = lerNumero(item.quantidade);
  const qtd = Number.isInteger(q) && q >= 1 ? q : null;
  const linhas = [];
  const linha = (descricao, valor, motivo) =>
    linhas.push(valor === null ? { descricao, valor, motivo } : { descricao, valor });

  // Serviço
  const preco = servico.porBTU ? servico.precos?.[item.btus] : servico.preco;
  let nome = servico.nome;
  if (servico.porBTU && item.btus) nome += ` ${Number(item.btus).toLocaleString('pt-BR')} BTUs`;
  if (qtd) nome = `${qtd}x ${nome}`;

  let base = null;
  let motivo = '';
  if (!qtd) motivo = 'informar a quantidade';
  else if (servico.porBTU && !item.btus) motivo = 'informar os BTUs';
  else if (!temPreco(preco)) motivo = 'preço sob consulta';
  else base = centavos(preco) * qtd;
  linha(nome, base, motivo);

  const r = tabela.regras;

  // Tubulação: só o que passa dos metros inclusos (por aparelho)
  if (servico.usaTubulacao) {
    const metros = lerNumero(item.metros);
    if (metros === null) {
      linha('Tubulação', null, 'informar os metros');
    } else if (!temPreco(r.metrosInclusos)) {
      linha('Tubulação', null, 'definir os metros inclusos');
    } else {
      const extra = Math.round((metros - r.metrosInclusos) * 100) / 100;
      if (extra > 0) {
        const desc = `Tubulação extra (${extra.toLocaleString('pt-BR')} m por aparelho)`;
        if (!qtd) linha(desc, null, 'informar a quantidade');
        else if (!temPreco(r.precoMetroExtra)) linha(desc, null, 'preço sob consulta');
        else linha(desc, Math.round(centavos(r.precoMetroExtra) * extra) * qtd);
      }
    }
  }

  // Acesso difícil: percentual sobre o preço do serviço
  if (item.acessoDificil) {
    if (!temPreco(r.acessoDificilPct) || base === null) {
      linha('Adicional de acesso difícil', null, 'depende de avaliação');
    } else {
      linha('Adicional de acesso difícil', Math.round((base * r.acessoDificilPct) / 100));
    }
  }

  // Ajuste elétrico: valor fixo por aparelho
  if (item.ajusteEletrico) {
    if (!temPreco(r.ajusteEletrico) || !qtd) linha('Ajuste elétrico', null, 'depende de avaliação');
    else linha('Ajuste elétrico', centavos(r.ajusteEletrico) * qtd);
  }

  return linhas;
}

export function calcular(orcamento, tabela) {
  const itens = (orcamento.itens ?? []).map((i) => calcularItem(i, tabela));
  const linhas = itens.flat();
  const subtotal = linhas.reduce((soma, l) => soma + (l.valor ?? 0), 0);
  const pendentes = linhas.filter((l) => l.valor === null).length;

  const pedido = lerNumero(orcamento.descontoPct) ?? 0;
  const maximo = temPreco(tabela.regras.descontoMaximoPct) ? tabela.regras.descontoMaximoPct : 0;
  const descontoPct = Math.min(pedido, maximo);
  const desconto = Math.round((subtotal * descontoPct) / 100);

  // Sem nenhum valor conhecido (ou sem itens), o total inteiro é "a confirmar".
  const algumValor = linhas.some((l) => l.valor !== null);

  return {
    itens,
    subtotal,
    descontoPct,
    desconto,
    descontoLimitado: pedido > maximo,
    total: algumValor ? subtotal - desconto : null,
    pendentes,
    parcial: algumValor && pendentes > 0,
  };
}

// Cópia dos preços e regras, guardada dentro do orçamento.
export function fotografarTabela(config) {
  // Sem as imagens, para o histórico não ocupar espaço à toa.
  const servicos = config.servicos.map(({ imagem, ...s }) => s);
  return structuredClone({ servicos, regras: config.regras, btus: config.btus });
}
