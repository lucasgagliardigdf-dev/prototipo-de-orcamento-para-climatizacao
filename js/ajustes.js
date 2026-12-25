// Tela de Configurações.
import { lerValor, idSeguro, normalizarConfig } from './config.js';

const escapar = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const mostrarValor = (v) => (v === null || v === undefined ? '' : String(v).replace('.', ','));

const REGRAS = [
  ['metrosInclusos', 'Metros de tubulação inclusos'],
  ['precoMetroExtra', 'Preço por metro extra (R$)'],
  ['acessoDificilPct', 'Adicional de acesso difícil (%)'],
  ['ajusteEletrico', 'Ajuste elétrico, por aparelho (R$)'],
  ['descontoMaximoPct', 'Desconto máximo (%)'],
  ['validadeDias', 'Validade do orçamento (dias)'],
];

// Reduz a foto antes de guardar, para caber no navegador.
export function reduzirImagem(arquivo, lado = 320, tipo = 'image/png') {
  return new Promise((ok, erro) => {
    const url = URL.createObjectURL(arquivo);
    const img = new Image();
    img.onload = () => {
      const escala = Math.min(1, lado / Math.max(img.width, img.height));
      const tela = document.createElement('canvas');
      tela.width = Math.max(1, Math.round(img.width * escala));
      tela.height = Math.max(1, Math.round(img.height * escala));
      tela.getContext('2d').drawImage(img, 0, 0, tela.width, tela.height);
      URL.revokeObjectURL(url);
      ok(tela.toDataURL(tipo, 0.7));
    };
    img.onerror = () => { URL.revokeObjectURL(url); erro(new Error('imagem inválida')); };
    img.src = url;
  });
}

export function criarAjustes(raiz, { obterConfig, salvarConfig }) {
  let copia = null; // alterações ainda não salvas

  // Na cópia de trabalho, os números ficam como texto, do jeito que foram digitados.
  function novaCopia(config) {
    const c = structuredClone(config);
    for (const [k] of REGRAS) c.regras[k] = mostrarValor(c.regras[k]);
    for (const s of c.servicos) {
      s.preco = mostrarValor(s.preco);
      for (const b of c.btus) s.precos[b] = mostrarValor(s.precos[b]);
    }
    c.btus = c.btus.join(', ');
    return c;
  }

  const listaBtus = () => [...new Set(copia.btus.split(/[,; ]+/).map((t) => Number(t.replace(/\./g, ''))).filter((n) => Number.isInteger(n) && n > 0))].sort((a, b) => a - b);

  const campo = (rotulo, caminho, v, extra = '') =>
    `<label>${escapar(rotulo)}<input data-c="${caminho}" value="${escapar(v)}" ${extra}></label>`;
  const marca = (rotulo, caminho, v) =>
    `<label class="opcao"><input type="checkbox" data-c="${caminho}" ${v ? 'checked' : ''}>${escapar(rotulo)}</label>`;
  const figura = (rotulo, caminho, src) =>
    `<label>${escapar(rotulo)}
      ${src ? `<img class="miniatura" src="${escapar(src)}" alt="">` : ''}
      <input type="file" accept="image/*" data-imagem="${caminho}">
    </label>`;

  function desenhar() {
    copia ??= novaCopia(obterConfig());
    const c = copia;
    const btus = listaBtus();
    raiz.innerHTML = `
      <div class="cartao"><h2>Empresa</h2>
        ${campo('Nome', 'empresa.nome', c.empresa.nome)}
        ${campo('Contato', 'empresa.contato', c.empresa.contato)}
        ${figura('Logo', 'empresa.logo', c.empresa.logo)}
        <div class="duas">
          ${campo('Cor principal', 'cores.principal', c.cores.principal, 'type="color"')}
          ${campo('Cor do topo', 'cores.topo', c.cores.topo, 'type="color"')}
        </div>
        ${marca('Mostrar aviso de demonstração', 'avisoDemonstracao', c.avisoDemonstracao)}
      </div>

      <h2>Serviços e preços</h2>
      <p>Preço vazio aparece como “a confirmar”.</p>
      ${c.servicos.map((s, i) => `<details class="cartao" data-servico="${i}" ${s.aberto ? 'open' : ''}>
        <summary>${escapar(s.nome || 'Serviço sem nome')}</summary>
        ${campo('Nome do serviço', `servicos.${i}.nome`, s.nome)}
        ${marca('Preço muda conforme os BTUs', `servicos.${i}.porBTU`, s.porBTU)}
        ${marca('Usa tubulação', `servicos.${i}.usaTubulacao`, s.usaTubulacao)}
        ${s.porBTU
          ? `<div class="duas">${btus.map((b) => campo(`${b.toLocaleString('pt-BR')} BTUs (R$)`, `servicos.${i}.precos.${b}`, s.precos[b] ?? '', 'inputmode="decimal"')).join('')}</div>`
          : campo('Preço (R$)', `servicos.${i}.preco`, s.preco, 'inputmode="decimal"')}
        ${figura('Ilustração', `servicos.${i}.imagem`, s.imagem)}
        <button type="button" class="link" data-remover="${i}">Remover este serviço</button>
      </details>`).join('')}
      <button type="button" class="secundario" data-acao="novo-servico">+ Novo serviço</button>

      <div class="cartao"><h2>Regras de cálculo</h2>
        ${campo('Faixas de BTUs (separadas por vírgula)', 'btus', c.btus)}
        ${REGRAS.map(([k, r]) => campo(r, `regras.${k}`, c.regras[k], 'inputmode="decimal"')).join('')}
      </div>

      <div class="cartao"><h2>Mensagem do WhatsApp</h2>
        <label>Texto (as palavras entre { } são preenchidas sozinhas)
          <textarea data-c="textoMensagem" rows="10">${escapar(c.textoMensagem)}</textarea>
        </label>
        <small>{saudacao} {empresa} {contato} {itens} {desconto} {total} {validade} {observacoes}</small>
      </div>

      <p class="alerta" role="status" id="retorno-ajustes"></p>
      <button type="button" data-acao="salvar" class="largo">Salvar configurações</button>`;
  }

  function definir(caminho, v) {
    const partes = caminho.split('.');
    const ultimo = partes.pop();
    partes.reduce((o, p) => o[p], copia)[ultimo] = v;
  }

  const avisar = (t) => { raiz.querySelector('#retorno-ajustes').textContent = t; };

  function salvar() {
    const c = structuredClone(copia);
    const erros = [];
    const numero = (texto, nome) => {
      const v = lerValor(texto);
      if (v === undefined) erros.push(nome);
      return v ?? null;
    };
    const btus = listaBtus();
    for (const [k, rotulo] of REGRAS) c.regras[k] = numero(c.regras[k], rotulo);
    for (const s of c.servicos) {
      if (!s.nome.trim()) erros.push('nome de um serviço');
      if (s.porBTU) {
        s.precos = Object.fromEntries(btus.map((b) => [b, numero(s.precos[b], `${s.nome} (${b} BTUs)`)]));
        s.preco = null;
      } else {
        s.preco = numero(s.preco, s.nome);
        s.precos = {};
      }
    }
    c.btus = btus;
    if (erros.length) return avisar(`Não salvei. Confira: ${erros.join(', ')}.`);
    if (!salvarConfig(normalizarConfig(c))) return avisar('Não salvei: o navegador está sem espaço. Use imagens menores.');
    copia = null;
    desenhar();
    avisar('Configurações salvas.');
  }

  raiz.addEventListener('input', (e) => {
    const caminho = e.target.dataset.c;
    if (!caminho) return;
    definir(caminho, e.target.type === 'checkbox' ? e.target.checked : e.target.value);
    avisar('Há alterações não salvas.');
  });

  raiz.addEventListener('change', async (e) => {
    const { imagem, c } = e.target.dataset;
    if (imagem && e.target.files[0]) {
      try {
        definir(imagem, await reduzirImagem(e.target.files[0]));
        desenhar();
        avisar('Há alterações não salvas.');
      } catch {
        avisar('Não consegui ler essa imagem.');
      }
    } else if (c === 'btus' || c?.endsWith('.porBTU')) {
      desenhar();
      avisar('Há alterações não salvas.');
    }
  });

  raiz.addEventListener('toggle', (e) => {
    const i = e.target.dataset?.servico;
    if (i !== undefined && copia?.servicos[i]) copia.servicos[i].aberto = e.target.open;
  }, true);

  raiz.addEventListener('click', (e) => {
    const { acao, remover } = e.target.dataset;
    if (acao === 'salvar') return salvar();
    if (acao === 'novo-servico') {
      copia.servicos.push({ id: idSeguro(`s-${Date.now()}`), nome: '', porBTU: false, usaTubulacao: false, precos: {}, preco: '', imagem: '', aberto: true });
    } else if (remover !== undefined) {
      if (!confirm('Remover este serviço? Orçamentos já salvos não mudam.')) return;
      copia.servicos.splice(remover, 1);
    } else return;
    desenhar();
    avisar('Há alterações não salvas.');
  });

  return { desenhar, descartar: () => { copia = null; } };
}
