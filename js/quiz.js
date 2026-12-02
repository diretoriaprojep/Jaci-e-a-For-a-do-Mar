'use strict';
/* =========================================================
   quiz.js — perguntas, cards de curiosidade e explicações.
   TODO o conteúdo educativo vem da "Base de fatos" do projeto.
   ========================================================= */

// ---------- Cards de curiosidade (vão para o Álbum) ----------
const CARDS = [
  { id: 'mare_br',    fase: 1, title: 'Marés gigantes no Norte',
    text: 'No Brasil, as maiores amplitudes de maré estão no Amapá, Pará e Maranhão, com variações de 6 a 10 metros. O potencial maremotriz do Maranhão foi estimado em 22 TWh por ano.' },
  { id: 'bacanga',    fase: 1, title: 'O sonho do Bacanga',
    text: 'O estuário do Bacanga, em São Luís, é um dos destaques do potencial de marés do Brasil — e já houve um projeto conceitual de usina ali em 1970.' },
  { id: 'previsivel', fase: 1, title: 'A maré não falta ao compromisso',
    text: 'A maré é previsível com décadas de antecedência, e as ondas mantêm energia à noite e no inverno. Isso complementa a intermitência da energia solar e da eólica.' },
  { id: 'usinas',     fase: 1, title: 'Usinas de maré pelo mundo',
    text: 'A usina de La Rance (França) opera desde 1966, com 240 MW. A usina de Sihwa Lake (Coreia do Sul, 254 MW) é a maior em operação.' },
  { id: 'pecem',      fase: 2, title: 'Ondas no Ceará',
    text: 'Referência do Ceará: houve um projeto-piloto de energia das ondas no porto do Pecém.' },
  { id: 'desafios',   fase: 2, title: 'Os vilões da vida real',
    text: 'Desafios reais do setor: corrosão e tempestades, custo alto, licenciamento longo e fragmentado, falta de dados para escolher locais e preocupação com impactos na fauna marinha.' },
  { id: 'emec',       fase: 2, title: 'Boias mais duronas',
    text: 'Um centro de testes da Escócia (EMEC) relata que unidades de ondas de nova geração aguentam até 5 anos sem manutenção pesada.' },
  { id: 'geo',        fase: 3, title: 'Calor que não dorme',
    text: 'A geotermia usa o calor do interior da Terra, opera 24 horas e independe do clima, mas só é viável onde há atividade geotérmica (ex.: Islândia).' },
  { id: 'hidro',      fase: 3, title: 'Fontes no fundo do mar',
    text: 'Existem fontes hidrotermais no fundo do mar, perto das dorsais oceânicas, com ecossistemas sensíveis. O potencial geotérmico do Brasil é baixo.' },
  { id: 'pequeno',    fase: 3, title: 'Pequeno, mas promissor',
    text: 'A energia das marés e ondas é o menor setor renovável do mundo: cerca de 513 MW de capacidade global operacional em 2024.' },
  { id: 'fossil',     fase: 4, title: 'Refém do combustível',
    text: 'A dependência de combustível fóssil deixa as cidades vulneráveis a crises de preço e de abastecimento.' },
  { id: 'meta',       fase: 4, title: 'Meta para 2050',
    text: 'A meta da IEA-OES é sair de cerca de 1 GW hoje para 300 GW de energia oceânica em 2050.' },
  // --- Cards das missões especiais ---
  { id: 'lua_jaci',   fase: 1, title: 'Missão 1 · Jaci, a Lua dos tupis',
    text: 'Na mitologia tupi, Jaci é a Lua (e Guaraci é o Sol). O herói do jogo leva o nome dela — e é a atração da Lua que puxa as marés que movem as turbinas.' },
  { id: 'boto_lenda', fase: 1, title: 'Missão 2 · A lenda do Boto',
    text: 'No folclore da Amazônia, o boto-cor-de-rosa vira um rapaz elegante, de roupa clara e chapéu, que aparece nas festas para dançar e encantar. Na vida real, o boto é um golfinho de rio.' },
  { id: 'mangue',     fase: 1, title: 'Missão 3 · Manguezal: escudo da costa',
    text: 'Áreas verdes como o manguezal protegem o litoral: as raízes seguram o solo contra a erosão e diminuem a força das águas. O mangue também é berçário de peixes, caranguejos e aves.' },
  { id: 'ods7',       fase: 1, title: 'Missão 5 · ODS 7: Energia limpa e acessível',
    text: 'A ODS 7 é um dos 17 Objetivos de Desenvolvimento Sustentável da ONU: assegurar a todos o acesso confiável, sustentável, moderno e a preço acessível à energia até 2030. Cada pedaço da cidade que Jaci religa com a força do mar é um passo nessa direção.' }
];
function cardById(id) { return CARDS.find(c => c.id === id); }

// ---------- Quiz final de cada fase (q = pergunta, o = opções, c = certa, e = explicação) ----------
const QUIZ = [
  [ // Fase 1 — maremotriz
    { q: 'Como funciona uma usina de maré de barragem?',
      o: ['Queimando algas para aquecer a água', 'A diferença de altura entre a maré alta e a baixa move a água por comportas e gira turbinas', 'Com painéis solares boiando no mar'],
      c: 1, e: 'Na usina de barragem, a diferença de altura entre maré alta e baixa empurra a água pelas comportas, e esse fluxo gira as turbinas.' },
    { q: 'Onde estão as maiores amplitudes de maré do Brasil?',
      o: ['Amapá, Pará e Maranhão', 'Rio Grande do Sul e Santa Catarina', 'Em nenhum lugar: o Brasil não tem maré'],
      c: 0, e: 'As maiores amplitudes de maré do Brasil estão no Amapá, no Pará e no Maranhão.' },
    { q: 'Por que a maré é uma boa parceira da energia solar e da eólica?',
      o: ['Porque muda de forma aleatória', 'Porque só funciona ao meio-dia', 'Porque é previsível com décadas de antecedência'],
      c: 2, e: 'A maré é previsível com décadas de antecedência, o que ajuda a complementar a intermitência da solar e da eólica.' }
  ],
  [ // Fase 2 — ondamotriz
    { q: 'O que um conversor de ondas transforma em eletricidade?',
      o: ['O sal da água do mar', 'O sobe e desce das ondas', 'A cor azul do oceano'],
      c: 1, e: 'Conversores como boias e colunas de água oscilante transformam o sobe e desce das ondas em eletricidade.' },
    { q: 'Qual destes é um desafio REAL da energia das ondas?',
      o: ['Corrosão e tempestades', 'Ondas que param à noite', 'Falta de água no mar'],
      c: 0, e: 'Corrosão e tempestades, custo alto, licenciamento longo e preocupação com a fauna estão entre os desafios reais. E as ondas mantêm energia à noite!' },
    { q: 'Onde houve um projeto-piloto de energia das ondas no Ceará?',
      o: ['No porto do Pecém', 'No estuário do Bacanga', 'Na Islândia'],
      c: 0, e: 'O Ceará teve um projeto-piloto de ondas no porto do Pecém.' }
  ],
  [ // Fase 3 — geotermia submarina
    { q: 'De onde vem a energia geotérmica?',
      o: ['Do calor do interior da Terra', 'Do vento nas montanhas', 'Da luz da Lua'],
      c: 0, e: 'A geotermia usa o calor do interior da Terra.' },
    { q: 'A geotermia depende do clima?',
      o: ['Sim, só funciona com sol', 'Não: opera 24 horas e independe do clima', 'Sim, só funciona com vento'],
      c: 1, e: 'A geotermia opera 24 horas por dia e independe do clima.' },
    { q: 'Como é o potencial geotérmico do Brasil?',
      o: ['O maior do mundo', 'Infinito', 'Baixo'],
      c: 2, e: 'O potencial geotérmico do Brasil é baixo: a geotermia só é viável onde há atividade geotérmica, como na Islândia.' }
  ],
  [ // Fase 4 — revisão final
    { q: 'Qual é a meta da IEA-OES para a energia oceânica em 2050?',
      o: ['300 GW', '3 MW', 'Desligar tudo'],
      c: 0, e: 'A meta da IEA-OES é sair de cerca de 1 GW hoje para 300 GW de energia oceânica em 2050.' },
    { q: 'Em 2024, a capacidade global operacional de marés e ondas era de cerca de...',
      o: ['513 GW', '513 MW', '5 TW'],
      c: 1, e: 'Cerca de 513 MW — é o menor setor renovável do mundo. Espaço para crescer não falta!' },
    { q: 'Por que depender de combustível fóssil é arriscado para uma cidade?',
      o: ['Porque deixa a cidade vulnerável a crises de preço e de abastecimento', 'Porque o petróleo é previsível com décadas de antecedência', 'Não há risco nenhum'],
      c: 0, e: 'A dependência de combustível fóssil deixa as cidades vulneráveis a crises de preço e de abastecimento.' }
  ]
];

// ---------- Perguntas do chefão (uma lista por braço) ----------
const BOSS_Q = {
  maremotriz: [
    { q: 'A maré é previsível?', o: ['Sim, com décadas de antecedência', 'Não, é totalmente aleatória', 'Só na lua cheia'], c: 0,
      e: 'A maré é previsível com décadas de antecedência.' },
    { q: 'Potencial maremotriz estimado do Maranhão:', o: ['2 kWh por ano', '22 TWh por ano', 'Zero'], c: 1,
      e: 'O potencial maremotriz do Maranhão foi estimado em 22 TWh por ano.' },
    { q: 'Em que ano houve um projeto conceitual de usina no Bacanga?', o: ['1500', '2020', '1970'], c: 2,
      e: 'Já houve um projeto conceitual de usina no estuário do Bacanga em 1970.' },
    { q: 'O que move a usina de maré de barragem?', o: ['A diferença de altura entre as marés', 'O vento', 'O calor da Terra'], c: 0,
      e: 'A diferença de altura entre maré alta e baixa move a água pelas comportas e gira as turbinas.' }
  ],
  ondamotriz: [
    { q: 'As ondas mantêm energia...', o: ['Só ao meio-dia', 'À noite e no inverno', 'Só no verão'], c: 1,
      e: 'As ondas mantêm energia à noite e no inverno.' },
    { q: 'Onde foi o projeto-piloto de ondas no Ceará?', o: ['Porto do Pecém', 'Ilha de Marajó', 'São Luís'], c: 0,
      e: 'Houve um projeto-piloto de ondas no porto do Pecém, no Ceará.' },
    { q: 'Inimigos reais dos equipamentos de ondas:', o: ['Peixes famintos', 'Falta de sal', 'Corrosão e tempestades'], c: 2,
      e: 'Corrosão e tempestades estão entre os desafios reais do setor.' },
    { q: 'Unidades de nova geração (EMEC) aguentam:', o: ['Até 5 anos sem manutenção pesada', 'Até 5 horas', '500 anos'], c: 0,
      e: 'O EMEC relata até 5 anos sem manutenção pesada.' }
  ],
  geotermia: [
    { q: 'A geotermia funciona...', o: ['Só com sol', '24 horas, independe do clima', 'Só com vento forte'], c: 1,
      e: 'A geotermia opera 24 horas e independe do clima.' },
    { q: 'Exemplo de país com atividade geotérmica:', o: ['Islândia', 'Nenhum', 'Todos, igualmente'], c: 0,
      e: 'A Islândia é um exemplo de lugar com atividade geotérmica.' },
    { q: 'O potencial geotérmico do Brasil é:', o: ['Gigantesco', 'Baixo', 'O maior do planeta'], c: 1,
      e: 'O potencial geotérmico do Brasil é baixo.' },
    { q: 'Fontes hidrotermais ficam perto de:', o: ['Dorsais oceânicas', 'Lagoas de água doce', 'Desertos'], c: 0,
      e: 'Elas ficam perto das dorsais oceânicas, com ecossistemas sensíveis.' }
  ]
};

// ---------- Resumo final: o que o jogador aprendeu ----------
const SUMMARY = [
  'Maré é previsível com décadas de antecedência; ondas têm energia à noite e no inverno — ótimas parceiras da solar e da eólica.',
  'Usina de barragem: a diferença de altura entre as marés move a água por comportas e gira turbinas.',
  'Amapá, Pará e Maranhão têm marés de 6 a 10 metros; o Bacanga, em São Luís, é um dos destaques.',
  'Boias e colunas de água oscilante transformam o sobe e desce das ondas em eletricidade (o Pecém teve um projeto-piloto).',
  'Geotermia usa o calor da Terra, funciona 24 horas, mas só é viável onde há atividade geotérmica; no Brasil o potencial é baixo.',
  'Desafios reais: corrosão, tempestades, custo alto, licenciamento longo, falta de dados e cuidado com a fauna marinha.',
  'Marés e ondas são o menor setor renovável (cerca de 513 MW em 2024), e a meta da IEA-OES é chegar a 300 GW em 2050.',
  'Na mitologia tupi, Jaci é a Lua; e no folclore amazônico, o boto-cor-de-rosa vira um rapaz encantador nas festas.',
  'O manguezal é uma área verde que protege a costa contra a erosão e serve de berçário para a vida marinha.',
  'A ODS 7 da ONU busca energia limpa, confiável e acessível para todos — exatamente o que São Luís ganhou com a força do mar.'
];

const PRAISE = ['Mandou bem!', 'Cérebro de maré cheia!', 'O Prof. Bacanga aprova!', 'Isso que é energia limpa de raciocínio!'];

// ---------- Fluxo do quiz (telas em HTML sobre o canvas) ----------
const Quiz = {
  run(levelIdx, done) {
    const qs = QUIZ[levelIdx];
    let i = 0, right = 0;
    const L = 'ABCD';

    const showQ = () => {
      const q = qs[i];
      UI.show(`
        <div class="qhead"><span class="npc-tag">Prof. Bacanga</span> Quiz da fase · pergunta ${i + 1} de ${qs.length}</div>
        <h2 class="q">${esc(q.q)}</h2>
        <div class="opts">${q.o.map((o, k) => `<button class="btn opt" data-k="${k}"><b>${L[k]})</b> ${esc(o)}</button>`).join('')}</div>
        <div id="qfb"></div>`, 'quiz');
      UI.el.querySelectorAll('.opt').forEach(b => b.addEventListener('click', () => answer(+b.dataset.k)));
    };

    const answer = (k) => {
      const q = qs[i];
      const btns = [...UI.el.querySelectorAll('.opt')];
      btns.forEach(b => (b.disabled = true));
      G.quizTotal++;
      let html;
      if (k === q.c) {
        G.quizCorrect++; right++; G.coins += 3;
        Sfx.play('correct');
        btns[k].classList.add('ok');
        html = `<p class="ok-t">✔ ${esc(pick(PRAISE))} (+3 moedas)</p><p>${esc(q.e)}</p>`;
      } else {
        Sfx.play('wrong');
        btns[k].classList.add('bad');
        btns[q.c].classList.add('ok');
        html = `<p class="bad-t">✘ Quase! A resposta certa é a ${L[q.c]}.</p><p>${esc(q.e)}</p>`;
      }
      html += `<button class="btn primary" id="qnext">${i < qs.length - 1 ? 'Próxima pergunta' : 'Ver resultado'}</button>`;
      const fb = document.getElementById('qfb');
      fb.innerHTML = html;
      const nb = document.getElementById('qnext');
      nb.focus();
      nb.addEventListener('click', () => {
        Sfx.play('click');
        i++;
        if (i < qs.length) showQ();
        else showEnd();
      });
    };

    const showEnd = () => {
      UI.show(`
        <h2>Resultado do quiz</h2>
        <p class="big-num">${right} / ${qs.length}</p>
        <p>${right === qs.length ? 'Gabaritou! A cidade agradece.' : right >= qs.length / 2 ? 'Bom trabalho! Revise os cards no Álbum para gabaritar.' : 'Tudo bem errar: é assim que se aprende. Os cards do Álbum ajudam!'}</p>
        <div class="btns"><button class="btn primary" id="qdone">Continuar</button></div>`);
      UI.on('qdone', done);
    };

    showQ();
  }
};
