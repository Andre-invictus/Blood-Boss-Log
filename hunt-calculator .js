/*!
 * Hunter · Calculadora de Hunt (módulo do site)
 * - Container próprio #hc, ids com prefixo "hc-", CSS 100% escopado em #hc
 * - Dados salvos só no navegador: localStorage "hunter-hunt-calc-v1" (sem Supabase)
 * - Núcleo de cálculo (Core), teto, multiplicadores e bônus das quests idênticos à v4 aprovada
 * - Idiomas: pt-BR, en, es, zh-CN, vi
 * API: window.HunterHuntCalc.mount(elemento) · .setLang("en") · .tabLabel("es")
 */
(function(){
  "use strict";
  if (typeof window !== "undefined" && window.HunterHuntCalc) return;

  // ======================= NÚCLEO (não alterar) =======================
  var CAP = 65000;
  var STATS = [
    {id:"damage",   name:"Dano",        mult:120, cap:true},
    {id:"defense",  name:"Defesa",      mult:150, cap:true},
    {id:"hp",       name:"Vida",        mult:600, cap:true},
    {id:"mana",     name:"Mana",        mult:600, cap:true},
    {id:"wizardry", name:"Magia",       mult:200, cap:true},
    {id:"recovery", name:"Recuperação", mult:0.3, cap:false},
    {id:"critical", name:"Dano Crit",   mult:0.6, cap:false},
    {id:"excellent",name:"Dano Exc",    mult:0.6, cap:false}
  ];
  var QUESTS = {
    damage:   {damage:21200,defense:2100,hp:11850,mana:0,wizardry:0,recovery:0,critical:3,excellent:3},
    wizardry: {damage:0,defense:2100,hp:10850,mana:5500,wizardry:14000,recovery:0,critical:2,excellent:11},
    tank:     {damage:0,defense:11375,hp:27750,mana:6000,wizardry:0,recovery:0,critical:7,excellent:3}
  };
  var QNAMES = {damage:"Damage", wizardry:"Wizardry", tank:"Tank", custom:"Personalizada"};
  function byId(id){ for(var i=0;i<STATS.length;i++) if(STATS[i].id===id) return STATS[i]; return null; }
  function zeroMap(){ var o={}; STATS.forEach(function(s){o[s.id]=0;}); return o; }
  // ---------- núcleo de cálculo (puro) ----------
  var Core = {
    roundStep: function(v, step){ var f=Math.round(1/step); return Math.round(v*f)/f; },
    ceilStep: function(v, step){ var f=Math.round(1/step); return Math.ceil(v*f - 1e-9)/f; },
    floorStep: function(v, step){ var f=Math.round(1/step); return Math.floor(v*f + 1e-9)/f; },
    raw: function(s, level, pct){ return level * (pct/100) * s.mult; },
    room: function(s, quest){ return Math.max(0, CAP - (quest[s.id]||0)); },
    value: function(s, level, pct, quest){
      var raw = Core.raw(s, level, pct), q = quest[s.id]||0;
      if(!s.cap) return {hunt:raw, total:raw+q, raw:raw};
      var room = Core.room(s, quest), hunt = Math.min(raw, room);
      return {hunt:hunt, total:hunt+q, raw:raw, room:room};
    },
    needPct: function(s, level, quest, step){
      if(!s.cap) return null;
      var room = Core.room(s, quest);
      if(room<=0) return 0;
      if(level<=0) return Infinity;
      return Core.ceilStep(room/(s.mult*level)*100, step);
    },
    minLevel: function(s, quest){ return s.cap ? Math.ceil(Core.room(s, quest)/s.mult) : null; },
    comboLevel: function(ids, quest){
      var sum=0; ids.forEach(function(id){ var s=byId(id); sum += Core.room(s, quest)/s.mult; });
      return Math.ceil(sum - 1e-9);
    },
    optimize: function(want, dest, level, quest, step){
      var p = zeroMap(), used = 0;
      want.forEach(function(id){ var n = Core.needPct(byId(id), level, quest, step); p[id]=n; used += n; });
      used = Core.roundStep(used, step);
      if(used > 100 + 1e-9) return {ok:false, need:used};
      var left = Core.roundStep(100-used, step);
      var targets = dest.filter(function(id){ return want.indexOf(id)<0; });
      if(!targets.length && dest.length) targets = dest.slice();
      if(targets.length){
        var each = Core.floorStep(left/targets.length, step), given=0;
        targets.forEach(function(id,i){
          var add = (i===targets.length-1) ? Core.roundStep(left-given, step) : each;
          p[id] = Core.roundStep(p[id]+add, step); given = Core.roundStep(given+add, step);
        });
        left = 0;
      }
      return {ok:true, pct:p, left:left, used:used};
    }
  };
  if(typeof window!=="undefined") window.HuntCore = Core;
  if(typeof document==="undefined") { if(typeof module!=="undefined") module.exports={Core:Core,STATS:STATS,QUESTS:QUESTS}; return; }
  // ===================== FIM DO NÚCLEO =====================

  // ======================= TRADUÇÕES =======================
  var I18N = {
    "pt-BR": {
      tab:"Calculadora de Hunt", eyebrow:"Hunter · MegaMU", title:"Calculadora de Hunt",
      lede:"Distribua os 100% do hunt, veja o que está passando do teto e deixe a calculadora montar a build ideal pra você.",
      level:"Nível de hunt", quest:"Item quest", precision:"Precisão da %", step01:"0,1% (igual ao jogo)", step001:"0,01%",
      distribution:"Distribuição", meterAria:"Porcentagem distribuída",
      scale:"Ajustar a 100%", scaleTitle:"Mantém a proporção e corrige a soma para 100%", zero:"Zerar",
      example:"Carregar exemplo", exampleTitle:"Nível 170 · Vida 75,3% · Exc 22,9% · Crit 1% · Recuperação 0,8%",
      copy:"Copiar build", reset:"Limpar tudo", resetTitle:"Volta tudo ao início: nível, porcentagens, quest, personalizada e otimizar", resetConfirm:"Confirmar limpeza?",
      attrs:"Atributos", analysis:"Análise da build", optimize:"Otimizar",
      wantFull:"Quero full em", wantHint:"(pode marcar vários)", destLabel:"A sobra vai para", destHint:"(se marcar vários, divide igual)",
      build:"Montar build", trim:"Tirar desperdício", trimTitle:"Reduz os status que passaram do teto e manda a sobra pro destino escolhido",
      levelSim:"Simulação por nível", thStatus:"Status", thNow:"% p/ full agora", thMin:"Nível mín. (100%)",
      questBonus:"Bônus do item quest", questAria:"Tipo de item quest", edit:"Editar", editTitle:"Copia estes valores para Personalizada, onde você pode alterar",
      footer:"Fórmula: Nível × % × multiplicador + bônus da quest · teto de {cap} em {names}. Os dados ficam salvos só neste navegador.",
      custom:"Personalizada", customShort:"Personal.", and:" e ",
      s_damage:"Dano", s_defense:"Defesa", s_hp:"Vida", s_mana:"Mana", s_wizardry:"Magia", s_recovery:"Recuperação", s_critical:"Dano Crit", s_excellent:"Dano Exc",
      capOf:"teto {cap}", noCap:"sem teto", dec:"Diminuir {n}", inc:"Aumentar {n}", pctOf:"Porcentagem de {n}", bonusOf:"Bônus de {n}",
      stepDec:"−1% (Shift: −5%)", stepInc:"+1% (Shift: +5%)",
      use:"Usar", useP:"Usar {p}", fullOnlyQuest:"Full só com a quest", enterLevel:"Informe o nível",
      fullNeeds:"Full pede {p} (nível {l}+ com 100%)", fullWith:"Full com {p}", full:"FULL", fullWaste:"FULL · {p} SOBRANDO",
      detailCap:"{h} do hunt + {q} da quest", detailPct:"{h}% do hunt + {q}% da quest",
      hintOver:"Passou {p} de 100%. O jogo não deixa salvar assim.", hintDone:"Tudo distribuído.", hintNone:"Nada distribuído ainda.", hintLeft:"Ainda sobram {p}.",
      alLevel:"Informe o <b>nível de hunt</b> pra calcular.",
      alWaste:"<b>{n}</b> já fecha com {need}. Você está com {p}, então <b>{w}</b> estão indo pro lixo.",
      alMissing:"<b>{n}</b> fecha com {need}. Faltam {m}.",
      destDefault:"o destino escolhido",
      alWasteTotal:"Desperdício total: <b>{w}</b>. Use <b>{btn}</b> pra mandar isso pra {d}.",
      alFree:"Ainda tem <b>{p}</b> livre pra distribuir.", alNoWaste:"Nenhum desperdício encontrado.",
      qBased:"Baseada na quest {q}. Os números abaixo são os padrão e podem ser alterados.",
      qCustom:"Digite os bônus do seu item quest. Eles aparecem no jogo depois do +, ex.: {hp} 33575 +27750.",
      qFixed:"Bônus fixo desta quest. Editar abre a opção Personalizada com estes números.",
      qNone:"Sem bônus: {list}.", copiedCustom:"Valores copiados pra Personalizada.",
      wsLevel:"Informe o nível pra ver se cabe.", wsOk:"Cabe! Sobram <b>{p}</b> pro destino.",
      wsNo:"Não cabe no nível {l}. Fecha a partir do <b>nível {lv}</b>.",
      comboHint:"Marque em <b>{want}</b> os status que você quer fechar juntos.",
      comboOne:"fecha", comboMany:"fecham juntos", comboFrom:"a partir do <b>nível {lv}</b>", comboReady:". Você já pode.", comboMissing:". Faltam {n} níveis.",
      tZero:"Distribuição zerada.", tScaleFirst:"Distribua algo antes de ajustar.", tScaled:"Ajustado para 100%.", tExample:"Exemplo carregado: nível 170.",
      copyHead:"Hunt · nível {l} · quest {q}", tCopied:"Build copiada.", tCopyFail:"Não deu pra copiar automaticamente.",
      optLevel:"Informe o nível primeiro.", optPick:"Escolha pelo menos um status.",
      optNo:"Não fecha no nível {l}: precisaria de <b>{p}</b>. Fecha a partir do <b>nível {lv}</b>.",
      optOk:"Build montada: {list}", optLeft:". Sobrou <b>{p}</b> (escolha um destino pra sobra).", optRest:". O resto foi pra {d}.",
      tLevelFirst:"Informe o nível primeiro.", tNoTrim:"Nenhum desperdício pra tirar.", tFreed:"{p} liberados. Escolha um destino pra sobra.", tMoved:"{p} movidos pra {d}.",
      goalTitle:"Meta de {n}", goalOther:"Outras fontes (%)", goalMeta:"Meta total (%)", goalGame:"Taxa no jogo agora:", goalCalc:"Calcular", goalGameFirst:"Digite a taxa que aparece no jogo.", goalCalcOk:"Outras fontes de {n}: {p}", goalHelp:"Outras fontes = itens, set, etc. Não sabe? Deixe nível e % iguais aos do jogo, digite a taxa que aparece lá e clique em Calcular.", goalMissing:"Informe as outras fontes de <b>{n}</b> pra calcular.", goalLine:"No jogo: {t}% de {m}%", goalNeeds:"meta pede {p} (nível {l}+ com 100%)", tReset:"Tudo limpo. Calculadora zerada.", saved:"Salvo neste navegador"
    },
    "en": {
      tab:"Hunt Calculator", eyebrow:"Hunter · MegaMU", title:"Hunt Calculator",
      lede:"Split your 100% hunt points, see what's going over the cap and let the calculator build the ideal setup for you.",
      level:"Hunt level", quest:"Quest item", precision:"% precision", step01:"0.1% (same as the game)", step001:"0.01%",
      distribution:"Distribution", meterAria:"Distributed percentage",
      scale:"Fit to 100%", scaleTitle:"Keeps the proportion and fixes the total to 100%", zero:"Reset %",
      example:"Load example", exampleTitle:"Level 170 · HP 75.3% · Exc 22.9% · Crit 1% · Recovery 0.8%",
      copy:"Copy build", reset:"Clear all", resetTitle:"Resets everything: level, percentages, quest, custom and optimizer", resetConfirm:"Confirm clear?",
      attrs:"Attributes", analysis:"Build analysis", optimize:"Optimize",
      wantFull:"I want full", wantHint:"(you can pick several)", destLabel:"Leftover goes to", destHint:"(if several, split evenly)",
      build:"Build it", trim:"Remove waste", trimTitle:"Lowers stats that went over the cap and sends the leftover to the chosen target",
      levelSim:"Level simulation", thStatus:"Stat", thNow:"% for full now", thMin:"Min. level (100%)",
      questBonus:"Quest item bonus", questAria:"Quest item type", edit:"Edit", editTitle:"Copies these values to Custom, where you can change them",
      footer:"Formula: Level × % × multiplier + quest bonus · cap of {cap} on {names}. Data is saved only in this browser.",
      custom:"Custom", customShort:"Custom", and:" and ",
      s_damage:"Damage", s_defense:"Defense", s_hp:"HP", s_mana:"Mana", s_wizardry:"Wizardry", s_recovery:"Recovery", s_critical:"Crit Dmg", s_excellent:"Exc Dmg",
      capOf:"cap {cap}", noCap:"no cap", dec:"Decrease {n}", inc:"Increase {n}", pctOf:"{n} percentage", bonusOf:"{n} bonus",
      stepDec:"−1% (Shift: −5%)", stepInc:"+1% (Shift: +5%)",
      use:"Use", useP:"Use {p}", fullOnlyQuest:"Full from quest alone", enterLevel:"Enter your level",
      fullNeeds:"Full needs {p} (level {l}+ at 100%)", fullWith:"Full at {p}", full:"FULL", fullWaste:"FULL · {p} EXTRA",
      detailCap:"{h} from hunt + {q} from quest", detailPct:"{h}% from hunt + {q}% from quest",
      hintOver:"{p} over 100%. The game won't let you save like this.", hintDone:"All distributed.", hintNone:"Nothing distributed yet.", hintLeft:"{p} still left.",
      alLevel:"Enter your <b>hunt level</b> to calculate.",
      alWaste:"<b>{n}</b> is already full at {need}. You have {p}, so <b>{w}</b> is being wasted.",
      alMissing:"<b>{n}</b> is full at {need}. {m} to go.",
      destDefault:"the chosen target",
      alWasteTotal:"Total waste: <b>{w}</b>. Use <b>{btn}</b> to send it to {d}.",
      alFree:"You still have <b>{p}</b> free to distribute.", alNoWaste:"No waste found.",
      qBased:"Based on the {q} quest. The numbers below are the defaults and can be changed.",
      qCustom:"Type your quest item bonuses. In game they show after the +, e.g. {hp} 33575 +27750.",
      qFixed:"Fixed bonus for this quest. Edit opens Custom with these numbers.",
      qNone:"No bonus: {list}.", copiedCustom:"Values copied to Custom.",
      wsLevel:"Enter your level to see if it fits.", wsOk:"It fits! <b>{p}</b> left for the target.",
      wsNo:"Doesn't fit at level {l}. Works from <b>level {lv}</b>.",
      comboHint:"Pick in <b>{want}</b> the stats you want to max together.",
      comboOne:"is full", comboMany:"are full together", comboFrom:"from <b>level {lv}</b>", comboReady:". You're there already.", comboMissing:". {n} levels to go.",
      tZero:"Distribution reset.", tScaleFirst:"Distribute something before fitting.", tScaled:"Fitted to 100%.", tExample:"Example loaded: level 170.",
      copyHead:"Hunt · level {l} · quest {q}", tCopied:"Build copied.", tCopyFail:"Couldn't copy automatically.",
      optLevel:"Enter your level first.", optPick:"Pick at least one stat.",
      optNo:"Doesn't fit at level {l}: it would need <b>{p}</b>. Works from <b>level {lv}</b>.",
      optOk:"Build ready: {list}", optLeft:". <b>{p}</b> left over (pick a target for the leftover).", optRest:". The rest went to {d}.",
      tLevelFirst:"Enter your level first.", tNoTrim:"No waste to remove.", tFreed:"{p} freed. Pick a target for the leftover.", tMoved:"{p} moved to {d}.",
      goalTitle:"{n} goal", goalOther:"Other sources (%)", goalMeta:"Total goal (%)", goalGame:"In-game rate now:", goalCalc:"Calculate", goalGameFirst:"Type the rate shown in game.", goalCalcOk:"{n} other sources: {p}", goalHelp:"Other sources = items, set, etc. Not sure? Keep level and % equal to the game, type the rate shown there and click Calculate.", goalMissing:"Enter the other sources of <b>{n}</b> to calculate.", goalLine:"In game: {t}% of {m}%", goalNeeds:"goal needs {p} (level {l}+ at 100%)", tReset:"All clear. Calculator reset.", saved:"Saved in this browser"
    },
    "es": {
      tab:"Calculadora de Hunt", eyebrow:"Hunter · MegaMU", title:"Calculadora de Hunt",
      lede:"Reparte el 100% del hunt, mira lo que pasa del tope y deja que la calculadora arme la build ideal para ti.",
      level:"Nivel de hunt", quest:"Ítem de quest", precision:"Precisión del %", step01:"0,1% (igual que el juego)", step001:"0,01%",
      distribution:"Distribución", meterAria:"Porcentaje distribuido",
      scale:"Ajustar a 100%", scaleTitle:"Mantiene la proporción y corrige la suma a 100%", zero:"Poner en cero",
      example:"Cargar ejemplo", exampleTitle:"Nivel 170 · Vida 75,3% · Exc 22,9% · Crit 1% · Recuperación 0,8%",
      copy:"Copiar build", reset:"Limpiar todo", resetTitle:"Vuelve todo al inicio: nivel, porcentajes, quest, personalizada y optimizar", resetConfirm:"¿Confirmar limpieza?",
      attrs:"Atributos", analysis:"Análisis de la build", optimize:"Optimizar",
      wantFull:"Quiero full en", wantHint:"(puedes marcar varios)", destLabel:"El sobrante va a", destHint:"(si marcas varios, se divide igual)",
      build:"Armar build", trim:"Quitar desperdicio", trimTitle:"Reduce los stats que pasaron del tope y manda el sobrante al destino elegido",
      levelSim:"Simulación por nivel", thStatus:"Stat", thNow:"% p/ full ahora", thMin:"Nivel mín. (100%)",
      questBonus:"Bono del ítem de quest", questAria:"Tipo de ítem de quest", edit:"Editar", editTitle:"Copia estos valores a Personalizada, donde puedes cambiarlos",
      footer:"Fórmula: Nivel × % × multiplicador + bono de la quest · tope de {cap} en {names}. Los datos se guardan solo en este navegador.",
      custom:"Personalizada", customShort:"Personal.", and:" y ",
      s_damage:"Daño", s_defense:"Defensa", s_hp:"Vida", s_mana:"Maná", s_wizardry:"Magia", s_recovery:"Recuperación", s_critical:"Daño Crít", s_excellent:"Daño Exc",
      capOf:"tope {cap}", noCap:"sin tope", dec:"Disminuir {n}", inc:"Aumentar {n}", pctOf:"Porcentaje de {n}", bonusOf:"Bono de {n}",
      stepDec:"−1% (Shift: −5%)", stepInc:"+1% (Shift: +5%)",
      use:"Usar", useP:"Usar {p}", fullOnlyQuest:"Full solo con la quest", enterLevel:"Indica el nivel",
      fullNeeds:"Full pide {p} (nivel {l}+ con 100%)", fullWith:"Full con {p}", full:"FULL", fullWaste:"FULL · {p} SOBRANDO",
      detailCap:"{h} del hunt + {q} de la quest", detailPct:"{h}% del hunt + {q}% de la quest",
      hintOver:"Te pasaste {p} de 100%. El juego no deja guardar así.", hintDone:"Todo distribuido.", hintNone:"Nada distribuido todavía.", hintLeft:"Todavía sobran {p}.",
      alLevel:"Indica el <b>nivel de hunt</b> para calcular.",
      alWaste:"<b>{n}</b> ya cierra con {need}. Tienes {p}, así que <b>{w}</b> se están desperdiciando.",
      alMissing:"<b>{n}</b> cierra con {need}. Faltan {m}.",
      destDefault:"el destino elegido",
      alWasteTotal:"Desperdicio total: <b>{w}</b>. Usa <b>{btn}</b> para mandarlo a {d}.",
      alFree:"Todavía tienes <b>{p}</b> libre para distribuir.", alNoWaste:"No se encontró desperdicio.",
      qBased:"Basada en la quest {q}. Los números de abajo son los predeterminados y se pueden cambiar.",
      qCustom:"Escribe los bonos de tu ítem de quest. En el juego aparecen después del +, ej.: {hp} 33575 +27750.",
      qFixed:"Bono fijo de esta quest. Editar abre Personalizada con estos números.",
      qNone:"Sin bono: {list}.", copiedCustom:"Valores copiados a Personalizada.",
      wsLevel:"Indica el nivel para ver si entra.", wsOk:"¡Entra! Sobran <b>{p}</b> para el destino.",
      wsNo:"No entra en el nivel {l}. Cierra a partir del <b>nivel {lv}</b>.",
      comboHint:"Marca en <b>{want}</b> los stats que quieres cerrar juntos.",
      comboOne:"cierra", comboMany:"cierran juntos", comboFrom:"a partir del <b>nivel {lv}</b>", comboReady:". Ya puedes.", comboMissing:". Faltan {n} niveles.",
      tZero:"Distribución en cero.", tScaleFirst:"Distribuye algo antes de ajustar.", tScaled:"Ajustado a 100%.", tExample:"Ejemplo cargado: nivel 170.",
      copyHead:"Hunt · nivel {l} · quest {q}", tCopied:"Build copiada.", tCopyFail:"No se pudo copiar automáticamente.",
      optLevel:"Indica el nivel primero.", optPick:"Elige al menos un stat.",
      optNo:"No cierra en el nivel {l}: necesitaría <b>{p}</b>. Cierra a partir del <b>nivel {lv}</b>.",
      optOk:"Build armada: {list}", optLeft:". Sobró <b>{p}</b> (elige un destino para el sobrante).", optRest:". El resto fue a {d}.",
      tLevelFirst:"Indica el nivel primero.", tNoTrim:"No hay desperdicio para quitar.", tFreed:"{p} liberados. Elige un destino para el sobrante.", tMoved:"{p} movidos a {d}.",
      goalTitle:"Meta de {n}", goalOther:"Otras fuentes (%)", goalMeta:"Meta total (%)", goalGame:"Tasa en el juego ahora:", goalCalc:"Calcular", goalGameFirst:"Escribe la tasa que aparece en el juego.", goalCalcOk:"Otras fuentes de {n}: {p}", goalHelp:"Otras fuentes = ítems, set, etc. ¿No lo sabes? Deja nivel y % iguales a los del juego, escribe la tasa que aparece allí y haz clic en Calcular.", goalMissing:"Indica las otras fuentes de <b>{n}</b> para calcular.", goalLine:"En el juego: {t}% de {m}%", goalNeeds:"la meta pide {p} (nivel {l}+ con 100%)", tReset:"Todo limpio. Calculadora en cero.", saved:"Guardado en este navegador"
    },
    "zh-CN": {
      tab:"狩猎计算器", eyebrow:"Hunter · MegaMU", title:"狩猎计算器",
      lede:"分配 100% 的狩猎点数，查看哪些属性超过上限，让计算器为你搭配最佳方案。",
      level:"狩猎等级", quest:"任务物品", precision:"百分比精度", step01:"0.1%（与游戏相同）", step001:"0.01%",
      distribution:"分配", meterAria:"已分配百分比",
      scale:"调整到 100%", scaleTitle:"保持比例并把总和修正为 100%", zero:"清零",
      example:"载入示例", exampleTitle:"等级 170 · 生命 75.3% · 卓越 22.9% · 暴击 1% · 恢复 0.8%",
      copy:"复制方案", reset:"全部清除", resetTitle:"全部恢复初始：等级、百分比、任务、自定义和优化", resetConfirm:"确认清除？",
      attrs:"属性", analysis:"方案分析", optimize:"优化",
      wantFull:"想要满值", wantHint:"（可多选）", destLabel:"剩余分配到", destHint:"（多选时平均分配）",
      build:"生成方案", trim:"去除浪费", trimTitle:"降低超过上限的属性，并把剩余分配到所选目标",
      levelSim:"等级模拟", thStatus:"属性", thNow:"当前满值所需 %", thMin:"最低等级（100%）",
      questBonus:"任务物品加成", questAria:"任务物品类型", edit:"编辑", editTitle:"把这些数值复制到自定义，可在那里修改",
      footer:"公式：等级 × % × 倍率 + 任务加成 · {names} 上限为 {cap}。数据只保存在此浏览器中。",
      custom:"自定义", customShort:"自定义", and:"、",
      s_damage:"伤害", s_defense:"防御", s_hp:"生命", s_mana:"魔法值", s_wizardry:"魔攻", s_recovery:"恢复", s_critical:"暴击伤害", s_excellent:"卓越伤害",
      capOf:"上限 {cap}", noCap:"无上限", dec:"减少{n}", inc:"增加{n}", pctOf:"{n}百分比", bonusOf:"{n}加成",
      stepDec:"−1%（Shift：−5%）", stepInc:"+1%（Shift：+5%）",
      use:"使用", useP:"使用 {p}", fullOnlyQuest:"仅靠任务即满", enterLevel:"请输入等级",
      fullNeeds:"满值需要 {p}（100% 时需等级 {l}+）", fullWith:"{p} 即满", full:"满值", fullWaste:"满值 · 多出 {p}",
      detailCap:"狩猎 {h} + 任务 {q}", detailPct:"狩猎 {h}% + 任务 {q}%",
      hintOver:"超出 100% 共 {p}。游戏不允许这样保存。", hintDone:"已全部分配。", hintNone:"尚未分配。", hintLeft:"还剩 {p}。",
      alLevel:"请输入<b>狩猎等级</b>以进行计算。",
      alWaste:"<b>{n}</b> 在 {need} 时已满。你当前为 {p}，因此有 <b>{w}</b> 被浪费。",
      alMissing:"<b>{n}</b> 在 {need} 时满值。还差 {m}。",
      destDefault:"所选目标",
      alWasteTotal:"总浪费：<b>{w}</b>。使用<b>{btn}</b>将其分配到{d}。",
      alFree:"还有 <b>{p}</b> 可分配。", alNoWaste:"未发现浪费。",
      qBased:"基于 {q} 任务。下方为默认数值，可以修改。",
      qCustom:"输入你的任务物品加成。游戏中显示在 + 号之后，例如：{hp} 33575 +27750。",
      qFixed:"此任务的固定加成。点击编辑会以这些数值打开自定义。",
      qNone:"无加成：{list}。", copiedCustom:"数值已复制到自定义。",
      wsLevel:"输入等级以查看是否足够。", wsOk:"足够！还剩 <b>{p}</b> 给目标。",
      wsNo:"等级 {l} 不够。从<b>等级 {lv}</b>起可满。",
      comboHint:"在<b>{want}</b>中选择你想同时满值的属性。",
      comboOne:"满值", comboMany:"同时满值", comboFrom:"从<b>等级 {lv}</b>起", comboReady:"。你已经可以了。", comboMissing:"。还差 {n} 级。",
      tZero:"分配已清零。", tScaleFirst:"请先分配一些再调整。", tScaled:"已调整到 100%。", tExample:"已载入示例：等级 170。",
      copyHead:"Hunt · 等级 {l} · 任务 {q}", tCopied:"方案已复制。", tCopyFail:"无法自动复制。",
      optLevel:"请先输入等级。", optPick:"请至少选择一个属性。",
      optNo:"等级 {l} 无法满足：需要 <b>{p}</b>。从<b>等级 {lv}</b>起可满。",
      optOk:"方案已生成：{list}", optLeft:"。剩余 <b>{p}</b>（请选择剩余分配目标）。", optRest:"。其余分配到{d}。",
      tLevelFirst:"请先输入等级。", tNoTrim:"没有可去除的浪费。", tFreed:"已释放 {p}。请选择剩余分配目标。", tMoved:"{p} 已移至{d}。",
      goalTitle:"{n}目标", goalOther:"其他来源（%）", goalMeta:"目标总值（%）", goalGame:"游戏中当前数值：", goalCalc:"计算", goalGameFirst:"请输入游戏中显示的数值。", goalCalcOk:"{n}其他来源：{p}", goalHelp:"其他来源 = 装备、套装等。不确定？让等级和百分比与游戏一致，输入游戏中显示的数值并点击计算。", goalMissing:"请先填写<b>{n}</b>的其他来源。", goalLine:"游戏中：{t}% / {m}%", goalNeeds:"目标需要 {p}（100% 时需等级 {l}+）", tReset:"已全部清除，计算器已重置。", saved:"已保存在此浏览器"
    },
    "vi": {
      tab:"Máy tính Hunt", eyebrow:"Hunter · MegaMU", title:"Máy tính Hunt",
      lede:"Phân bổ 100% điểm hunt, xem chỉ số nào vượt giới hạn và để máy tính dựng build tối ưu cho bạn.",
      level:"Cấp hunt", quest:"Vật phẩm quest", precision:"Độ chính xác %", step01:"0,1% (giống trong game)", step001:"0,01%",
      distribution:"Phân bổ", meterAria:"Phần trăm đã phân bổ",
      scale:"Điều chỉnh về 100%", scaleTitle:"Giữ nguyên tỉ lệ và sửa tổng thành 100%", zero:"Về 0",
      example:"Tải ví dụ", exampleTitle:"Cấp 170 · Máu 75,3% · Exc 22,9% · Crit 1% · Hồi phục 0,8%",
      copy:"Sao chép build", reset:"Xóa tất cả", resetTitle:"Đưa mọi thứ về ban đầu: cấp, phần trăm, quest, tùy chỉnh và tối ưu", resetConfirm:"Xác nhận xóa?",
      attrs:"Thuộc tính", analysis:"Phân tích build", optimize:"Tối ưu",
      wantFull:"Muốn full", wantHint:"(có thể chọn nhiều)", destLabel:"Phần dư chuyển vào", destHint:"(chọn nhiều thì chia đều)",
      build:"Dựng build", trim:"Bỏ lãng phí", trimTitle:"Giảm các chỉ số vượt giới hạn và chuyển phần dư vào mục đã chọn",
      levelSim:"Mô phỏng theo cấp", thStatus:"Chỉ số", thNow:"% để full hiện tại", thMin:"Cấp tối thiểu (100%)",
      questBonus:"Thưởng vật phẩm quest", questAria:"Loại vật phẩm quest", edit:"Sửa", editTitle:"Sao chép các giá trị này sang Tùy chỉnh để bạn chỉnh sửa",
      footer:"Công thức: Cấp × % × hệ số + thưởng quest · giới hạn {cap} cho {names}. Dữ liệu chỉ được lưu trên trình duyệt này.",
      custom:"Tùy chỉnh", customShort:"Tùy chỉnh", and:" và ",
      s_damage:"Sát thương", s_defense:"Phòng thủ", s_hp:"Máu", s_mana:"Mana", s_wizardry:"Phép thuật", s_recovery:"Hồi phục", s_critical:"ST Chí mạng", s_excellent:"ST Hoàn hảo",
      capOf:"giới hạn {cap}", noCap:"không giới hạn", dec:"Giảm {n}", inc:"Tăng {n}", pctOf:"Phần trăm {n}", bonusOf:"Thưởng {n}",
      stepDec:"−1% (Shift: −5%)", stepInc:"+1% (Shift: +5%)",
      use:"Dùng", useP:"Dùng {p}", fullOnlyQuest:"Full chỉ với quest", enterLevel:"Nhập cấp",
      fullNeeds:"Full cần {p} (cấp {l}+ với 100%)", fullWith:"Full với {p}", full:"FULL", fullWaste:"FULL · DƯ {p}",
      detailCap:"{h} từ hunt + {q} từ quest", detailPct:"{h}% từ hunt + {q}% từ quest",
      hintOver:"Vượt {p} so với 100%. Game không cho lưu như vậy.", hintDone:"Đã phân bổ hết.", hintNone:"Chưa phân bổ gì.", hintLeft:"Còn dư {p}.",
      alLevel:"Nhập <b>cấp hunt</b> để tính.",
      alWaste:"<b>{n}</b> đã full ở {need}. Bạn đang để {p}, nên <b>{w}</b> đang bị lãng phí.",
      alMissing:"<b>{n}</b> full ở {need}. Còn thiếu {m}.",
      destDefault:"mục đã chọn",
      alWasteTotal:"Tổng lãng phí: <b>{w}</b>. Dùng <b>{btn}</b> để chuyển sang {d}.",
      alFree:"Vẫn còn <b>{p}</b> để phân bổ.", alNoWaste:"Không có lãng phí.",
      qBased:"Dựa trên quest {q}. Các số bên dưới là mặc định và có thể thay đổi.",
      qCustom:"Nhập thưởng của vật phẩm quest. Trong game chúng hiện sau dấu +, ví dụ: {hp} 33575 +27750.",
      qFixed:"Thưởng cố định của quest này. Sửa sẽ mở Tùy chỉnh với các số này.",
      qNone:"Không có thưởng: {list}.", copiedCustom:"Đã sao chép giá trị sang Tùy chỉnh.",
      wsLevel:"Nhập cấp để xem có đủ không.", wsOk:"Đủ! Còn dư <b>{p}</b> cho mục đích.",
      wsNo:"Không đủ ở cấp {l}. Full từ <b>cấp {lv}</b>.",
      comboHint:"Chọn trong <b>{want}</b> các chỉ số bạn muốn full cùng lúc.",
      comboOne:"full", comboMany:"full cùng lúc", comboFrom:"từ <b>cấp {lv}</b>", comboReady:". Bạn đã đạt rồi.", comboMissing:". Còn thiếu {n} cấp.",
      tZero:"Đã đưa phân bổ về 0.", tScaleFirst:"Hãy phân bổ trước khi điều chỉnh.", tScaled:"Đã điều chỉnh về 100%.", tExample:"Đã tải ví dụ: cấp 170.",
      copyHead:"Hunt · cấp {l} · quest {q}", tCopied:"Đã sao chép build.", tCopyFail:"Không thể sao chép tự động.",
      optLevel:"Hãy nhập cấp trước.", optPick:"Chọn ít nhất một chỉ số.",
      optNo:"Không đủ ở cấp {l}: cần <b>{p}</b>. Full từ <b>cấp {lv}</b>.",
      optOk:"Đã dựng build: {list}", optLeft:". Còn dư <b>{p}</b> (chọn mục cho phần dư).", optRest:". Phần còn lại chuyển vào {d}.",
      tLevelFirst:"Hãy nhập cấp trước.", tNoTrim:"Không có lãng phí để bỏ.", tFreed:"Đã giải phóng {p}. Chọn mục cho phần dư.", tMoved:"Đã chuyển {p} sang {d}.",
      goalTitle:"Mục tiêu {n}", goalOther:"Nguồn khác (%)", goalMeta:"Mục tiêu tổng (%)", goalGame:"Chỉ số trong game hiện tại:", goalCalc:"Tính", goalGameFirst:"Nhập chỉ số hiển thị trong game.", goalCalcOk:"Nguồn khác của {n}: {p}", goalHelp:"Nguồn khác = trang bị, set, v.v. Không biết? Giữ cấp và % giống trong game, nhập chỉ số hiển thị ở đó rồi bấm Tính.", goalMissing:"Nhập nguồn khác của <b>{n}</b> để tính.", goalLine:"Trong game: {t}% / {m}%", goalNeeds:"mục tiêu cần {p} (cấp {l}+ với 100%)", tReset:"Đã xóa hết. Máy tính đã được đặt lại.", saved:"Đã lưu trên trình duyệt này"
    }
  };
  var LOCALES = {"pt-BR":"pt-BR", "en":"en-US", "es":"es-ES", "zh-CN":"zh-CN", "vi":"vi-VN"};
  function normLang(l){
    l = String(l||"").trim();
    if(I18N[l]) return l;
    var low = l.toLowerCase();
    if(low.indexOf("pt")===0) return "pt-BR";
    if(low.indexOf("en")===0) return "en";
    if(low.indexOf("es")===0) return "es";
    if(low.indexOf("zh")===0) return "zh-CN";
    if(low.indexOf("vi")===0) return "vi";
    return null;
  }
  var LANG = normLang(document.documentElement.getAttribute("lang")) || "pt-BR";
  function t(k, v){
    var d = I18N[LANG] || I18N["pt-BR"], s = d[k];
    if(s==null) s = I18N["pt-BR"][k];
    if(s==null) return k;
    if(v) s = s.replace(/\{(\w+)\}/g, function(m, n){ return v[n]!=null ? v[n] : m; });
    return s;
  }
  function sname(id){ return t("s_"+id); }
  function qname(id){ return id==="custom" ? t("custom") : QNAMES[id]; }
  function names(ids){ return ids.map(sname).join(t("and")); }
  var nf0, nf2;
  function makeFormats(){
    nf0 = new Intl.NumberFormat(LOCALES[LANG]||"pt-BR",{maximumFractionDigits:0});
    nf2 = new Intl.NumberFormat(LOCALES[LANG]||"pt-BR",{maximumFractionDigits:2});
  }
  makeFormats();

  // ======================= ESTILO (escopado em #hc) =======================
  var CSS = [
    "#hc{--hc-red:var(--r,#da0000);--hc-red2:#ff2b2b;--hc-glow:rgba(218,0,0,.32);--hc-bg:#050505;--hc-bg2:#0b0b0b;--hc-panel:#101010;--hc-card:#171717;",
    "--hc-line:var(--bd,#292929);--hc-line2:#3a1b1b;--hc-txt:var(--t,#f5f5f5);--hc-sub:#a3a3a3;--hc-dim:#6e6e6e;--hc-ok:var(--g,#00e676);--hc-warn:var(--y,#ffb300);--hc-bad:#ff3b3b;--hc-rad:10px;",
    "position:relative;display:block;width:100%;margin:0;padding:0 0 24px;color:var(--hc-txt);text-align:left;",
    "font-family:Inter,\"Segoe UI\",Roboto,system-ui,sans-serif;font-size:15px;font-style:normal;font-weight:400;line-height:1.4;letter-spacing:normal;text-transform:none}",
    "#hc *,#hc *::before,#hc *::after{box-sizing:border-box}",
    "#hc button,#hc input,#hc select{font-family:inherit;font-size:inherit;font-style:normal;color:inherit;letter-spacing:normal;text-transform:none;margin:0}",
    "#hc h2,#hc p,#hc ul{margin:0}",
    "#hc .hc-head{position:relative;overflow:hidden;display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;margin:0 0 16px;",
    "padding:16px 20px;text-align:left;border:1px solid var(--hc-line);border-left:4px solid var(--hc-red);border-radius:var(--hc-rad);",
    "background:radial-gradient(520px 160px at 0% 0%,rgba(218,0,0,.20),transparent 70%),linear-gradient(135deg,#1a0000,#0b0b0b)}",
    "#hc .brand{display:flex;align-items:center;gap:14px;min-width:0;flex:1 1 320px}",
    "#hc .seal{flex:0 0 auto;width:48px;height:48px;border-radius:12px;display:grid;place-items:center;color:var(--hc-red2);background:#140606;border:1px solid #4a1515;box-shadow:0 0 16px var(--hc-glow)}",
    "#hc .eyebrow{color:var(--hc-red2);font:italic 700 1.15rem/1 Teko,Inter,sans-serif;letter-spacing:.12em;text-transform:uppercase;margin-bottom:4px}",
    "#hc .lede{color:var(--hc-sub);max-width:620px;font-size:.88rem}",
    "#hc .savedtag{display:inline-flex;align-items:center;gap:7px;padding:5px 10px;border:1px solid #1d4d31;border-radius:99px;background:#07140c;font-size:.7rem;font-weight:800;color:#9fffc7;letter-spacing:.04em;white-space:nowrap}",
    "#hc .savedtag i{width:7px;height:7px;border-radius:50%;background:var(--hc-ok);box-shadow:0 0 8px var(--hc-ok)}",
    "#hc .layout{display:grid;grid-template-columns:minmax(0,1fr) 360px;gap:16px}",
    "@media(max-width:980px){#hc .layout{grid-template-columns:1fr}}",
    "#hc .panel{background:var(--hc-panel);border:1px solid var(--hc-line);border-radius:var(--hc-rad);padding:16px}",
    "#hc .panel h2{margin:0 0 12px;font:italic 700 1.45rem/1 Teko,Inter,sans-serif;letter-spacing:.04em;text-transform:uppercase;color:#fff;display:flex;align-items:center;gap:9px}",
    "#hc .panel h2::before{content:\"\";width:4px;height:18px;border-radius:2px;background:var(--hc-red)}",
    "#hc .side{display:flex;flex-direction:column;gap:16px}",
    "#hc .top{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-bottom:14px}",
    "@media(max-width:640px){#hc .top{grid-template-columns:1fr}}",
    "#hc .field{margin:0;text-align:left}",
    "#hc .field label{display:block;font-size:.72rem;font-weight:800;color:var(--hc-sub);margin-bottom:5px;text-transform:uppercase;letter-spacing:.08em}",
    "#hc .field input,#hc .field select{width:100%;height:auto;background:#050505;border:1px solid #333;border-radius:7px;padding:10px 12px;color:#fff;outline:none;box-shadow:none}",
    "#hc .field select option{background:#0b0b0b;color:#fff}",
    "#hc .field input:focus,#hc .field select:focus,#hc .pct:focus,#hc .quest-list input:focus{border-color:var(--hc-red);box-shadow:0 0 0 3px var(--hc-glow)}",
    "#hc .budget{border:1px solid var(--hc-line);border-radius:var(--hc-rad);padding:12px 14px;background:#0b0b0b;margin-bottom:12px}",
    "#hc .budget-top{display:flex;justify-content:space-between;align-items:baseline;font-size:.78rem;font-weight:800;color:var(--hc-sub);text-transform:uppercase;letter-spacing:.08em}",
    "#hc .budget-top strong{font:italic 700 2rem/1 Teko,Inter,sans-serif;color:#fff;letter-spacing:0}",
    "#hc .meter{height:10px;border-radius:99px;background:#1f1f1f;overflow:hidden;margin:8px 0 6px}",
    "#hc .meter span{display:block;height:100%;width:0;background:linear-gradient(90deg,#7a0000,var(--hc-red2));transition:width .2s}",
    "#hc .budget.over .meter span{background:linear-gradient(90deg,#8a5a00,var(--hc-warn))}",
    "#hc .budget.over strong{color:var(--hc-warn)}",
    "#hc .budget.done strong{color:var(--hc-ok)}",
    "#hc .hint{font-size:.82rem;color:var(--hc-sub)}",
    "#hc .actions{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px}",
    "#hc .btn{display:inline-block;width:auto;height:auto;min-width:0;background:#111;color:#fff;border:1px solid #333;border-radius:7px;padding:8px 12px;font-size:.84rem;font-weight:700;cursor:pointer;transition:.15s;box-shadow:none;text-decoration:none;line-height:1.3;opacity:1}",
    "#hc .btn:hover{border-color:var(--hc-red);background:#1c0808}",
    "#hc .btn:focus-visible,#hc .step:focus-visible,#hc .chip:focus-visible{outline:2px solid var(--hc-red2);outline-offset:2px}",
    "#hc .btn.danger{border-color:#6d1919;color:#ffb1b1}",
    "#hc .btn.danger:hover{background:#2b0808;border-color:var(--hc-bad)}",
    "#hc .btn.danger.confirm{background:var(--hc-red);border-color:var(--hc-red);color:#fff;font-weight:800}",
    "#hc .btn.primary{width:auto;background:var(--hc-red);border-color:var(--hc-red);color:#fff;font-weight:800}",
    "#hc .btn.primary:hover{filter:brightness(1.15)}",
    "#hc [hidden]{display:none!important}",
    "#hc .stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:0;font:inherit}",
    "@media(max-width:720px){#hc .stats{grid-template-columns:1fr}}",
    "#hc .stat{border:1px solid var(--hc-line);border-left:4px solid #444;border-radius:7px;padding:12px;background:var(--hc-card);display:flex;flex-direction:column;gap:8px;transition:border-color .2s}",
    "#hc .stat.full{border-left-color:var(--hc-ok);background:linear-gradient(90deg,rgba(0,230,118,.07),var(--hc-card))}",
    "#hc .stat.waste{border-left-color:var(--hc-warn);background:linear-gradient(90deg,rgba(255,179,0,.08),var(--hc-card))}",
    "#hc .row1{display:flex;justify-content:space-between;align-items:center;gap:8px}",
    "#hc .sname{font-weight:800;font-size:.95rem}",
    "#hc .smult{font-size:.7rem;color:var(--hc-dim)}",
    "#hc .stepper{display:flex;align-items:center;gap:4px}",
    "#hc .step{width:30px;height:32px;padding:0;border-radius:7px;border:1px solid #333;background:#111;color:#fff;cursor:pointer;font-weight:800}",
    "#hc .step:hover{border-color:var(--hc-red)}",
    "#hc .pct{width:78px;height:auto;text-align:right;background:#050505;color:#fff;border:1px solid #333;border-radius:7px;padding:6px 8px;outline:none}",
    "#hc .pctsign{color:var(--hc-sub);font-size:.8rem}",
    "#hc .val{display:flex;align-items:baseline;gap:6px;flex-wrap:wrap}",
    "#hc .val b{font:italic 700 1.9rem/1 Teko,Inter,sans-serif;color:#fff}",
    "#hc .val .cap{color:var(--hc-dim);font-size:.8rem}",
    "#hc .badge{font-size:.62rem;font-weight:900;letter-spacing:.08em;padding:3px 7px;border-radius:99px}",
    "#hc .badge.full{background:#0c3d22;color:#9fffc7;border:1px solid #1c7a45}",
    "#hc .badge.waste{background:#3d2a00;color:#ffd778;border:1px solid #9b6b00}",
    "#hc .detail{font-size:.75rem;color:var(--hc-sub)}",
    "#hc .bar{height:6px;border-radius:99px;background:#262626;overflow:hidden}",
    "#hc .bar span{display:block;height:100%;background:linear-gradient(90deg,#7a0000,var(--hc-red2))}",
    "#hc .stat.full .bar span{background:linear-gradient(90deg,#0f7a3e,var(--hc-ok))}",
    "#hc .needline{display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:.75rem;color:var(--hc-sub)}",
    "#hc .btn.mini{font-size:.72rem;padding:4px 8px;border-radius:6px}",
    "#hc .alerts{display:flex;flex-direction:column;gap:8px}",
    "#hc .alert{border-radius:7px;padding:10px 12px;font-size:.82rem;border:1px solid;border-left-width:4px}",
    "#hc .alert.warn{background:#1c1406;border-color:#5d4c20;border-left-color:var(--hc-warn)}",
    "#hc .alert.ok{background:#07140c;border-color:#1d4d31;border-left-color:var(--hc-ok)}",
    "#hc .alert.bad{background:#200808;border-color:#5a1515;border-left-color:var(--hc-red)}",
    "#hc .alert b{color:#fff}",
    "#hc .chips{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}",
    "#hc .chip{width:auto;border:1px solid #333;background:#111;color:#aaa;border-radius:99px;padding:5px 11px;cursor:pointer;font-size:.8rem;font-weight:700;user-select:none}",
    "#hc .chip[aria-pressed=\"true\"]{background:#3a0808;border-color:var(--hc-red);color:#fff}",
    "#hc .sublabel{font-size:.72rem;font-weight:800;color:var(--hc-sub);margin:4px 0 6px;text-transform:uppercase;letter-spacing:.08em}",
    "#hc .sublabel span{text-transform:none;letter-spacing:0;font-weight:400;color:var(--hc-dim)}",
    "#hc .quest-list{list-style:none;margin:10px 0 0;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:6px}",
    "#hc .quest-list li{display:flex;justify-content:space-between;align-items:center;gap:6px;background:#0b0b0b;border:1px solid var(--hc-line);border-radius:7px;padding:6px 8px;font-size:.8rem;min-width:0}",
    "#hc .quest-list li::before{content:none}",
    "#hc .quest-list input{width:76px;height:auto;text-align:right;background:#050505;color:#fff;border:1px solid #333;border-radius:6px;padding:3px 6px;flex:0 0 84px;min-width:0;outline:none}",
    "#hc .segments{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;background:#0b0b0b;border:1px solid var(--hc-line);border-radius:9px;padding:4px;margin-bottom:10px}",
    "#hc .segments button{width:auto;border:0;background:transparent;border-radius:6px;padding:8px 4px;cursor:pointer;font-size:.8rem;font-weight:800;color:#aaa;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;box-shadow:none}",
    "#hc .segments button[aria-checked=\"true\"]{background:var(--hc-red);color:#fff}",
    "#hc .segments button:focus-visible{outline:2px solid var(--hc-red2);outline-offset:1px}",
    "#hc #hc-qedit{margin:8px 0 2px}",
    "#hc .quest-list.view{grid-template-columns:1fr}",
    "#hc .layout>*,#hc .side>*{min-width:0}",
    "#hc .quest-list li span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    "@media(max-width:420px){#hc .quest-list{grid-template-columns:1fr}}",
    "#hc table{width:100%;border-collapse:collapse;font-size:.8rem;background:transparent;margin:0}",
    "#hc th,#hc td{padding:7px 6px;border:0;border-bottom:1px solid var(--hc-line);text-align:right;background:transparent;color:inherit}",
    "#hc th:first-child,#hc td:first-child{text-align:left}",
    "#hc th{color:var(--hc-sub);font-weight:800;font-size:.66rem;text-transform:uppercase;letter-spacing:.06em}",
    "#hc td.okc{color:var(--hc-ok)} #hc td.badc{color:var(--hc-bad)}",
    "#hc .result{margin-top:10px}",
    "#hc .goal{border:1px solid #3a1b1b;border-left:4px solid var(--hc-red);border-radius:7px;background:#0b0b0b;padding:10px 12px;margin:0 0 10px}",
    "#hc .goal-title{font:italic 700 1.15rem/1 Teko,Inter,sans-serif;text-transform:uppercase;letter-spacing:.04em;color:#fff;margin-bottom:8px}",
    "#hc .goal-row{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px}",
    "#hc .goal label{display:flex;flex-direction:column;gap:4px;font-size:.68rem;font-weight:800;color:var(--hc-sub);text-transform:uppercase;letter-spacing:.06em}",
    "#hc .goal input{width:100%;height:auto;background:#050505;color:#fff;border:1px solid #333;border-radius:6px;padding:6px 8px;outline:none;text-align:right}",
    "#hc .goal input:focus{border-color:var(--hc-red);box-shadow:0 0 0 3px var(--hc-glow)}",
    "#hc .goal-calc{display:grid;grid-template-columns:1fr 70px auto;gap:6px;align-items:center;font-size:.72rem;color:var(--hc-sub);margin-bottom:6px}",
    "#hc .goal-help{font-size:.7rem;color:var(--hc-dim)}",
    "#hc .toast{position:sticky;bottom:12px;z-index:5;margin:14px auto 0;max-width:520px;background:#140606;color:#fff;border:1px solid var(--hc-red);border-radius:8px;padding:10px 14px;text-align:center;font-size:.86rem;",
    "box-shadow:0 8px 30px rgba(0,0,0,.6);opacity:0;transform:translateY(8px);transition:.25s;pointer-events:none}",
    "#hc .toast.show{opacity:1;transform:none}",
    "#hc .hc-foot{margin-top:18px;padding:0;border:0;text-align:center;color:var(--hc-dim);font-size:.75rem}",
    "@media(max-width:700px){#hc .toast{bottom:80px}#hc .hc-head{padding:14px}#hc .savedtag{white-space:normal}}"
  ].join("\n");
  function injectStyle(){
    if(document.getElementById("hc-style")) return;
    var st = document.createElement("style"); st.id = "hc-style"; st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  // ======================= MARCAÇÃO =======================
  var HTML =
  '<div class="hc-head">'+
    '<div class="brand">'+
      '<div class="seal" aria-hidden="true"><svg width="28" height="28" viewBox="0 0 32 32"><circle cx="16" cy="16" r="10" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 4v6M16 22v6M4 16h6M22 16h6" stroke="currentColor" stroke-width="2"/><circle cx="16" cy="16" r="2.5" fill="currentColor"/></svg></div>'+
      '<div><p class="eyebrow" data-hc-t="eyebrow"></p><p class="lede" data-hc-t="lede"></p></div>'+
    '</div>'+
    '<span class="savedtag"><i></i><span data-hc-t="saved"></span></span>'+
  '</div>'+
  '<div class="layout">'+
    '<section class="panel" aria-labelledby="hc-t-attr">'+
      '<div class="top">'+
        '<div class="field"><label for="hc-level" data-hc-t="level"></label><input type="number" id="hc-level" min="0" max="5000" step="1" inputmode="numeric"></div>'+
        '<div class="field"><label for="hc-quest" data-hc-t="quest"></label><select id="hc-quest">'+
          '<option value="damage">Damage</option><option value="wizardry">Wizardry</option><option value="tank">Tank</option><option value="custom" data-hc-t="custom"></option>'+
        '</select></div>'+
        '<div class="field"><label for="hc-stepsel" data-hc-t="precision"></label><select id="hc-stepsel">'+
          '<option value="0.1" data-hc-t="step01"></option><option value="0.01" data-hc-t="step001"></option>'+
        '</select></div>'+
      '</div>'+
      '<div class="budget" id="hc-budget">'+
        '<div class="budget-top"><span data-hc-t="distribution"></span><strong><span id="hc-total">0</span>%</strong></div>'+
        '<div class="meter" role="meter" aria-valuemin="0" aria-valuemax="100" data-hc-aria="meterAria"><span id="hc-meter"></span></div>'+
        '<p class="hint" id="hc-hint" aria-live="polite"></p>'+
      '</div>'+
      '<div class="actions">'+
        '<button type="button" class="btn" id="hc-scale" data-hc-t="scale" data-hc-title="scaleTitle"></button>'+
        '<button type="button" class="btn" id="hc-zero" data-hc-t="zero"></button>'+
        '<button type="button" class="btn" id="hc-example" data-hc-t="example" data-hc-title="exampleTitle"></button>'+
        '<button type="button" class="btn" id="hc-copy" data-hc-t="copy"></button>'+
        '<button type="button" class="btn danger" id="hc-reset" data-hc-title="resetTitle"></button>'+
      '</div>'+
      '<h2 id="hc-t-attr" data-hc-t="attrs"></h2>'+
      '<div class="stats" id="hc-stats"></div>'+
    '</section>'+
    '<aside class="side">'+
      '<section class="panel" aria-labelledby="hc-t-alerts"><h2 id="hc-t-alerts" data-hc-t="analysis"></h2><div class="alerts" id="hc-alerts" aria-live="polite"></div></section>'+
      '<section class="panel" aria-labelledby="hc-t-opt"><h2 id="hc-t-opt" data-hc-t="optimize"></h2>'+
        '<p class="sublabel"><b data-hc-t="wantFull" style="font-weight:inherit"></b> <span data-hc-t="wantHint"></span></p>'+
        '<div class="chips" id="hc-want"></div>'+
        '<div id="hc-goals"></div>'+
        '<div id="hc-wantsum" aria-live="polite" style="margin-bottom:10px"></div>'+
        '<p class="sublabel"><b data-hc-t="destLabel" style="font-weight:inherit"></b> <span data-hc-t="destHint"></span></p>'+
        '<div class="chips" id="hc-dest"></div>'+
        '<div class="actions" style="margin:6px 0 0">'+
          '<button type="button" class="btn primary" id="hc-opt" data-hc-t="build"></button>'+
          '<button type="button" class="btn" id="hc-trim" data-hc-t="trim" data-hc-title="trimTitle"></button>'+
        '</div>'+
        '<div class="result" id="hc-optres" aria-live="polite"></div>'+
      '</section>'+
      '<section class="panel" aria-labelledby="hc-t-lvl"><h2 id="hc-t-lvl" data-hc-t="levelSim"></h2>'+
        '<table><thead><tr><th data-hc-t="thStatus"></th><th data-hc-t="thNow"></th><th data-hc-t="thMin"></th></tr></thead><tbody id="hc-lvltable"></tbody></table>'+
        '<div class="result" id="hc-combo"></div>'+
      '</section>'+
      '<section class="panel" aria-labelledby="hc-t-quest"><h2 id="hc-t-quest" data-hc-t="questBonus"></h2>'+
        '<div class="segments" id="hc-qseg" role="radiogroup" data-hc-aria="questAria"></div>'+
        '<p class="hint" id="hc-qnote"></p>'+
        '<button type="button" class="btn mini" id="hc-qedit" data-hc-t="edit" data-hc-title="editTitle"></button>'+
        '<ul class="quest-list" id="hc-qlist"></ul>'+
        '<p class="hint" id="hc-qnone" style="margin-top:8px;color:var(--dim)"></p>'+
      '</section>'+
    '</aside>'+
  '</div>'+
  '<div class="toast" id="hc-toast" role="status" aria-live="polite"></div>'+
  '<div class="hc-foot" id="hc-foot"></div>';

  var root = document.createElement("div");
  root.id = "hc";
  root.setAttribute("data-hunter-module","hunt-calculator");
  root.innerHTML = HTML;

  // ======================= ESTADO =======================
  var KEY = "hunter-hunt-calc-v1";
  var NOCAP = STATS.filter(function(s){return !s.cap;}).map(function(s){return s.id;});
  function emptyGoals(){ var o={}; NOCAP.forEach(function(id){ o[id]={other:"", meta:100}; }); return o; }
  var state = { level:0, quest:"damage", step:0.1, pct:zeroMap(), custom:zeroMap(),
                want:[], dest:[], customBase:"", goal:emptyGoals() };
  try{
    var saved = JSON.parse(localStorage.getItem(KEY)||"null");
    if(saved && typeof saved==="object"){
      if(isFinite(saved.level)) state.level = saved.level;
      if(QNAMES[saved.quest]) state.quest = saved.quest;
      if(QUESTS[saved.customBase]) state.customBase = saved.customBase;
      if(saved.step===0.1||saved.step===0.01) state.step = saved.step;
      ["pct","custom"].forEach(function(k){ if(saved[k]) STATS.forEach(function(s){ var v=+saved[k][s.id]; if(isFinite(v)) state[k][s.id]=v; }); });
      if(Array.isArray(saved.want)) state.want = saved.want.filter(byId);
      if(Array.isArray(saved.dest)) state.dest = saved.dest.filter(byId);
      if(saved.goal && typeof saved.goal==="object") NOCAP.forEach(function(id){ var g=saved.goal[id]; if(g){ if(g.other!=="" && isFinite(+g.other)) state.goal[id].other=+g.other; if(isFinite(+g.meta) && +g.meta>0) state.goal[id].meta=+g.meta; } });
    }
  }catch(e){}
  function save(){ try{ localStorage.setItem(KEY, JSON.stringify(state)); }catch(e){} }
  function $(id){ return root.querySelector("#"+id); }
  // ---------- metas dos status sem teto (Dano Exc, Dano Crit, Recuperação) ----------
  function hasGoal(id){ var g=state.goal[id]; return !!g && g.other!=="" && isFinite(+g.other); }
  function goalGap(s, q){ var g=state.goal[s.id]; return Math.max(0, Math.ceil(+g.meta - +g.other - (q[s.id]||0) - 1e-9)); }
  function extNeed(s, L, q, step){
    if(s.cap) return Core.needPct(s, L, q, step);
    if(!hasGoal(s.id)) return NaN;
    var x = goalGap(s, q); if(x<=0) return 0; if(L<=0) return Infinity;
    return Core.ceilStep(x/(s.mult*L)*100, step);
  }
  function extMinLevel(s, q){ return s.cap ? Core.minLevel(s, q) : Math.ceil(goalGap(s, q)/s.mult - 1e-9); }
  function extCombo(ids, q){
    if(ids.every(function(id){ return byId(id).cap; })) return Core.comboLevel(ids, q);
    var sum=0; ids.forEach(function(id){ var s=byId(id); sum += s.cap ? Core.room(s, q)/s.mult : goalGap(s, q)/s.mult; });
    return Math.ceil(sum - 1e-9);
  }
  function missingGoal(ids){ for(var i=0;i<ids.length;i++){ if(!byId(ids[i]).cap && !hasGoal(ids[i])) return ids[i]; } return null; }
  function extOptimize(want, dest, level, q, step){
    if(want.every(function(id){ return byId(id).cap; })) return Core.optimize(want, dest, level, q, step);
    var p = zeroMap(), used = 0;
    want.forEach(function(id){ var n = extNeed(byId(id), level, q, step); p[id]=n; used += n; });
    used = Core.roundStep(used, step);
    if(used > 100 + 1e-9) return {ok:false, need:used};
    var left = Core.roundStep(100-used, step);
    var targets = dest.filter(function(id){ return want.indexOf(id)<0; });
    if(!targets.length && dest.length) targets = dest.slice();
    if(targets.length){
      var each = Core.floorStep(left/targets.length, step), given=0;
      targets.forEach(function(id,i){
        var add = (i===targets.length-1) ? Core.roundStep(left-given, step) : each;
        p[id] = Core.roundStep(p[id]+add, step); given = Core.roundStep(given+add, step);
      });
      left = 0;
    }
    return {ok:true, pct:p, left:left, used:used};
  }
  function quest(){ return state.quest==="custom" ? state.custom : QUESTS[state.quest]; }
  function fmtPct(v){ return nf2.format(v)+"%"; }
  function clampPct(v){ v=+v; if(!isFinite(v)||v<0) v=0; if(v>100) v=100; return Core.roundStep(v, state.step); }
  function total(){ var t2=0; STATS.forEach(function(s){t2+=state.pct[s.id];}); return Core.roundStep(t2, 0.01); }
  var toastT;
  function toast(msg){ var el=$("hc-toast"); el.textContent=msg; el.classList.add("show"); clearTimeout(toastT); toastT=setTimeout(function(){el.classList.remove("show");},2600); }

  // ---------- textos fixos ----------
  function applyStatic(){
    root.setAttribute("lang", LANG);
    root.querySelectorAll("[data-hc-t]").forEach(function(el){ el.textContent = t(el.getAttribute("data-hc-t")); });
    root.querySelectorAll("[data-hc-title]").forEach(function(el){ el.title = t(el.getAttribute("data-hc-title")); });
    root.querySelectorAll("[data-hc-aria]").forEach(function(el){ el.setAttribute("aria-label", t(el.getAttribute("data-hc-aria"))); });
    if(!resetBtn.classList.contains("confirm")) resetBtn.textContent = t("reset"); else resetBtn.textContent = t("resetConfirm");
    var capIds = STATS.filter(function(s){return s.cap;}).map(function(s){return sname(s.id);});
    var capList = capIds.slice(0,-1).join(LANG==="zh-CN" ? "、" : ", ") + t("and") + capIds[capIds.length-1];
    $("hc-foot").textContent = t("footer", {cap:nf0.format(CAP), names:capList});
  }

  // ---------- construção dos cards ----------
  var statsBox = $("hc-stats");
  STATS.forEach(function(s){
    var el = document.createElement("article");
    el.className = "stat"; el.dataset.stat = s.id;
    el.innerHTML =
      '<div class="row1"><div><div class="sname"></div><div class="smult"></div></div>'+
      '<div class="stepper"><button type="button" class="step" data-d="-1">−</button>'+
      '<input class="pct" type="number" min="0" max="100" step="0.1" inputmode="decimal">'+
      '<span class="pctsign">%</span><button type="button" class="step" data-d="1">+</button></div></div>'+
      '<div class="val"><b class="v"></b><span class="cap"></span><span class="badge" hidden></span></div>'+
      '<p class="detail"></p>'+
      (s.cap ? '<div class="bar"><span></span></div><div class="needline"><span class="needtxt"></span><button type="button" class="btn mini usefull"></button></div>'
             : '<div class="needline" hidden><span class="needtxt"></span><button type="button" class="btn mini usefull"></button></div>');
    statsBox.appendChild(el);
    var inp = el.querySelector(".pct");
    inp.addEventListener("change", function(){ state.pct[s.id]=clampPct(inp.value); update(); });
    inp.addEventListener("input", function(){ var v=+inp.value; if(isFinite(v)&&inp.value!==""){ state.pct[s.id]=clampPct(v); update(true); } });
    el.querySelectorAll(".step").forEach(function(b){
      b.addEventListener("click", function(ev){ var d=+b.dataset.d*(ev.shiftKey?5:1); state.pct[s.id]=clampPct(state.pct[s.id]+d); update(); });
    });
    var uf = el.querySelector(".usefull");
    if(uf) uf.addEventListener("click", function(){
      var n = extNeed(s, state.level, quest(), state.step);
      if(isNaN(n)) return;
      state.pct[s.id] = isFinite(n) ? Math.min(100,n) : 100; update();
    });
  });
  function labelCards(){
    STATS.forEach(function(s){
      var el = statsBox.querySelector('[data-stat="'+s.id+'"]'), n = sname(s.id);
      el.querySelector(".sname").textContent = n;
      el.querySelector(".smult").textContent = "× "+nf2.format(s.mult)+" · "+(s.cap ? t("capOf",{cap:nf0.format(CAP)}) : t("noCap"));
      var st = el.querySelectorAll(".step");
      st[0].setAttribute("aria-label", t("dec",{n:n})); st[0].title = t("stepDec");
      st[1].setAttribute("aria-label", t("inc",{n:n})); st[1].title = t("stepInc");
      el.querySelector(".pct").setAttribute("aria-label", t("pctOf",{n:n}));
    });
  }
  // chips
  function buildChips(boxId, list, key, filter){
    var box=$(boxId); box.innerHTML="";
    STATS.filter(filter).forEach(function(s){
      var c=document.createElement("button"); c.type="button"; c.className="chip"; c.textContent=sname(s.id);
      c.setAttribute("aria-pressed", state[key].indexOf(s.id)>=0 ? "true":"false");
      c.addEventListener("click", function(){
        var i=state[key].indexOf(s.id); if(i>=0) state[key].splice(i,1); else state[key].push(s.id);
        c.setAttribute("aria-pressed", i>=0?"false":"true");
        if(key==="want"){ renderGoals(); update(); } else { save(); renderCombo(); }
      });
      box.appendChild(c);
    });
  }
  function buildAllChips(){
    buildChips("hc-want", state.want, "want", function(){return true;});
    buildChips("hc-dest", state.dest, "dest", function(){return true;});
  }
  // quest
  function setQuest(id){ state.quest=id; $("hc-quest").value=id; renderQuest(); update(); }
  function renderQuest(){
    var q=quest(), list=$("hc-qlist"), seg=$("hc-qseg"), isC=state.quest==="custom";
    seg.innerHTML="";
    ["damage","wizardry","tank","custom"].forEach(function(id){
      var b=document.createElement("button"); b.type="button"; b.setAttribute("role","radio");
      b.textContent = id==="custom" ? t("customShort") : QNAMES[id]; b.title=qname(id);
      b.setAttribute("aria-checked", state.quest===id?"true":"false");
      b.addEventListener("click", function(){ setQuest(id); });
      seg.appendChild(b);
    });
    $("hc-qedit").hidden = isC;
    $("hc-qnote").textContent = isC
      ? (state.customBase ? t("qBased",{q:QNAMES[state.customBase]}) : t("qCustom",{hp:sname("hp")}))
      : t("qFixed");
    list.innerHTML=""; list.classList.toggle("view", !isC);
    var none=[];
    STATS.forEach(function(s){
      if(!isC && !(q[s.id]>0)){ none.push(sname(s.id)); return; }
      var li=document.createElement("li");
      var label=document.createElement("span"); label.textContent=sname(s.id); li.appendChild(label);
      if(isC){
        var i=document.createElement("input"); i.type="number"; i.min="0"; i.step="1"; i.value=q[s.id]; i.setAttribute("aria-label",t("bonusOf",{n:sname(s.id)}));
        i.addEventListener("change", function(){ var v=+i.value; if(!isFinite(v)||v<0) v=0; v=Math.floor(v); if(s.cap&&v>CAP) v=CAP; state.custom[s.id]=v; i.value=v; update(); });
        li.appendChild(i);
      } else { var b=document.createElement("strong"); b.textContent=nf0.format(q[s.id])+(s.cap?"":"%"); li.appendChild(b); }
      list.appendChild(li);
    });
    $("hc-qnone").textContent = (!isC && none.length) ? t("qNone",{list:none.join(", ")}) : "";
  }
  $("hc-qedit").addEventListener("click", function(){
    if(!QUESTS[state.quest]) return;
    state.customBase=state.quest; state.custom=Object.assign({}, QUESTS[state.quest]);
    setQuest("custom"); toast(t("copiedCustom"));
  });

  // ---------- metas (status sem teto marcados em "Quero full em") ----------
  function renderGoals(){
    var box=$("hc-goals"); box.innerHTML="";
    state.want.filter(function(id){ return !byId(id).cap; }).forEach(function(id){
      var s=byId(id), g=state.goal[id], n=sname(id);
      var d=document.createElement("div"); d.className="goal";
      d.innerHTML='<div class="goal-title"></div>'+
        '<div class="goal-row">'+
          '<label><span class="gl-other"></span><input type="number" class="g-other" min="0" max="1000" step="1" inputmode="numeric"></label>'+
          '<label><span class="gl-meta"></span><input type="number" class="g-meta" min="1" max="1000" step="1" inputmode="numeric"></label>'+
        '</div>'+
        '<div class="goal-calc"><span class="gl-game"></span><input type="number" class="g-game" min="0" max="1000" step="1" inputmode="numeric"><button type="button" class="btn mini g-btn"></button></div>'+
        '<p class="hint goal-help"></p>';
      d.querySelector(".goal-title").textContent=t("goalTitle",{n:n});
      d.querySelector(".gl-other").textContent=t("goalOther");
      d.querySelector(".gl-meta").textContent=t("goalMeta");
      d.querySelector(".gl-game").textContent=t("goalGame");
      d.querySelector(".g-btn").textContent=t("goalCalc");
      d.querySelector(".goal-help").textContent=t("goalHelp");
      var io=d.querySelector(".g-other"), im=d.querySelector(".g-meta"), ig=d.querySelector(".g-game");
      io.value = g.other===""? "" : g.other; im.value = g.meta;
      io.setAttribute("aria-label", t("goalOther")+" · "+n); im.setAttribute("aria-label", t("goalMeta")+" · "+n); ig.setAttribute("aria-label", t("goalGame")+" · "+n);
      io.addEventListener("change", function(){ var v=io.value===""?"":Math.max(0,Math.floor(+io.value)); if(v!=="" && !isFinite(v)) v=""; g.other=v; io.value=v; update(); });
      im.addEventListener("change", function(){ var v=Math.floor(+im.value); if(!isFinite(v)||v<1) v=100; g.meta=v; im.value=v; update(); });
      d.querySelector(".g-btn").addEventListener("click", function(){
        var G=+ig.value; if(ig.value===""||!isFinite(G)||G<0){ toast(t("goalGameFirst")); return; }
        if(!(state.level>0)){ toast(t("tLevelFirst")); return; }
        var q=quest(), hunt=Math.floor(Core.raw(s,state.level,state.pct[id])+1e-9), other=Math.max(0, Math.round(G - hunt - (q[id]||0)));
        g.other=other; io.value=other; ig.value=""; update(); toast(t("goalCalcOk",{n:n, p:nf0.format(other)+"%"}));
      });
      box.appendChild(d);
    });
  }

  // ---------- render ----------
  function update(skipInputs){
    var q=quest(), L=state.level;
    STATS.forEach(function(s){
      var el=statsBox.querySelector('[data-stat="'+s.id+'"]');
      var p=state.pct[s.id], v=Core.value(s,L,p,q), inp=el.querySelector(".pct");
      inp.step = String(state.step);
      if(!skipInputs || document.activeElement!==inp) inp.value = p;
      var badge=el.querySelector(".badge");
      el.classList.remove("full","waste"); badge.hidden=true; badge.className="badge";
      if(s.cap){
        el.querySelector(".v").textContent = nf0.format(Math.floor(v.total));
        el.querySelector(".cap").textContent = "/ "+nf0.format(CAP);
        el.querySelector(".detail").textContent = t("detailCap",{h:nf0.format(Math.floor(v.hunt)), q:nf0.format(q[s.id]||0)});
        el.querySelector(".bar span").style.width = Math.min(100, v.total/CAP*100)+"%";
        var need=Core.needPct(s,L,q,state.step), nt=el.querySelector(".needtxt"), ub=el.querySelector(".usefull");
        if(v.room<=0){ nt.textContent=t("fullOnlyQuest"); ub.hidden=true; }
        else if(!isFinite(need)){ nt.textContent=t("enterLevel"); ub.hidden=true; }
        else if(need>100){ nt.textContent=t("fullNeeds",{p:fmtPct(need), l:nf0.format(Core.minLevel(s,q))}); ub.hidden=true; }
        else { nt.textContent=t("fullWith",{p:fmtPct(need)}); ub.hidden=false; ub.textContent=t("useP",{p:fmtPct(need)}); }
        if(v.total>=CAP-1e-6 && (p>0 || v.room<=0)){
          el.classList.add("full"); badge.hidden=false; badge.textContent=t("full"); badge.classList.add("full");
          if(isFinite(need) && p>need+1e-9){ el.classList.add("waste"); badge.textContent=t("fullWaste",{p:fmtPct(Core.roundStep(p-need,0.01))}); badge.className="badge waste"; }
        }
      } else {
        el.querySelector(".v").textContent = nf0.format(Math.floor(v.total+1e-9))+"%";
        el.querySelector(".cap").textContent = "";
        el.querySelector(".detail").textContent = t("detailPct",{h:nf2.format(v.hunt), q:nf0.format(q[s.id]||0)});
        var gl=el.querySelector(".needline"), gnt=el.querySelector(".needtxt"), gub=el.querySelector(".usefull");
        if(state.want.indexOf(s.id)>=0 && hasGoal(s.id)){
          var g=state.goal[s.id], inGame=Math.floor(v.total+1e-9)+(+g.other), gneed=extNeed(s,L,q,state.step);
          gl.hidden=false;
          var line=t("goalLine",{t:nf0.format(inGame), m:nf0.format(g.meta)});
          if(goalGap(s,q)<=0){ gnt.textContent=line; gub.hidden=true; }
          else if(!isFinite(gneed)){ gnt.textContent=t("enterLevel"); gub.hidden=true; }
          else if(gneed>100){ gnt.textContent=line+" · "+t("goalNeeds",{p:fmtPct(gneed), l:nf0.format(extMinLevel(s,q))}); gub.hidden=true; }
          else { gnt.textContent=line+" · "+t("fullWith",{p:fmtPct(gneed)}); gub.hidden=false; gub.textContent=t("useP",{p:fmtPct(gneed)}); }
          if(inGame>=+g.meta){
            el.classList.add("full"); badge.hidden=false; badge.textContent=t("full"); badge.classList.add("full");
            if(isFinite(gneed) && p>gneed+1e-9){ el.classList.add("waste"); badge.textContent=t("fullWaste",{p:fmtPct(Core.roundStep(p-gneed,0.01))}); badge.className="badge waste"; }
          }
        } else { gl.hidden=true; }
      }
    });
    var tt=total(), b=$("hc-budget");
    $("hc-total").textContent = nf2.format(tt);
    $("hc-meter").style.width = Math.min(100,tt)+"%";
    b.querySelector(".meter").setAttribute("aria-valuenow", String(Math.min(100,tt)));
    b.classList.toggle("over", tt>100); b.classList.toggle("done", Math.abs(tt-100)<1e-9);
    $("hc-hint").textContent = tt>100 ? t("hintOver",{p:fmtPct(Core.roundStep(tt-100,0.01))}) :
      (Math.abs(tt-100)<1e-9 ? t("hintDone") : (tt===0 ? t("hintNone") : t("hintLeft",{p:fmtPct(Core.roundStep(100-tt,0.01))})));
    renderAlerts(); renderLevels(); renderCombo(); save();
  }
  function renderAlerts(){
    var q=quest(), L=state.level, box=$("hc-alerts"), out=[], wasteTotal=0;
    if(!(L>0)){ box.innerHTML='<div class="alert bad">'+t("alLevel")+'</div>'; return; }
    STATS.forEach(function(s){
      if(!s.cap) return;
      var p=state.pct[s.id], need=Core.needPct(s,L,q,state.step);
      if(p>0 && isFinite(need) && p>need+1e-9){
        var w=Core.roundStep(p-need,0.01); wasteTotal+=w;
        out.push('<div class="alert warn">'+t("alWaste",{n:sname(s.id), need:fmtPct(need), p:fmtPct(p), w:fmtPct(w)})+'</div>');
      } else if(p>0 && isFinite(need) && need<=100 && p<need){
        out.push('<div class="alert ok">'+t("alMissing",{n:sname(s.id), need:fmtPct(need), m:fmtPct(Core.roundStep(need-p,0.01))})+'</div>');
      }
    });
    if(wasteTotal>0){
      var dn = names(state.dest)||t("destDefault");
      out.unshift('<div class="alert bad">'+t("alWasteTotal",{w:fmtPct(Core.roundStep(wasteTotal,0.01)), btn:t("trim"), d:dn})+'</div>');
    }
    var tt=total();
    if(tt<100 && tt>0) out.push('<div class="alert ok">'+t("alFree",{p:fmtPct(Core.roundStep(100-tt,0.01))})+'</div>');
    if(!out.length) out.push('<div class="alert ok">'+t("alNoWaste")+'</div>');
    box.innerHTML=out.join("");
  }
  function renderLevels(){
    var q=quest(), L=state.level, tb=$("hc-lvltable"); tb.innerHTML="";
    STATS.filter(function(s){return s.cap;}).forEach(function(s){
      var need=Core.needPct(s,L,q,state.step), ml=Core.minLevel(s,q);
      var tr=document.createElement("tr");
      var needTxt = Core.room(s,q)<=0 ? "0%" : (isFinite(need)? fmtPct(need) : "—");
      var cls = (isFinite(need)&&need<=100) ? "okc" : "badc";
      tr.innerHTML='<td>'+sname(s.id)+'</td><td class="'+cls+'">'+needTxt+'</td><td>'+nf0.format(ml)+'</td>';
      tb.appendChild(tr);
    });
    STATS.filter(function(s){ return !s.cap && state.want.indexOf(s.id)>=0 && hasGoal(s.id); }).forEach(function(s){
      var need=extNeed(s,L,q,state.step), tr=document.createElement("tr");
      var needTxt = goalGap(s,q)<=0 ? "0%" : (isFinite(need)? fmtPct(need) : "—");
      var cls = (isFinite(need)&&need<=100) ? "okc" : "badc";
      tr.innerHTML='<td>'+sname(s.id)+' ('+nf0.format(state.goal[s.id].meta)+'%)</td><td class="'+cls+'">'+needTxt+'</td><td>'+nf0.format(extMinLevel(s,q))+'</td>';
      tb.appendChild(tr);
    });
  }
  function renderWantSum(){
    var q=quest(), L=state.level, box=$("hc-wantsum");
    if(!state.want.length){ box.innerHTML=""; return; }
    if(!(L>0)){ box.innerHTML='<p class="hint">'+t("wsLevel")+'</p>'; return; }
    var miss=missingGoal(state.want); if(miss){ box.innerHTML='<p class="hint">'+t("goalMissing",{n:sname(miss)})+'</p>'; return; }
    var sum=0, parts=state.want.map(function(id){ var s=byId(id), n=extNeed(s,L,q,state.step); sum+=n; return sname(id)+" "+fmtPct(n); });
    sum=Core.roundStep(sum,0.01);
    var ok=sum<=100+1e-9, lv=extCombo(state.want,q);
    box.innerHTML='<div class="alert '+(ok?'ok':'bad')+'">'+parts.join(" + ")+' = <b>'+fmtPct(sum)+'</b>. '+
      (ok ? t("wsOk",{p:fmtPct(Core.roundStep(100-sum,0.01))}) : t("wsNo",{l:nf0.format(L), lv:nf0.format(lv)}))+'</div>';
  }
  function renderCombo(){
    renderWantSum();
    var q=quest(), L=state.level, box=$("hc-combo");
    if(state.want.length<1){ box.innerHTML='<p class="hint">'+t("comboHint",{want:t("wantFull")})+'</p>'; return; }
    var miss=missingGoal(state.want); if(miss){ box.innerHTML='<p class="hint">'+t("goalMissing",{n:sname(miss)})+'</p>'; return; }
    var lv=extCombo(state.want,q), nm=state.want.map(sname).join(" + ");
    var ok = L>=lv;
    box.innerHTML='<div class="alert '+(ok?'ok':'warn')+'"><b>'+nm+'</b> '+(state.want.length>1?t("comboMany"):t("comboOne"))+' '+t("comboFrom",{lv:nf0.format(lv)})+
      (ok ? t("comboReady") : t("comboMissing",{n:nf0.format(lv-L)}))+'</div>';
  }

  // ---------- ações ----------
  $("hc-level").addEventListener("input", function(){
    var v=Math.floor(+this.value); if(!isFinite(v)||v<0) v=0; if(v>5000) v=5000; state.level=v; update(true);
  });
  $("hc-level").addEventListener("change", function(){ this.value=state.level; });
  $("hc-quest").addEventListener("change", function(){ setQuest(this.value); });
  $("hc-stepsel").addEventListener("change", function(){
    state.step=+this.value; STATS.forEach(function(s){ state.pct[s.id]=clampPct(state.pct[s.id]); }); update();
  });
  $("hc-zero").addEventListener("click", function(){ state.pct=zeroMap(); update(); toast(t("tZero")); });
  $("hc-scale").addEventListener("click", function(){
    var tt=total(); if(tt<=0){ toast(t("tScaleFirst")); return; }
    var ids=STATS.map(function(s){return s.id;}).filter(function(id){return state.pct[id]>0;}), acc=0, big=ids[0];
    ids.forEach(function(id){ if(state.pct[id]>state.pct[big]) big=id; });
    ids.forEach(function(id){ if(id!==big){ state.pct[id]=Core.floorStep(state.pct[id]/tt*100,state.step); acc+=state.pct[id]; } });
    state.pct[big]=Core.roundStep(100-acc,state.step); update(); toast(t("tScaled"));
  });
  $("hc-example").addEventListener("click", function(){
    state.level=170; state.quest="damage"; state.pct=zeroMap();
    state.pct.hp=75.3; state.pct.excellent=22.9; state.pct.critical=1; state.pct.recovery=0.8;
    syncTop(); renderQuest(); update(); toast(t("tExample"));
  });
  $("hc-copy").addEventListener("click", function(){
    var q=quest(), lines=[t("copyHead",{l:state.level, q:qname(state.quest)})];
    STATS.forEach(function(s){ var p=state.pct[s.id]; if(p>0){ var v=Core.value(s,state.level,p,q);
      lines.push(sname(s.id)+": "+fmtPct(p)+" → "+(s.cap? nf0.format(Math.floor(v.total)) : nf0.format(Math.floor(v.total+1e-9))+"%")); }});
    var txt=lines.join("\n");
    function fallback(){ var ta=document.createElement("textarea"); ta.value=txt; ta.style.position="absolute"; ta.style.left="-9999px"; root.appendChild(ta); ta.select();
      try{ document.execCommand("copy"); toast(t("tCopied")); }catch(e){ toast(t("tCopyFail")); } root.removeChild(ta); }
    if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function(){toast(t("tCopied"));}, fallback); else fallback();
  });
  $("hc-opt").addEventListener("click", function(){
    var box=$("hc-optres"), L=state.level, q=quest();
    if(!(L>0)){ box.innerHTML='<div class="alert bad">'+t("optLevel")+'</div>'; return; }
    if(!state.want.length && !state.dest.length){ box.innerHTML='<div class="alert bad">'+t("optPick")+'</div>'; return; }
    var miss=missingGoal(state.want); if(miss){ box.innerHTML='<div class="alert bad">'+t("goalMissing",{n:sname(miss)})+'</div>'; return; }
    var r=extOptimize(state.want, state.dest, L, q, state.step);
    if(!r.ok){
      var lv=extCombo(state.want,q);
      box.innerHTML='<div class="alert bad">'+t("optNo",{l:nf0.format(L), p:fmtPct(r.need), lv:nf0.format(lv)})+'</div>'; return;
    }
    state.pct=r.pct; update();
    box.innerHTML='<div class="alert ok">'+t("optOk",{list:state.want.map(function(id){return sname(id)+' '+fmtPct(r.pct[id]);}).join(", ")})+
      (r.left>0 ? t("optLeft",{p:fmtPct(r.left)}) : t("optRest",{d:names(state.dest)}))+'</div>';
  });
  $("hc-trim").addEventListener("click", function(){
    var q=quest(), L=state.level, freed=0;
    if(!(L>0)){ toast(t("tLevelFirst")); return; }
    STATS.forEach(function(s){ if(!s.cap) return; var need=Core.needPct(s,L,q,state.step);
      if(isFinite(need) && state.pct[s.id]>need){ freed+=state.pct[s.id]-need; state.pct[s.id]=need; } });
    freed=Core.roundStep(freed,state.step);
    if(freed<=0){ toast(t("tNoTrim")); return; }
    var targets=state.dest.slice();
    if(!targets.length){ update(); toast(t("tFreed",{p:fmtPct(freed)})); return; }
    var each=Core.floorStep(freed/targets.length,state.step), given=0;
    targets.forEach(function(id,i){ var add=(i===targets.length-1)?Core.roundStep(freed-given,state.step):each; state.pct[id]=clampPct(state.pct[id]+add); given+=add; });
    update(); toast(t("tMoved",{p:fmtPct(freed), d:names(targets)}));
  });
  var resetBtn=$("hc-reset"), resetT;
  function disarm(){ resetBtn.classList.remove("confirm"); resetBtn.textContent=t("reset"); }
  resetBtn.addEventListener("click", function(){
    if(!resetBtn.classList.contains("confirm")){
      resetBtn.classList.add("confirm"); resetBtn.textContent=t("resetConfirm");
      clearTimeout(resetT); resetT=setTimeout(disarm,4000); return;
    }
    clearTimeout(resetT); disarm();
    state.level=0; state.quest="damage"; state.step=0.1; state.pct=zeroMap(); state.custom=zeroMap();
    state.want=[]; state.dest=[]; state.customBase=""; state.goal=emptyGoals();
    try{ localStorage.removeItem(KEY); }catch(e){}
    root.querySelectorAll("#hc-want .chip, #hc-dest .chip").forEach(function(c){ c.setAttribute("aria-pressed","false"); });
    $("hc-optres").innerHTML="";
    renderGoals(); syncTop(); renderQuest(); update(); toast(t("tReset"));
  });
  function syncTop(){ $("hc-level").value=state.level; $("hc-quest").value=state.quest; $("hc-stepsel").value=String(state.step); }

  // ---------- idioma ----------
  function renderAll(){
    makeFormats(); applyStatic(); labelCards(); buildAllChips(); renderGoals(); syncTop(); renderQuest(); update();
  }
  function setLang(l){
    var n = normLang(l); if(!n || n===LANG) return;
    LANG = n; $("hc-optres").innerHTML=""; renderAll();
  }
  injectStyle();
  renderAll();

  // segue o idioma do site (atributo lang do <html>)
  try{
    new MutationObserver(function(){ setLang(document.documentElement.getAttribute("lang")); })
      .observe(document.documentElement, {attributes:true, attributeFilter:["lang"]});
  }catch(e){}

  // ======================= API p/ o site =======================
  function tabLabel(l){ var n=normLang(l)||LANG; return (I18N[n]||I18N["pt-BR"]).tab; }
  window.HunterHuntCalc = {
    el: root,
    setLang: setLang,
    getLang: function(){ return LANG; },
    tabLabel: tabLabel
  };

  // ======================= INTEGRAÇÃO COM O SITE =======================
  // O site recria o #nav a cada nav(); por isso a aba é adicionada aqui, envolvendo
  // as versões finais de nav() e render() (depois de enhancements.js e medusa-timeline.js).
  var TAB = "huntCalc";
  var titleEl = document.createElement("div");
  titleEl.className = "title";
  titleEl.innerHTML = '<span class="hc-title-text"></span>';
  function siteLang(){ try{ return (typeof S!=="undefined" && S && S.lang) || document.documentElement.getAttribute("lang"); }catch(e){ return document.documentElement.getAttribute("lang"); } }
  function syncTitle(){ titleEl.querySelector(".hc-title-text").textContent = tabLabel(LANG).toUpperCase(); }

  if(typeof nav==="function" && typeof render==="function"){
    var prevNav = nav;
    nav = function(){
      var r = prevNav.apply(this, arguments);
      try{
        var n = document.getElementById("nav");
        if(n){
          var b = n.querySelector('[data-t="'+TAB+'"]');
          if(!b){
            b = document.createElement("button");
            b.type = "button"; b.className = "tab"; b.setAttribute("data-t", TAB);
            b.onclick = function(){ S.tab = TAB; nav(); render(); };
            var hunt = n.querySelector('[data-t="hunt"]');
            if(hunt && hunt.parentNode===n) n.insertBefore(b, hunt.nextSibling); else n.appendChild(b);
          }
          b.textContent = tabLabel(siteLang());
          b.classList.toggle("active", S.tab===TAB);
        }
      }catch(e){ console.warn("Calculadora de Hunt (aba):", e); }
      return r;
    };

    var prevRender = render;
    render = function(){
      if(S.tab !== TAB) return prevRender.apply(this, arguments);
      var main = document.getElementById("main");
      if(!main) return;
      setLang(siteLang());
      syncTitle();
      // só remonta se outra aba tiver trocado o conteúdo (preserva foco e digitação)
      if(titleEl.parentNode!==main || root.parentNode!==main || main.children.length!==2){
        main.innerHTML = "";
        main.appendChild(titleEl);
        main.appendChild(root);
      }
    };

    // se o login já tiver montado o menu antes deste arquivo carregar
    try{ if(document.getElementById("nav") && document.getElementById("nav").children.length) nav(); }catch(e){}
  } else {
    console.warn("Calculadora de Hunt: nav()/render() do site não encontrados.");
  }
  syncTitle();
})();
