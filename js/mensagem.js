export function formatarReais(c) {
  if (c === null) return 'a confirmar';
  return (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/\u00a0/g, ' ');
}

export function dataValidade(dataIso, dias) {
  if (dias === null || dias === undefined) return 'a confirmar';
  const [a, m, d] = dataIso.split('-').map(Number);
  return new Date(a, m - 1, d + dias).toLocaleDateString('pt-BR');
}

export function rotuloTotal(r) {
  return r.parcial ? 'Total parcial' : 'Total';
}

export function textoTotal(r) {
  const extra = r.parcial ? ' + itens a confirmar' : '';
  return formatarReais(r.total) + extra;
}

export function montarMensagem(orcamento, resultado, config) {
  const cliente = (orcamento.cliente ?? '').trim();
  const itens = resultado.itens
    .flat()
    .map((l) => `• ${l.descricao}: ${formatarReais(l.valor)}`)
    .join('\n');
  const desconto = resultado.desconto > 0
    ? `Desconto (${resultado.descontoPct.toLocaleString('pt-BR')}%): -${formatarReais(resultado.desconto)}\n`
    : '';
  const obs = (orcamento.observacoes ?? '').trim();

  const campos = {
    saudacao: cliente ? `Olá, ${cliente}!` : 'Olá!',
    empresa: config.empresa.nome,
    contato: config.empresa.contato,
    itens,
    desconto,
    total: `${rotuloTotal(resultado)}: ${textoTotal(resultado)}`,
    validade: dataValidade(orcamento.data, config.regras.validadeDias),
    observacoes: obs ? `\nObservações: ${obs}\n` : '',
  };
  return config.textoMensagem.replace(/\{(\w+)\}/g, (tudo, chave) => campos[chave] ?? tudo);
}
