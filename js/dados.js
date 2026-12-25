// Dados de EXEMPLO (fictícios). Na etapa 3 tudo isto passa a ser editável na tela Configurações.
const porBTU = (a, b, c, d, e, f) => ({ 9000: a, 12000: b, 18000: c, 24000: d, 30000: e, 36000: f });

export const CONFIG_PADRAO = {
  empresa: {
    nome: 'Brisa Exemplo Climatização',
    contato: '(00) 90000-0000 · contato@brisa.exemplo',
    logo: 'img/logo.svg',
  },
  servicos: [
    { id: 'instalacao', nome: 'Instalação de split', porBTU: true, usaTubulacao: true, precos: porBTU(550, 600, 750, 900, 1100, null) },
    { id: 'preventiva', nome: 'Limpeza e manutenção preventiva', porBTU: true, usaTubulacao: false, precos: porBTU(180, 200, 240, 280, 340, 380) },
    { id: 'desinstalacao', nome: 'Desinstalação', porBTU: true, usaTubulacao: false, precos: porBTU(200, 220, 260, 300, 360, 400) },
    { id: 'gas', nome: 'Carga de gás', porBTU: true, usaTubulacao: false, precos: porBTU(250, 280, 340, 400, 480, 550) },
    { id: 'visita', nome: 'Visita técnica para diagnóstico', porBTU: false, usaTubulacao: false, preco: 120 },
    { id: 'conserto', nome: 'Conserto com troca de peça', porBTU: false, usaTubulacao: false, preco: null },
  ],
  regras: {
    metrosInclusos: 3,
    precoMetroExtra: 90,
    acessoDificilPct: 20,
    ajusteEletrico: 180,
    descontoMaximoPct: 10,
    validadeDias: 7,
  },
  textoMensagem:
    '{saudacao}\nSegue o orçamento da {empresa}:\n\n{itens}\n\n{desconto}{total}\nVálido até {validade}.\n{observacoes}\n{contato}',
};

export const BTUS = [9000, 12000, 18000, 24000, 30000, 36000];
