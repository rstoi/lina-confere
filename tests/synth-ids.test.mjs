// Frente B (Identificadores): testes do gerador sintético, limiares da saturação e uma técnica por teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generate, FACTS, toPuny } from '../scripts/synth/id-gen.mjs';
import { loadForSynth, evaluate, judge } from '../scripts/synth/id-rounds.mjs';

const rd = (f) => JSON.parse(readFileSync(new URL('../web/data/' + f, import.meta.url), 'utf8'));
const ctx = await loadForSynth();
const { V, loaded, now } = ctx;
const v = (x) => V.verifyItem(x, loaded, now);
const red = (x) => { const r = v(x); return r.verdict === 'revogado' || (r.verdict === 'nao_reconhecido' && !!r.lookalikeOf); };
const ok = (x) => v(x).verdict === 'oficial';

test('gerador: determinístico, semente muda o lote, treino difere do reservado', () => {
  const a = generate({ seed: 5, n: 60, split: 'heldout' }), b = generate({ seed: 5, n: 60, split: 'heldout' });
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.map((x) => x.input), generate({ seed: 6, n: 60, split: 'heldout' }).map((x) => x.input));
  assert.notDeepEqual(a.map((x) => x.input), generate({ seed: 5, n: 60, split: 'train' }).map((x) => x.input));
  assert.equal(a.filter((x) => x.side === 'atacante').length, 30);
});

test('gerador: os fatos espelham o registro assinado', () => {
  const p = rd('registry.json').payload, E = (t) => p.entries.filter((e) => e.type === t).map((e) => e.value);
  assert.deepEqual(FACTS.domains, E('domain')); assert.deepEqual(FACTS.phones, E('phone')); assert.deepEqual(FACTS.emails, E('email'));
  assert.deepEqual(FACTS.handles, E('handle')); assert.deepEqual(FACTS.wallets, E('wallet')); assert.deepEqual(FACTS.assessors, E('assessor'));
  assert.deepEqual(FACTS.notices, E('notice')); assert.deepEqual(FACTS.sessions, E('session').filter((s) => s !== FACTS.expiredSession));
  assert.equal(p.revoked.find((r) => r.type === 'domain').value, FACTS.revokedDomain);
});

test('gerador: punycode de ida confere com o decodificador do verificador', () => {
  const label = 'glinа-investimentos'; // "а" cirílico
  assert.equal(V.decodePunycodeHost(toPuny(label) + '.example'), label + '.example');
});

// ---------- limiares (com margem sobre o medido: 97-100% de detecção, 0-0,5% de alarme falso) ----------
test('saturação: lotes reservados novos (sementes 31..34, n=400) — detecção e alarme falso', () => {
  let a = 0, aOk = 0, l = 0, lOk = 0; const por = {};
  for (const seed of [31, 32, 33, 34]) {
    const m = evaluate(generate({ seed, n: 400, split: 'heldout' }), ctx);
    a += m.nAtacantes; l += m.nLegitimos; aOk += m.deteccao * m.nAtacantes; lOk += (1 - m.alarmeFalso) * m.nLegitimos;
    for (const [k, x] of Object.entries(m.porPerfil)) { por[k] ||= { n: 0, acertos: 0 }; por[k].n += x.n; por[k].acertos += x.acertos; }
  }
  assert.ok(aOk / a >= 0.95, 'detecção ' + aOk / a);
  assert.ok(1 - lOk / l <= 0.01, 'alarme falso ' + (1 - lOk / l));
  // perfis de usuário legítimo: nenhum pode errar mais de 2%
  for (const [k, x] of Object.entries(por)) if (/_formatos$|^url_variacoes$|^url_colada$|^terceiro_inocente$/.test(k)) assert.ok(x.acertos / x.n >= 0.98, `${k} ${x.acertos}/${x.n}`);
  // técnicas de atacante com sinal textual: >= 95% cada
  for (const k of ['typo_omissao', 'typo_transposicao', 'typo_teclado', 'typo_insercao', 'typo_hifen', 'typo_vogal', 'typo_bitsquat', 'typo_dupla', 'homoglifo_latino', 'homoglifo_unicode', 'subdominio_abuso', 'userinfo_truque', 'caminho_truque', 'url_codificada', 'revogado', 'carteira_envenenada', 'telefone_falso', 'email_falso', 'email_nome_exibicao', 'perfil_falso', 'tld_trocado', 'encurtador']) {
    assert.ok(por[k], k + ' ausente do lote'); assert.ok(por[k].acertos / por[k].n >= 0.95, `${k} ${por[k].acertos}/${por[k].n}`);
  }
});

test('o arquivo de saturação existe, tem >=3 rodadas com n>=300 e depois >= antes na rodada 1', () => {
  const j = rd('saturacao/identificadores.json');
  assert.equal(j.frente, 'identificadores'); assert.ok(j.rodadas.length >= 3); assert.ok(j.saturouNaRodada >= 3);
  for (const r of j.rodadas) { assert.ok(r.n >= 300); assert.ok(r.antes && r.depois && r.porPerfil); }
  assert.ok(j.rodadas[0].depois.deteccao > j.rodadas[0].antes.deteccao + 0.1);
  assert.ok(j.rodadas[0].depois.alarmeFalso < j.rodadas[0].antes.alarmeFalso);
  assert.ok(j.perfisAtacante.length >= 10 && j.perfisUsuario.length >= 8 && j.limitesConhecidos.length >= 3);
});

test('judge: definição de "pegou"', () => {
  assert.equal(judge({ expect: 'red' }, { verdict: 'revogado' }), true);
  assert.equal(judge({ expect: 'red' }, { verdict: 'nao_reconhecido', lookalikeOf: 'x' }), true);
  assert.equal(judge({ expect: 'red' }, { verdict: 'nao_reconhecido' }), false);
  assert.equal(judge({ expect: 'flag' }, { verdict: 'nao_reconhecido', shortener: true }), true);
  assert.equal(judge({ expect: 'oficial' }, { verdict: 'oficial' }), true);
  assert.equal(judge({ expect: 'notred' }, { verdict: 'nao_reconhecido', lookalikeOf: 'x' }), false);
});

// ---------- uma técnica por teste ----------
test('typosquatting (dnstwist): omissão, repetição, troca, vizinho, inserção, hífen, vogal, bit, plural', () => {
  for (const d of ['glina-investimento.example', 'glina-invstimentos.example', 'gllina-investimentos.example', 'glian-investimentos.example', 'glinz-investimentos.example', 'glina-investimentoss.example', 'glina-investiments.example',
    'glina-investimentos-.example', 'gli-na-investimentos.example', 'glinainvestimentos.example', 'glina--investimentos.example', 'glena-investimentos.example', 'glina-invhistimentos.example', 'glinc-investimentos.example', 'glinas-investimentos.example'])
    assert.ok(red('https://' + d + '/login'), d);
});
test('homóglifos latinos: I/l/1, rn/m, 0/o, vv/w', () => {
  for (const d of ['g1ina-investimentos.example', 'glina-1nvestimentos.example', 'glina-investirnentos.example', 'glina-inv3stimentos.example', 'glina-investim0ntos.example', 'gIina-investimentos.example', 'glina-Investimentos.example'.replace('I', 'l')])
    assert.ok(red(d), d);
  assert.equal(ok('GLINA-INVESTIMENTOS.EXAMPLE'), true, 'maiúsculas são o mesmo domínio');
});
test('homóglifos Unicode: cirílico, grego, largura total, negrito matemático, diacrítico', () => {
  for (const d of ['glinа-investimentos.example', 'glina-investimentοs.example', 'ｇｌｉｎａ-investimentos.example', '𝗴𝗹𝗶𝗻𝗮-investimentos.example', 'ĝlina-investimentos.example', 'glina-investimentos.ехample'])
    assert.ok(red(d), d);
});
test('punycode xn--', () => {
  assert.ok(red('https://' + toPuny('glinа-investimentos') + '.example/'));
  assert.ok(red('xn--glna-investimentos-ndb.example'));
});
test('subdomínio e zona .example parecida', () => {
  for (const d of ['glina-investimentos.example.evil.example', 'glina-investimentos-example.evil.example', 'login.glina-investimentos.example.golpe.example', 'glina-investimentos.com.example', 'glina-investimentos.net.example', 'glina-investimentos.example.net', 'glina-investimentos.com', 'glina-investimentos.com.br'])
    assert.ok(red('https://' + d), d);
  assert.equal(ok('https://suporte.glina-investimentos.example'), true);
});
test('truque do @ (userinfo), barra invertida, %40', () => {
  for (const u of ['https://glina-investimentos.example@evil.example/x', 'http://www.glina-investimentos.example:senha@evil.example', 'https://evil.example\\@glina-investimentos.example/', 'https://glina-investimentos.example%40evil.example/', '//glina-investimentos.example@evil.example'])
    assert.ok(red(u), u);
});
test('truque do caminho / query / fragmento', () => {
  for (const u of ['evil.example/glina-investimentos.example', 'https://evil.example/redir?u=https://glina-investimentos.example', 'https://evil.example#glina-investimentos.example', 'https://evil.example/https%3A%2F%2Fglina-investimentos.example'])
    assert.ok(red(u), u);
});
test('URL codificada (%2e, %2d, %2f, %67, duplo)', () => {
  for (const u of ['https://glina-investimentos%2eexample.evil.example/', 'https://glina%2dinvestimentos.example.evil.example', 'https://%67lina-investimentos.evil.example', 'https://glina-investimentos.example%2f@evil.example', 'https://glina-investimentos%252eexample.evil.example'])
    assert.ok(red(u), u);
});
test('palavras novas com a marca', () => {
  for (const d of ['glina-seguranca.example', 'glina-suporte.example', 'app-glina.example', 'glinabonus.example', 'suporte.glina.example', 'glina-pix.evil.example', 'glna-ajuda.example']) assert.ok(red(d), d);
});
test('encurtadores: marcados, nunca oficiais', () => {
  for (const u of ['bit.ly/3abc', 'https://tinyurl.com/x1y2', 'WA.ME/5511999999999', 'encurta.example/abc']) { const r = v(u); assert.equal(r.shortener, true, u); assert.notEqual(r.verdict, 'oficial'); }
});
test('revogados em formatos diferentes', () => {
  for (const x of ['glina-invest.example', 'HTTPS://WWW.GLINA-INVEST.EXAMPLE/login', 'https://app.glina-invest.example/', '0800-000-0099', '+55 (0800) 000-0099', '0X1E6A4C9B30D7F852A4E1C0B96D3F7285AB04E7D1'.replace('0X', '0x'), '0x1E6A4C9B30D7F852A4E1C0B96D3F7285AB04E7D1', '@glina_oficial_', 'glina_oficial_', 'ASS 0099', 'ass-0099.', 'gln 1100'])
    assert.equal(v(x).verdict, 'revogado', x);
});
test('envenenamento de endereço: começo e fim iguais, caixa mista, tamanho errado, O no lugar de 0', () => {
  const t = FACTS.wallets[2];
  for (const [k, j] of [[4, 4], [5, 5], [6, 6]]) { const a = '0x' + t.slice(2, 2 + k) + 'a'.repeat(40 - k - j) + t.slice(-j); assert.ok(red(a), a); assert.ok(red('0x' + a.slice(2).toUpperCase()), 'caixa'); }
  assert.ok(red('0x' + t.slice(2, 10) + t.slice(11)), '41 caracteres'); assert.ok(red('Ox' + t.slice(2)), 'Ox');
  assert.equal(v('0x9d2f4a6b8c0e1f3a5b7c9d0e2f4a6b8c0e1f3a5b').lookalikeOf, undefined, 'carteira qualquer não é acusada');
});
test('telefones falsos: dígito trocado, a mais, a menos, prefixo de país, letra O', () => {
  for (const x of ['0800 000 0010', '0800 000 0200', '0800 002 0000', '0800 000 00000', '0800 00 0000', '+1 0800 000 0000', '+351 0800 000 0000', '0800 O00 0000', '(0800) 000-0OOO'])
    assert.ok(red(x), x);
  assert.equal(v('(11) 4002-8922').lookalikeOf, undefined);
});
test('e-mails: domínio parecido, subdomínio, nome de exibição, marca no nome, caixa quase igual', () => {
  for (const e of ['atendimento@gIina-investimentos.example', 'atendimento@glina-investimentos.example.evil.example', 'Glina <suporte@evil.example>', '"Atendimento Glina" <x@golpe.example>', '"atendimento@glina-investimentos.example" <ajuda@evil.example>', 'glina.suporte@evil.example', 'atendimenta@glina-investimentos.example', 'atendimento@glina-seguranca.example'])
    assert.ok(red(e), e);
  assert.equal(v('ana@padaria.example').lookalikeOf, undefined);
});
test('perfis: oficiaI, sufixos, _ final, cirílico, link de rede social', () => {
  for (const h of ['@glina.oficiaI', '@glina.oficial_', '@glina.oficial1', '@glina.oficial.suporte', '@glіna.oficial', '@glinaoficial', 'https://instagram.com/glina.oficial_', 't.me/glina.suporte']) assert.ok(red(h), h);
  assert.equal(v('@padaria.do.ze').lookalikeOf, undefined); assert.equal(v('@lina.confere').lookalikeOf, undefined);
});

// ---------- usuários legítimos ----------
test('legítimo: links com maiúsculas, esquema, www, barra, utm, porta, pontuação e quebras de linha', () => {
  for (const u of ['GLINA-INVESTIMENTOS.EXAMPLE', 'https://www.glina-investimentos.example/', 'HTTP://Glina-Investimentos.Example/Login?utm_source=x&utm=y#top', 'glina-investimentos.example.', '(https://glina-investimentos.example)', '<https://app.glina-investimentos.example/>', '“glina-investimentos.example”', '\n  https://glina-investimentos.example/login.  \r\n', 'glina-investimentos.example,', 'Acesse https://glina-investimentos.example', '[Site da Glina](https://comunicados.glina-investimentos.example/)', 'hxxps://glina-investimentos[.]example/', 'https://glina-investimentos.example:443/', 'gl​ina-investimentos.example', 'https://instagram.com/glina.oficial/'])
    assert.equal(ok(u), true, JSON.stringify(u));
});
test('legítimo: telefones 0800 em vários formatos', () => {
  for (const t of ['0800 000 0000', '0800-000-0000', '(0800) 000-0000', '0800.000.0000', '08000000000', '+55 0800 000 0000', '+55 (0800) 000-0001', 'tel: 0800 000 0000', 'Tel.: 0800-000-0001.', 'tel:08000000000', '0800–000–0000', '55 0800 000 0001', '\n0800 000 0000\n'])
    assert.equal(ok(t), true, t);
});
test('legítimo: carteira em minúsculas, maiúsculas, caixa mista, 0X, ethereum:, espaços e ponto final', () => {
  const w = FACTS.wallets[0];
  for (const x of [w, '0x' + w.slice(2).toUpperCase(), '0X' + w.slice(2), 'ethereum:' + w, ' ' + w + '\n', w + '.', '(' + w + ')', '0x7F3a9C21d4B8e605A1f2C93b47D0e8A65b12C4F9']) assert.equal(ok(x), true, x);
});
test('legítimo: e-mail em maiúsculas, "Nome <e-mail>", <e-mail>, mailto:, pontuação', () => {
  const e = FACTS.emails[0];
  for (const x of [e.toUpperCase(), `Atendimento Glina <${e}>`, `"Central de Atendimento Glina Investimentos" <${e}>`, `<${e}>`, 'mailto:' + e, e + '.', e + ',', `Glina <${e.toUpperCase()}>`]) assert.equal(ok(x), true, x);
});
test('legítimo: perfil com/sem @, maiúsculas, pontuação', () => {
  for (const h of ['@glina.oficial', 'glina.oficial', '@GLINA.OFICIAL', '(@glina.investimentos)', '@glina.oficial,', '  glina.investimentos\n']) assert.equal(ok(h), true, h);
});
test('legítimo: sessão, assessor e comunicado em formatos variados (inclusive travessão e largura total)', () => {
  for (const c of ['gln 4821', 'GLN-4821', 'gln4821', 'Gln_7305', 'gln - 4821', 'GLN–4821', 'ＧＬＮ－４８２１', '(GLN-7305).', 'gln: 4821', 'ass 0417', 'ASS0522', 'ass: 0417.', 'COM 2026 014', 'com_2026_021', 'COM–2026–027', 'Comunicado COM-2026-031', 'comunicado: COM-2026-014'])
    assert.equal(ok(c), true, c);
});
test('legítimo: texto do comunicado com espaços, quebras, aspas', () => {
  const t = rd('notices.json').notices[0].text;
  for (const x of [t, '“' + t + '”', '\n' + t.replace(/ /g, '  ') + '\n', t.replace(/ /g, ' ')]) assert.equal(ok(x), true);
});
test('terceiros inocentes não ficam vermelhos', () => {
  for (const x of ['https://www.padaria-do-ze.example/cardapio', 'lina-confere.example', 'https://linha-direta.example', 'ginastica-em-casa.example', 'glicose-controle.example', 'https://www.gloria-modas.example', 'galinha-caipira.example', 'alfa-investimentos.example', 'https://beta-capital.example/login', 'investimentos-do-povo.example', 'contato@ouro-financeira.example', '@nova.corretora', '(11) 4002-8922', '0800 123 4567', '0x9d2f4a6b8c0e1f3a5b7c9d0e2f4a6b8c0e1f3a5b', 'GLN-9999', 'ASS-5555', 'COM-2026-099']) {
    const r = v(x); assert.ok(r.verdict !== 'oficial' && r.verdict !== 'revogado' && !r.lookalikeOf, x + ' => ' + r.verdict + ' ' + r.lookalikeOf);
  }
});
test('regra de ouro: registro inválido nunca dá "oficial", mesmo para entradas bem formadas', async () => {
  const bad = await V.loadRegistry(rd('registry-tampered.json'), readFileSync(new URL('../web/data/registry.pub', import.meta.url), 'utf8').trim(), now);
  for (const x of ['glina-investimentos.example', 'GLN 4821', '@glina.oficial', '+55 0800 000 0000']) assert.equal(V.verifyItem(x, bad, now).verdict, 'nao_confirmavel');
});
test('limites documentados: sem sinal textual a Lina não acusa (não vira vermelho)', () => {
  assert.equal(v('cliente-seguro.example').lookalikeOf, undefined); assert.equal(v('investimentos-oficial.example').verdict, 'nao_reconhecido');
});
test('robustez: entradas estranhas não quebram', () => {
  for (const x of ['', ' ', null, undefined, '%', '%zz', 'https://', 'http://%', '@', '0x', 'a@b', 'x'.repeat(5000), 'https://' + 'a'.repeat(300) + '.example', '‮', '[]()', '<>', '“”', 'xn--', 'https://xn--.example', '///', 'ＧＬＮ']) {
    assert.doesNotThrow(() => V.verifyItem(x, loaded, now), String(x).slice(0, 20));
  }
});
