// Cinco orçamentos FICTÍCIOS para o histórico não começar vazio.
import { fotografarTabela } from './calculo.js';

const item = (servicoId, extra = {}) => ({
  servicoId, quantidade: '1', btus: '', metros: '', acessoDificil: false, ajusteEletrico: false, ...extra,
});

export function orcamentosDeExemplo(config, diaAtras) {
  const novo = (n, cliente, status, dias, itens, extra = {}) => ({
    id: `exemplo-${n}`, cliente, status, data: diaAtras(dias), itens,
    descontoPct: '', observacoes: '', tabela: fotografarTabela(config), ...extra,
  });
  return [
    novo(1, 'Ana Fictícia', 'enviado', 1, [item('instalacao', { btus: '9000', metros: '3' })]),
    novo(2, 'Padaria Pão de Exemplo', 'aprovado', 3, [item('preventiva', { quantidade: '3', btus: '18000' })], { descontoPct: '5' }),
    novo(3, 'Carlos Modelo', 'recusado', 6, [item('instalacao', { btus: '24000', metros: '6', acessoDificil: true })]),
    novo(4, 'Clínica Amostra', 'enviado', 9, [item('visita'), item('conserto')], { observacoes: 'Aparelho não gela.' }),
    novo(5, 'João Teste', 'aprovado', 15, [item('desinstalacao', { btus: '12000' }), item('instalacao', { btus: '12000', metros: '4', ajusteEletrico: true })]),
  ];
}
