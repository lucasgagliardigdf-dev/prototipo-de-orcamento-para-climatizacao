import { calcular, fotografarTabela } from './calculo.js';
import { STATUS, salvar, mudou, mudarStatus, usarPrecosAtuais, duplicar, fotosEmUso } from './historico.js';
import { orcamentosDeExemplo } from './exemplos.js';
import { formatarReais, montarMensagem, rotuloTotal, textoTotal, dataValidade } from './mensagem.js';
import { CONFIG_PADRAO, TEXTO_ANTIGO } from './dados.js';
import { normalizarConfig, normalizarOrcamento, textoSobre } from './config.js';
import { criarAjustes, reduzirImagem } from './ajustes.js';
import { guardarFoto, lerFoto, limparFotos } from './fotos.js';

const CHAVE = 'orcamento.rascunho.v1';
const CHAVE_HISTORICO = 'orcamento.historico.v1';
const CHAVE_CONFIG = 'orcamento.config.v1';
const $ = (id) => document.getElementById(id);
const escapar = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const hoje = (diasAtras = 0) => {
  const d = new Date();
  d.setDate(d.getDate() - diasAtras);
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const novoItem = () => ({ servicoId: '', quantidade: '1', btus: '', metros: '', acessoDificil: false, ajusteEletrico: false });
const novoOrcamento = () => ({
  cliente: '', itens: [novoItem()], descontoPct: '', observacoes: '', data: hoje(), fotos: [],
  tabela: fotografarTabela(config),
});

let config = carregarConfig();
let orcamento = carregar();
let tela = 'novo';

function carregarConfig() {
  try {
    const salvo = localStorage.getItem(CHAVE_CONFIG);
    if (salvo) {
      const lida = normalizarConfig(JSON.parse(salvo));
      if (lida.textoMensagem === TEXTO_ANTIGO) lida.textoMensagem = CONFIG_PADRAO.textoMensagem;
      return lida;
    }
  } catch { /* configuração ilegível: usa o padrão */ }
  return normalizarConfig(CONFIG_PADRAO);
}

function salvarConfig(nova) {
  try { localStorage.setItem(CHAVE_CONFIG, JSON.stringify(nova)); } catch { return false; }
  config = nova;
  // Um orçamento ainda não salvo passa a usar os preços novos. Os salvos não mudam.
  if (!orcamento.id) orcamento.tabela = fotografarTabela(config);
  aplicarAparencia();
  desenharItens();
  guardar();
  return true;
}

function aplicarAparencia() {
  const { principal, topo } = config.cores;
  const estilo = document.documentElement.style;
  estilo.setProperty('--cor', principal);
  estilo.setProperty('--sobre-cor', textoSobre(principal));
  // Cor clara não se lê como texto sobre branco.
  estilo.setProperty('--cor-texto', textoSobre(principal) === '#ffffff' ? principal : '#17242b');
  estilo.setProperty('--topo', topo);
  estilo.setProperty('--sobre-topo', textoSobre(topo));
  document.querySelector('meta[name=theme-color]').content = principal;
  $('empresa').textContent = config.empresa.nome;
  $('logo').hidden = !config.empresa.logo;
  if (config.empresa.logo) $('logo').src = config.empresa.logo;
  $('aviso-demo').hidden = !config.avisoDemonstracao;
}

function carregar() {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE));
    if (salvo?.itens && salvo?.tabela) return salvo;
  } catch { /* rascunho ilegível ou armazenamento bloqueado: começa um novo */ }
  return novoOrcamento();
}

function guardar() {
  try { localStorage.setItem(CHAVE, JSON.stringify(orcamento)); } catch { /* sem espaço ou bloqueado */ }
}

// null = o histórico não pôde ser lido; nesse caso nada é gravado por cima.
function lerHistorico() {
  try {
    const texto = localStorage.getItem(CHAVE_HISTORICO);
    if (texto === null) return orcamentosDeExemplo(config, hoje);
    const lista = JSON.parse(texto);
    return Array.isArray(lista) ? lista : null;
  } catch {
    return null;
  }
}

function gravarHistorico(lista) {
  try {
    localStorage.setItem(CHAVE_HISTORICO, JSON.stringify(lista));
    return true;
  } catch {
    return false;
  }
}

function salvarNoHistorico() {
  const lista = lerHistorico();
  if (!lista) return false;
  const novoId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const r = salvar(lista, orcamento, novoId);
  if (!gravarHistorico(r.lista)) return false;
  orcamento = r.registro;
  atualizar();
  return true;
}

// Antes de trocar o orçamento da tela, avisa se algo vai se perder.
function podeDescartar() {
  const vazio = !orcamento.id && !orcamento.cliente.trim() && orcamento.itens.every((i) => !i.servicoId) && !orcamento.fotos?.length;
  const salvo = lerHistorico()?.find((o) => o.id === orcamento.id);
  return vazio || !mudou(orcamento, salvo) || confirm('O orçamento na tela tem mudanças não salvas. Descartar?');
}

function abrir(novo) {
  orcamento = novo;
  preencherCampos();
  mostrar('novo');
  faxina();
}

// Só apaga fotos se o histórico foi lido, para não perder nada por engano.
function faxina() {
  const lista = lerHistorico();
  if (lista) limparFotos(fotosEmUso([...lista, orcamento])).catch(() => {});
}

async function desenharFotos() {
  const ids = orcamento.fotos ?? [];
  const dados = await Promise.all(ids.map((id) => lerFoto(id).catch(() => undefined)));
  if (ids !== (orcamento.fotos ?? ids)) return; // trocou de orçamento enquanto carregava
  const figura = (src, i, comBotao) => `<figure>${src
    ? `<img src="${escapar(src)}" alt="Foto ${i + 1} do local">`
    : '<span>Foto não está neste celular</span>'}
    ${comBotao ? `<button type="button" class="link" data-foto="${i}">Remover</button>` : ''}</figure>`;
  $('galeria').innerHTML = dados.map((d, i) => figura(d, i, true)).join('');
  $('galeria-previa').innerHTML = dados.map((d, i) => figura(d, i, false)).join('');
}

function desenharHistorico() {
  const lista = lerHistorico();
  if (!lista || !lista.length) {
    $('lista').innerHTML = `<p>${lista ? 'Nenhum orçamento salvo.' : 'Não foi possível ler o histórico deste navegador.'}</p>`;
    return;
  }
  $('lista').innerHTML = lista.map((o) => {
    const r = calcular(o, o.tabela);
    const total = r.parcial ? `${formatarReais(r.total)} + a confirmar` : formatarReais(r.total);
    return `<div class="cartao" data-id="${escapar(o.id)}">
      <div class="linha"><strong>${escapar(o.cliente.trim() || 'Sem nome')}</strong><span>${escapar(total)}</span></div>
      <small>Data: ${dataValidade(o.data, 0)} · válido até ${dataValidade(o.data, o.tabela.regras.validadeDias)}</small>
      <label>Status
        <select class="status-${escapar(o.status)}">${Object.entries(STATUS).map(([v, t]) =>
          `<option value="${v}" ${v === o.status ? 'selected' : ''}>${t}</option>`).join('')}</select>
      </label>
      <div class="duas">
        <button type="button" data-acao="editar">Editar</button>
        <button type="button" data-acao="duplicar" class="secundario">Duplicar</button>
      </div>
      <button type="button" class="link" data-acao="apagar">Apagar</button>
    </div>`;
  }).join('');
}

function desenharItens() {
  const { servicos } = orcamento.tabela;
  $('itens').innerHTML = orcamento.itens.map((item, i) => {
    const s = servicos.find((x) => x.id === item.servicoId);
    const opcoes = (lista, atual) => lista.map(([v, t]) =>
      `<option value="${escapar(v)}" ${String(v) === String(atual) ? 'selected' : ''}>${escapar(t)}</option>`).join('');
    const figura = config.servicos.find((x) => x.id === item.servicoId)?.imagem;
    const btus = orcamento.tabela.btus ?? Object.keys(s?.precos ?? {}).map(Number);
    return `<div class="cartao" data-i="${i}">
      <div class="topo-item">
      ${figura ? `<img class="ilustracao" src="${escapar(figura)}" alt="">` : ''}
      <label>Serviço
        <select data-campo="servicoId">${opcoes([['', 'Escolha…'], ...servicos.map((x) => [x.id, x.nome])], item.servicoId)}</select>
      </label>
      </div>
      <div class="duas">
        <label>Quantidade
          <input data-campo="quantidade" inputmode="numeric" value="${escapar(item.quantidade)}">
        </label>
        ${s?.porBTU ? `<label>BTUs
          <select data-campo="btus">${opcoes([['', 'Não sei'], ...btus.map((b) => [b, b.toLocaleString('pt-BR')])], item.btus)}</select>
        </label>` : ''}
      </div>
      ${s?.usaTubulacao ? `<label>Metros de tubulação (por aparelho)
        <input data-campo="metros" inputmode="decimal" value="${escapar(item.metros)}" placeholder="Deixe vazio se não souber">
      </label>` : ''}
      <div class="duas">
      <label class="opcao"><input type="checkbox" data-campo="acessoDificil" ${item.acessoDificil ? 'checked' : ''}>Acesso difícil</label>
      <label class="opcao"><input type="checkbox" data-campo="ajusteEletrico" ${item.ajusteEletrico ? 'checked' : ''}>Ajuste elétrico</label>
      </div>
      ${orcamento.itens.length > 1 ? '<button type="button" class="link" data-remover>Remover serviço</button>' : ''}
    </div>`;
  }).join('');
}

// A mensagem usa a validade guardada no orçamento, não a atual das configurações.
const configDoOrcamento = () => ({ ...config, regras: orcamento.tabela.regras });

function atualizar() {
  const r = calcular(orcamento, orcamento.tabela);
  $('titulo-form').textContent = orcamento.id ? 'Editar orçamento' : 'Novo orçamento';
  const atuais = JSON.stringify(fotografarTabela(config));
  const antigo = Boolean(orcamento.id) && (orcamento.data !== hoje() || JSON.stringify(orcamento.tabela) !== atuais);
  $('aviso-precos').hidden = !antigo;
  $('aviso-precos').querySelector('p').textContent =
    `Este orçamento usa os preços e a data de ${dataValidade(orcamento.data, 0)}.`;
  $('rotulo-total').textContent = rotuloTotal(r);
  $('total').textContent = r.parcial ? `${formatarReais(r.total)} + a confirmar` : formatarReais(r.total);
  $('acao').textContent = tela === 'novo' ? 'Ver prévia' : 'Copiar mensagem';

  const aviso = $('aviso-desconto');
  aviso.hidden = !r.descontoLimitado;
  aviso.textContent = `O desconto máximo é ${orcamento.tabela.regras.descontoMaximoPct ?? 0}%. Foi aplicado o máximo.`;

  if (tela === 'previa') {
    const linha = (a, b, classe = '', tipo = '') => `<div class="linha ${tipo}"><span>${escapar(a)}</span><span class="${classe}">${escapar(b)}</span></div>`;
    $('previa').innerHTML = `<div class="cartao documento">
      <p class="para">Orçamento para<strong>${escapar(orcamento.cliente.trim() || 'cliente não informado')}</strong>
        <small>Válido até ${dataValidade(orcamento.data, orcamento.tabela.regras.validadeDias)}</small></p>
      ${r.itens.flat().map((l) => l.valor === null
        ? linha(`${l.descricao} (${l.motivo})`, 'a confirmar', 'pendente')
        : linha(l.descricao, formatarReais(l.valor))).join('')}
      ${r.desconto ? linha(`Desconto (${r.descontoPct.toLocaleString('pt-BR')}%)`, `-${formatarReais(r.desconto)}`) : ''}
      <div class="total-doc"><span>${rotuloTotal(r)}</span><strong>${escapar(formatarReais(r.total))}</strong>
        ${r.parcial ? '<small class="pendente">+ itens a confirmar</small>' : ''}</div>
      ${orcamento.observacoes.trim() ? linha('Observações', orcamento.observacoes.trim(), '', 'bloco') : ''}
    </div>`;
    $('mensagem').value = montarMensagem(orcamento, r, configDoOrcamento());
  }
  guardar();
}

function mostrar(nova) {
  tela = nova;
  $('tela-novo').hidden = tela !== 'novo';
  $('tela-previa').hidden = tela !== 'previa';
  $('tela-historico').hidden = tela !== 'historico';
  $('tela-ajustes').hidden = tela !== 'ajustes';
  document.querySelector('footer').hidden = tela === 'historico' || tela === 'ajustes';
  $('aba-novo').classList.toggle('ativa', tela === 'novo' || tela === 'previa');
  $('aba-ajustes').classList.toggle('ativa', tela === 'ajustes');
  if (tela === 'ajustes') ajustes.desenhar();
  $('aba-historico').classList.toggle('ativa', tela === 'historico');
  $('retorno').textContent = '';
  if (tela === 'historico') desenharHistorico();
  atualizar();
  window.scrollTo(0, 0);
}

function preencherCampos() {
  $('cliente').value = orcamento.cliente;
  $('desconto').value = orcamento.descontoPct;
  $('observacoes').value = orcamento.observacoes;
  desenharItens();
  $('retorno-fotos').textContent = '';
  desenharFotos();
}

async function copiar() {
  const campo = $('mensagem');
  let ok = false;
  try {
    await navigator.clipboard.writeText(campo.value);
    ok = true;
  } catch {
    campo.select();
    ok = document.execCommand('copy');
  }
  const salvou = salvarNoHistorico();
  $('acao').textContent = ok ? 'Copiado ✓' : 'Selecione e copie o texto';
  $('retorno').textContent = salvou ? 'Salvo no histórico.' : 'Atenção: não foi possível salvar no histórico.';
}

const ajustes = criarAjustes($('ajustes'), { obterConfig: () => config, salvarConfig });

function baixar(nome, dados) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(dados)], { type: 'application/json' }));
  link.download = nome;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}
const avisarArquivo = (t) => { $('retorno-arquivo').textContent = t; };

$('aba-ajustes').addEventListener('click', () => mostrar('ajustes'));
$('exportar-config').addEventListener('click', () => baixar(`configuracoes-${hoje()}.json`, { tipo: 'configuracoes', config }));
$('exportar-historico').addEventListener('click', () => {
  const lista = lerHistorico();
  if (!lista) return avisarArquivo('Não foi possível ler o histórico.');
  baixar(`historico-${hoje()}.json`, { tipo: 'historico', lista });
});

$('importar').addEventListener('change', async (e) => {
  const arquivo = e.target.files[0];
  e.target.value = '';
  if (!arquivo) return;
  try {
    const dados = JSON.parse(await arquivo.text());
    if (dados.tipo === 'configuracoes') {
      const nova = normalizarConfig(dados.config);
      if (!confirm('Substituir as configurações atuais? O histórico não muda.')) return;
      if (!salvarConfig(nova)) return avisarArquivo('Não coube no navegador.');
      ajustes.descartar();
      ajustes.desenhar();
      avisarArquivo('Configurações importadas.');
    } else if (dados.tipo === 'historico') {
      const atual = lerHistorico();
      if (!atual) return avisarArquivo('Não foi possível ler o histórico atual.');
      const tem = new Set(atual.map((o) => o.id));
      const novos = dados.lista.map(normalizarOrcamento).filter((o) => !tem.has(o.id));
      if (!gravarHistorico([...atual, ...novos])) return avisarArquivo('Não coube no navegador.');
      avisarArquivo(`${novos.length} orçamento(s) acrescentado(s). Nenhum foi apagado.`);
    } else {
      throw new Error('tipo desconhecido');
    }
  } catch {
    avisarArquivo('Esse arquivo não é deste app ou está danificado. Nada mudou.');
  }
});

$('restaurar').addEventListener('click', () => {
  if (!confirm('Voltar nome, cores, preços e regras ao padrão? O histórico não muda.')) return;
  if (!salvarConfig(normalizarConfig(CONFIG_PADRAO))) return avisarArquivo('Não foi possível restaurar.');
  ajustes.descartar();
  ajustes.desenhar();
  avisarArquivo('Padrão restaurado.');
});

$('fotos').addEventListener('change', async (e) => {
  const arquivos = [...e.target.files];
  e.target.value = '';
  const alvo = orcamento;
  alvo.fotos ??= [];
  let aviso = '';
  for (const arquivo of arquivos) {
    if (alvo.fotos.length >= 6) { aviso = 'Limite de 6 fotos.'; break; }
    try {
      const dados = await reduzirImagem(arquivo, 1280, 'image/jpeg');
      const id = `f-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      await guardarFoto(id, dados);
      if (alvo !== orcamento) return;
      alvo.fotos.push(id);
      guardar();
    } catch {
      aviso = 'Uma foto não pôde ser guardada.';
    }
  }
  $('retorno-fotos').textContent = aviso;
  desenharFotos();
});
$('galeria').addEventListener('click', (e) => {
  const i = e.target.dataset.foto;
  if (i === undefined) return;
  orcamento.fotos = orcamento.fotos.filter((_, n) => n !== Number(i));
  guardar();
  desenharFotos();
});
$('proximo').addEventListener('click', () => { if (podeDescartar()) abrir(novoOrcamento()); });

aplicarAparencia();
// Grava os exemplos já na primeira abertura, para mudanças de preço não os alterarem.
if (lerHistorico()) gravarHistorico(lerHistorico());

for (const [id, campo] of [['cliente', 'cliente'], ['desconto', 'descontoPct'], ['observacoes', 'observacoes']]) {
  $(id).addEventListener('input', (e) => { orcamento[campo] = e.target.value; atualizar(); });
}

$('itens').addEventListener('input', (e) => {
  const campo = e.target.dataset.campo;
  if (!campo) return;
  const item = orcamento.itens[e.target.closest('[data-i]').dataset.i];
  item[campo] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
  if (campo === 'servicoId') {
    item.btus = '';
    item.metros = '';
    desenharItens();
  }
  atualizar();
});

$('itens').addEventListener('click', (e) => {
  if (!e.target.matches('[data-remover]')) return;
  orcamento.itens.splice(e.target.closest('[data-i]').dataset.i, 1);
  desenharItens();
  atualizar();
});

$('adicionar').addEventListener('click', () => { orcamento.itens.push(novoItem()); desenharItens(); atualizar(); });
$('voltar').addEventListener('click', () => mostrar('novo'));
$('acao').addEventListener('click', () => (tela === 'novo' ? mostrar('previa') : copiar()));
$('limpar').addEventListener('click', () => {
  if (podeDescartar()) abrir(novoOrcamento());
});

$('aba-novo').addEventListener('click', () => mostrar('novo'));
$('aba-historico').addEventListener('click', () => mostrar('historico'));
$('salvar').addEventListener('click', () => {
  $('retorno').textContent = salvarNoHistorico() ? 'Salvo no histórico.' : 'Não foi possível salvar.';
});
$('precos-atuais').addEventListener('click', () => abrir(usarPrecosAtuais(orcamento, config, hoje())));

$('lista').addEventListener('change', (e) => {
  const lista = lerHistorico();
  if (!lista) return;
  const id = e.target.closest('[data-id]').dataset.id;
  if (!gravarHistorico(mudarStatus(lista, id, e.target.value))) alert('Não foi possível salvar o status.');
  // Se esse orçamento está aberto na tela, o status dele acompanha.
  if (orcamento.id === id) { orcamento.status = e.target.value; guardar(); }
  desenharHistorico();
});

$('lista').addEventListener('click', (e) => {
  const acao = e.target.dataset.acao;
  if (!acao) return;
  const id = e.target.closest('[data-id]').dataset.id;
  const salvo = lerHistorico()?.find((o) => o.id === id);
  if (!salvo) return;
  if (acao === 'apagar') {
    if (!confirm(`Apagar o orçamento de ${salvo.cliente.trim() || 'sem nome'}? Não dá para desfazer.`)) return;
    if (!gravarHistorico(lerHistorico().filter((o) => o.id !== id))) return alert('Não foi possível apagar.');
    if (orcamento.id === id) { orcamento = novoOrcamento(); preencherCampos(); guardar(); }
    faxina();
    return desenharHistorico();
  }
  // Se já está aberto para edição, volta a ele sem perder o que foi digitado.
  if (acao === 'editar' && orcamento.id === id) return mostrar('novo');
  if (!podeDescartar()) return;
  abrir(acao === 'editar' ? structuredClone(salvo) : duplicar(salvo, config, hoje()));
});

preencherCampos();
mostrar('novo');
faxina();
