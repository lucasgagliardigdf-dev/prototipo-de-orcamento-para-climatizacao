import { calcular, fotografarTabela } from './calculo.js';
import { formatarReais, montarMensagem, rotuloTotal, textoTotal, dataValidade } from './mensagem.js';
import { CONFIG_PADRAO, BTUS } from './dados.js';

const config = CONFIG_PADRAO;
const CHAVE = 'orcamento.rascunho.v1';
const $ = (id) => document.getElementById(id);
const escapar = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const hoje = () => {
  const d = new Date();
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
  $('acao').textContent = ok ? 'Copiado ✓' : 'Selecione e copie o texto';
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
  if (!confirm('Apagar o orçamento atual? O histórico ainda não existe nesta etapa.')) return;
  orcamento = novoOrcamento();
  preencherCampos();
  mostrar('novo');
});

preencherCampos();
atualizar();
