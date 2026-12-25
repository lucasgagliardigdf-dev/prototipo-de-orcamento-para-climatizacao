// Dados de EXEMPLO (fictícios). Tudo isto pode ser alterado na tela Configurações, sem mexer aqui.
const porBTU = (a, b, c, d, e, f) => ({ 9000: a, 12000: b, 18000: c, 24000: d, 30000: e, 36000: f });

export const CONFIG_PADRAO = {
  empresa: {
    nome: 'Brisa Exemplo Climatização',
    contato: '(00) 90000-0000 · contato@brisa.exemplo',
    logo: 'img/logo.svg',
  },
  cores: { principal: '#0b6e8f', topo: '#ffffff' },
  avisoDemonstracao: true,
  btus: [9000, 12000, 18000, 24000, 30000, 36000],
  servicos: [
    { id: 'instalacao', imagem: 'img/instalacao.svg', nome: 'Instalação de split', porBTU: true, usaTubulacao: true, precos: porBTU(550, 600, 750, 900, 1100, null) },
    { id: 'preventiva', imagem: 'img/preventiva.svg', nome: 'Limpeza e manutenção preventiva', porBTU: true, usaTubulacao: false, precos: porBTU(180, 200, 240, 280, 340, 380) },
    { id: 'desinstalacao', imagem: 'img/desinstalacao.svg', nome: 'Desinstalação', porBTU: true, usaTubulacao: false, precos: porBTU(200, 220, 260, 300, 360, 400) },
    { id: 'gas', imagem: 'img/gas.svg', nome: 'Carga de gás', porBTU: true, usaTubulacao: false, precos: porBTU(250, 280, 340, 400, 480, 550) },
    { id: 'visita', imagem: 'img/visita.svg', nome: 'Visita técnica para diagnóstico', porBTU: false, usaTubulacao: false, preco: 120 },
    { id: 'conserto', imagem: 'img/conserto.svg', nome: 'Conserto com troca de peça', porBTU: false, usaTubulacao: false, preco: null },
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
    '{saudacao} Tudo bem?\nAqui é da {empresa}. Segue o orçamento:\n\n{itens}\n\n{desconto}*{total}*\nVálido até {validade}.\n{observacoes}\nPara agendar, é só responder por aqui.\n\n{contato}',
};

// Texto de fábrica anterior: quem nunca o alterou recebe o novo.
export const TEXTO_ANTIGO =
  '{saudacao}\nSegue o orçamento da {empresa}:\n\n{itens}\n\n{desconto}{total}\nVálido até {validade}.\n{observacoes}\n{contato}';
