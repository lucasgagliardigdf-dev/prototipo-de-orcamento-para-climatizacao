import { calcular, fotografarTabela } from './calculo.js';
import { STATUS, salvar, mudou, mudarStatus, usarPrecosAtuais, duplicar } from './historico.js';
import { orcamentosDeExemplo } from './exemplos.js';
import { formatarReais, montarMensagem, rotuloTotal, textoTotal, dataValidade } from './mensagem.js';
import { CONFIG_PADRAO, BTUS } from './dados.js';

const config = CONFIG_PADRAO;
const CHAVE = 'orcamento.rascunho.v1';
const CHAVE_HISTORICO = 'orcamento.historico.v1';
const $ = (id) => document.getElementById(id);
const escapar = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const hoje = (diasAtras = 0) => {
  const d = new Date();
  d.setDate(d.getDate() - diasAtras);
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const novoItem = () => ({ servicoId: '', quantidade: '1', btus: '', metros: '', acessoDificil: false, ajusteEletrico: false });
const novoOrcamento = () => ({
  cliente: '', itens: [novoItem()], descontoPct: '', observacoes: '', data: hoje(),
  tabela: fotografarTabela(config),
});

let orcamento = carregar();
let tela = 'novo';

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
  const vazio = !orcamento.id && !orcamento.cliente.trim() && orcamento.itens.every((i) => !i.servicoId);
  const salvo = lerHistorico()?.find((o) => o.id === orcamento.id);
  return vazio || !mudou(orcamento, salvo) || confirm('O orçamento na tela tem mudanças não salvas. Descartar?');
}

function abrir(novo) {
  orcamento = novo;
  preencherCampos();
  mostrar('novo');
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
    </div>`;
  }).join('');
}

function desenharItens() {
  const { servicos } = orcamento.tabela;
  $('itens').innerHTML = orcamento.itens.map((item, i) => {
    const s = servicos.find((x) => x.id === item.servicoId);
    const opcoes = (lista, atual) => lista.map(([v, t]) =>
      `<option value="${v}" ${String(v) === String(atual) ? 'selected' : ''}>${escapar(t)}</option>`).join('');
    return `<div class="cartao" data-i="${i}">
      <label>Serviço
        <select data-campo="servicoId">${opcoes([['', 'Escolha…'], ...servicos.map((x) => [x.id, x.nome])], item.servicoId)}</select>
      </label>
      <div class="duas">
        <label>Quantidade
          <input data-campo="quantidade" inputmode="numeric" value="${escapar(item.quantidade)}">
        </label>
        ${s?.porBTU ? `<label>BTUs
          <select data-campo="btus">${opcoes([['', 'Não sei'], ...BTUS.map((b) => [b, b.toLocaleString('pt-BR')])], item.btus)}</select>
        </label>` : ''}
      </div>
      ${s?.usaTubulacao ? `<label>Metros de tubulação (por aparelho)
        <input data-campo="metros" inputmode="decimal" value="${escapar(item.metros)}" placeholder="Deixe vazio se não souber">
      </label>` : ''}
      <label class="opcao"><input type="checkbox" data-campo="acessoDificil" ${item.acessoDificil ? 'checked' : ''}>Acesso difícil</label>
      <label class="opcao"><input type="checkbox" data-campo="ajusteEletrico" ${item.ajusteEletrico ? 'checked' : ''}>Precisa de ajuste elétrico</label>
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
  aviso.textContent = `O desconto máximo é ${orcamento.tabela.regras.descontoMaximoPct}%. Foi aplicado o máximo.`;

  if (tela === 'previa') {
    const linha = (a, b, classe = '') => `<div class="linha"><span>${escapar(a)}</span><span class="${classe}">${escapar(b)}</span></div>`;
    $('previa').innerHTML = `<div class="cartao">
      ${linha('Cliente', orcamento.cliente.trim() || 'não informado')}
      ${r.itens.flat().map((l) => l.valor === null
        ? linha(`${l.descricao} (${l.motivo})`, 'a confirmar', 'pendente')
        : linha(l.descricao, formatarReais(l.valor))).join('')}
      ${r.desconto ? linha(`Desconto (${r.descontoPct.toLocaleString('pt-BR')}%)`, `-${formatarReais(r.desconto)}`) : ''}
      ${linha(rotuloTotal(r), textoTotal(r))}
      ${linha('Válido até', dataValidade(orcamento.data, orcamento.tabela.regras.validadeDias))}
      ${orcamento.observacoes.trim() ? linha('Observações', orcamento.observacoes.trim()) : ''}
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
  document.querySelector('footer').hidden = tela === 'historico';
  $('aba-novo').classList.toggle('ativa', tela !== 'historico');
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

$('empresa').textContent = config.empresa.nome;
$('logo').src = config.empresa.logo;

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
  // Se já está aberto para edição, volta a ele sem perder o que foi digitado.
  if (acao === 'editar' && orcamento.id === id) return mostrar('novo');
  if (!podeDescartar()) return;
  abrir(acao === 'editar' ? structuredClone(salvo) : duplicar(salvo, config, hoje()));
});

preencherCampos();
mostrar('novo');
