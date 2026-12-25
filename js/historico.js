// Regras do histórico. Não mexe na tela nem no navegador: recebe uma lista e devolve outra.
import { fotografarTabela } from './calculo.js';

export const STATUS = { enviado: 'Enviado', aprovado: 'Aprovado', recusado: 'Recusado' };

const conteudo = (o) => JSON.stringify([o.cliente, o.itens, o.descontoPct, o.observacoes, o.data, o.tabela, o.fotos ?? []]);

// Identificadores das fotos usadas por qualquer um destes orçamentos.
export const fotosEmUso = (orcamentos) => new Set(orcamentos.flatMap((o) => o.fotos ?? []));

// Há algo diferente do que está salvo?
export const mudou = (orcamento, salvo) => !salvo || conteudo(orcamento) !== conteudo(salvo);

// Cria ou atualiza. Se o conteúdo mudou, o status volta para "enviado".
export function salvar(lista, orcamento, novoId) {
  const anterior = lista.find((o) => o.id === orcamento.id);
  const registro = structuredClone(orcamento);
  registro.id = anterior ? anterior.id : novoId;
  registro.status = anterior && !mudou(registro, anterior) ? anterior.status : 'enviado';
  const nova = anterior
    ? lista.map((o) => (o.id === registro.id ? registro : o))
    : [registro, ...lista];
  return { lista: nova, registro };
}

export function mudarStatus(lista, id, status) {
  if (!STATUS[status]) return lista;
  return lista.map((o) => (o.id === id ? { ...o, status } : o));
}

// Preços e regras de hoje, com a validade contando a partir de hoje.
export function usarPrecosAtuais(orcamento, config, hoje) {
  return { ...structuredClone(orcamento), tabela: fotografarTabela(config), data: hoje };
}

// Cópia para uma proposta nova: sem número e sem status.
export function duplicar(orcamento, config, hoje) {
  const copia = usarPrecosAtuais(orcamento, config, hoje);
  delete copia.id;
  delete copia.status;
  return copia;
}
