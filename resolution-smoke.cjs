const fs = require("fs"), vm = require("vm");
const source = fs.readFileSync("game.js", "utf8"), code = source.slice(source.indexOf("// Resolução final da fase"));
const dataNodes = new Map();
function node() { return { textContent: "", innerHTML: "", hidden: false, attributes: new Set(), listeners: {}, classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } }, focus() {}, addEventListener(type, callback) { (this.listeners[type] ||= []).push(callback); }, removeAttribute(name) { this.attributes.delete(name); } }; }
const dialog = Object.assign(node(), { open: true, showModal() { this.open = true; }, close() { this.open = false; }, querySelector(selector) { const id = { ".resolution-diagnostic":"diagnostic", ".resolution-graph-slot":"graph", ".resolution-construction-slot":"construction", ".resolution-progress-track":"progress", ".resolution-step-counter":"counter" }[selector]; return getNode(id); } });
function getNode(id) { if (!dataNodes.has(id)) dataNodes.set(id, node()); return dataNodes.get(id); }
const phases = [
  {index:0,T:8,a:-1,b:8,c:0,startX:0,endX:8},
  {index:1,T:6,a:-2,b:12,c:0,startX:0,endX:6},
  {index:2,h:4,H:16,a:-1,b:8,c:0,startX:0,endX:4},
  {index:3,r1:2,r2:8,a:-1,b:10,c:-16,xv:5,Hmax:9,startX:2,endX:8},
  {index:4,xv:2,yv:16,y0:12,a:-1,b:4,c:12,landing:6,startX:0,endX:6}
];
const context = {
  console, Math, Number, Object, Array, String, Set, TOLERANCE:.01, PHASE_NAMES:["Decolagem","Torre no chão","Torre de rádio","Duas torres","Chefão"],
  fmt:n=>String(Number(n.toFixed(2))), parseNumericAnswer:s=>Number(String(s).replace(",",".")), closeEnough:(a,b)=>Number.isFinite(a)&&Math.abs(a-b)<=.01,
  rootPair:(a,b,c)=>{const d=b*b-4*a*c;return d<0?[]:[(-b-Math.sqrt(d))/(2*a),(-b+Math.sqrt(d))/(2*a)].sort((x,y)=>x-y);},
  escapeHTML:s=>String(s).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[ch])), resolutionZeroMarkup:s=>s,
  polynomialMarkup:(a,b,c)=>`<span class="math">f(x) = ${a}x² + ${b}x + ${c}</span>`, phases, document:{activeElement:{}},
  ui:{solutionDialog:dialog,solutionBody:getNode("body"),hintButton:{disabled:false,classList:{add(){}}},game:{classList:{contains(){return false;}}}},
  $:id=>id==="solution-dialog"?dialog:getNode(id), renderHud(){}, currentTeamIndex(){return 0;}, newPhase(i){return phases[i];}, renderPhase(){}, showResults(){this.didShowResults=true;}
};
vm.createContext(context); vm.runInContext(code,context);
const assert=(value,message)=>{if(!value) throw new Error(message);};
for (let i=0;i<phases.length;i++) {
  const p=phases[i];
  for (const success of [false,true]) {
    context.game={phase:p,phaseIndex:i,coefficients:{a:String(p.a),b:String(p.b),c:String(p.c)},answeredBonus:false,batteries:success?3:0,mode:"solo",names:["Piloto"],pendingTeam:0,pendingPoints:10,phaseFinished:true,resolutionSuccess:success,resolutionPreview:false,lastCalculationAttempt:null};
    p.lastAttempt=success?null:{a:1,b:0,c:1,destination:Math.max(0,(p.endX||p.landing)-1)};
    context.game.resolutionPhase=p; context.game.resolutionStepIndex=0; context.game.resolutionLineIndex=0;
    const html=context.readSolution(p,success,false), steps=context.resolutionStepData(p);
    assert(html.includes("resolution-graph-slot")&&html.includes("resolution-construction-slot"),`gráfico/função ausente na fase ${i+1}`);
    assert(html.includes(success?"Missão cumprida":"Não foi desta vez"),`cabeçalho incorreto na fase ${i+1}`);
    assert(!html.includes("NaN"),`valor inválido na fase ${i+1}`);
    assert(steps.length>=6,`passos insuficientes na fase ${i+1}`);
    assert(steps.every(step=>step.lines.length<=7),`mais de 7 linhas na fase ${i+1}`);
    assert(steps.every(step=>step.lines.every(line=>!/[;✓✗▶▼]/.test(line.text+line.note)&&! /\(\(−1\)\)/.test(line.text))),`símbolo ou pontuação proibida na fase ${i+1}`);
    context.ui.solutionDialog.open=true; context.ui.solutionBody.innerHTML=html;
    for (let si=0;si<steps.length;si++) for (let li=0;li<steps[si].lines.length;li++) {
      context.game.resolutionStepIndex=si; context.game.resolutionLineIndex=li; context.renderResolutionStep();
      assert(!getNode("solution-step-content").innerHTML.includes("NaN"),`número inválido renderizado na fase ${i+1}, passo ${si+1}`);
      assert(getNode("graph").innerHTML.includes("resolution-graph"),`gráfico não renderizado na fase ${i+1}, passo ${si+1}`);
      assert(getNode("construction").innerHTML.includes("resolution-construction-line"),`função não renderizada na fase ${i+1}, passo ${si+1}`);
      assert(!getNode("construction").innerHTML.includes(">?</span>"),`marcador de interrogação visível na função da fase ${i+1}`);
      assert((getNode("solution-step-content").innerHTML.match(/resolution-notebook-row/g)||[]).length===steps[si].lines.length,`o passo ${si+1} não mostra todas as linhas juntas`);
    }
  }
}
const p=phases[0]; p.T=10;
context.game={phase:p,phaseIndex:0,resolutionPhase:p,coefficients:{a:"-2",b:"20",c:"0"},phaseFinished:true,resolutionSuccess:true,resolutionPreview:false,batteries:1,mode:"solo",names:["Piloto"],pendingPoints:5,pendingTeam:0};
const lateSteps=context.resolutionStepData(p);
assert(lateSteps[4].lines.at(-1).text==="b = 20","b não acompanhou o valor real escolhido para a");
assert(lateSteps[4].lines[1].text==="200 = 10b"&&lateSteps[4].lines[2].text==="b = 200 ÷ 10","isolamento algébrico incorreto para a = −2");
assert(lateSteps[3].lines[3].text==="f(10) = (−2) × 100 + 10 × b","linha de cálculo da torre incorreta para a = −2");
context.game.coefficients={a:"-1",b:"10",c:"0"};
const sampleSteps=context.resolutionStepData(p);
assert(sampleSteps[3].lines[3].text==="f(10) = (−1) × 100 + 10 × b","linha de exemplo do passo da torre incorreta");
assert(sampleSteps[4].lines.map(line=>line.text).join("|")==="0 = −100 + 10b|100 = 10b|b = 100 ÷ 10|b = 10","sequência de cálculo do b incorreta");
assert(sampleSteps[5].lines[0].text==="f(10) = −(10²) + 10 × 10","linha inicial da conferência incorreta");
assert(context.resolutionConstruction(p,2,{a:-1,b:10,c:0},false).includes("is-zero"),"o zero do coeficiente c não recebeu estilo numérico próprio");
for (const [a,b] of [[-1,10],[-2,20],[-3,30]]) {
  context.game.coefficients={a:String(a),b:String(b),c:"0"};
  const variantSteps=context.resolutionStepData(p), expectedA=String(a).replace("-","−"), expectedTerm=a===-1?"−x²":`${expectedA}x²`;
  assert(variantSteps[1].lines.length===1&&variantSteps[1].lines[0].note.includes("O coeficiente [[a]] precisa ser negativo")&&variantSteps[1].lines[0].note.includes(`[[a]] = ${expectedA}`)&&variantSteps[1].lines[0].note.includes(`o termo com x² fica ${expectedTerm}`),`step 2 explanation did not follow a=${a}`);
  assert(variantSteps[3].lines[3].text===`f(10) = (${expectedA}) × 100 + 10 × b`,`tower calculation did not follow a=${a}`);
  assert(variantSteps[4].lines.at(-1).text===`b = ${b}`,`b calculation did not follow a=${a}`);
  assert(variantSteps[5].lines.at(-1).text==="f(10) = 0","final check did not confirm the alternative answer");
  context.game.resolutionPhase=p; context.game.resolutionStepIndex=1; context.game.resolutionLineIndex=0; context.ui.solutionDialog.open=true;
  context.renderResolutionStep();
  const renderedStep=getNode("solution-step-content").innerHTML;
  assert(renderedStep.includes(`<span class="resolution-variable-accent">a</span> = ${expectedA}`)&&!renderedStep.includes('<div class="resolution-equation math">a &lt; 0</div>'),`rendered step 2 did not style a=${a} or retained the redundant inequality`);
}
const p2=phases[1];
context.game={phase:p2,phaseIndex:1,resolutionPhase:p2,coefficients:{a:String(p2.a),b:String(p2.b),c:"0"},phaseFinished:true,resolutionSuccess:true,resolutionPreview:false,batteries:1,mode:"teams",names:["Equipe"],pendingPoints:20,pendingTeam:0};
const p2Steps=context.resolutionStepData(p2);
assert(p2Steps[6].title.includes("mesmas raízes, outra curva")&&p2Steps[6].lines.some(line=>line.text.startsWith("g(x) = ")),"o extra da fase 2 não explica a comparação entre curvas");
context.game.resolutionStepIndex=2; context.renderResolutionStep();
assert(getNode("solution-step-content").innerHTML.includes("resolution-variable-x")&&getNode("solution-step-content").innerHTML.includes("·")&&!getNode("solution-step-content").innerHTML.includes(" × "),"x variável e multiplicação não foram diferenciados visualmente");
const p3=phases[2];
context.game={phase:p3,phaseIndex:2,resolutionPhase:p3,coefficients:{a:String(p3.a),b:String(p3.b),c:String(p3.c)},phaseFinished:true,resolutionSuccess:true,resolutionPreview:false,batteries:1,mode:"solo",names:["Piloto"],pendingPoints:20,pendingTeam:0};
const p3Steps=context.resolutionStepData(p3);
assert(p3Steps[1].assembly.includes("f(4) = 16")&&p3Steps[3].lines.at(-1).text.endsWith("= 0"),"a pista do vértice ou a conta de c ficou incompleta");
assert(context.resolutionGraph(p3,p3.a,p3.b,p3.c,2,false).includes("resolution-height-guide"),"o gráfico não indica a altura do vértice");
function finishPhase(success,batteries) {
  p.T=8; p.lastAttempt=success?null:{a:1,b:0,c:1,destination:0};
  context.game={phase:p,questionSnapshot:p,phaseIndex:0,coefficients:{a:"-1",b:"8",c:"0"},answeredBonus:false,batteries,mode:"solo",names:["Piloto"],pendingTeam:0,pendingPoints:success?10:0,phaseScored:true,phaseResults:[],scores:[0],lastCalculationAttempt:null,phaseFinished:false};
  context.ui.solutionDialog.open=false; context.endPhase(success,"smoke");
  return context.ui.solutionBody.innerHTML;
}
const first=finishPhase(true,3);
assert(first.includes("Missão cumprida")&&first.includes("de primeira"),"Fase 1 não concluiu na primeira bateria");
assert(context.game.scores[0]===10,"pontuação do acerto inicial mudou");
const third=finishPhase(true,1);
assert(third.includes("Missão cumprida")&&third.includes("na 3ª bateria"),"Fase 1 não concluiu na terceira bateria");
const failed=finishPhase(false,0);
assert(failed.includes("Não foi desta vez")&&failed.includes("Uma resposta certa"),"Fase 1 sem baterias não exibiu a resolução de exemplo");
assert(failed.includes("O a era positivo")&&!failed.includes("Tentar fase novamente"),"diagnóstico ou avanço do erro incorreto");
context.game.resolutionSuccess=true; context.game.resolutionStepIndex=0; context.game.resolutionLineIndex=0;
context.ui.solutionDialog.open=true; context.ui.solutionBody.innerHTML=context.readSolution(p,true,false); context.renderResolutionStep();
assert(getNode("graph").innerHTML.includes("resolution-graph"),"gráfico não renderizado");
assert(getNode("construction").innerHTML.includes("resolution-coefficient-box"),"função em construção não renderizada");
context.game.resolutionStepIndex=0; context.game.resolutionLineIndex=0; context.continueFromSolution();
assert(context.game.resolutionStepIndex===1&&context.game.resolutionLineIndex===0,"um clique não avançou exatamente um passo");
context.moveResolutionStep(-1);
assert(context.game.resolutionStepIndex===0,"voltar não retornou ao passo anterior");
context.game={phase:p,resolutionPhase:p,phaseIndex:0,coefficients:{a:"-1",b:"8",c:"0"},phaseFinished:false,resolutionSuccess:false,resolutionPreview:true,mode:"solo",names:["Piloto"]};
context.ui.solutionDialog.open=true; context.ui.solutionBody.innerHTML=context.readSolution(p,false,true); context.game.resolutionStepIndex=0;
for(let i=0;i<6;i++) context.continueFromSolution();
assert(context.game.resolutionStepIndex===6&&getNode("solution-continue").textContent==="Fechar","prévia não percorreu cada passo antes de fechar");
context.continueFromSolution();
assert(!context.ui.solutionDialog.open&&context.game.phaseIndex===0,"fechar a prévia alterou a fase ativa");
const css=fs.readFileSync("style.css","utf8");
assert(css.includes("--resolution-paper:#14213d")&&css.includes("--resolution-paper:#f7fbff"),"paleta da resolução ausente em um dos temas");
assert(css.includes("@media(prefers-reduced-motion:reduce)"),"tratamento de movimento reduzido ausente");
function luminance(hex) { const [r,g,b]=hex.slice(1).match(/../g).map(value=>parseInt(value,16)/255).map(value=>value<=.04045?value/12.92:((value+.055)/1.055)**2.4); return .2126*r+.7152*g+.0722*b; }
function contrast(foreground,background) { const a=luminance(foreground),b=luminance(background); return (Math.max(a,b)+.05)/(Math.min(a,b)+.05); }
for(const [foreground,background] of [["#eef6ff","#14213d"],["#c5d6e3","#14213d"],["#70ecdc","#14213d"],["#ffd979","#1b2e4a"],["#10243c","#4fe0cf"],["#ff9eae","#14213d"],["#14213d","#f6fbff"],["#40566b","#f6fbff"],["#075d54","#f6fbff"],["#684900","#ffffff"],["#374b60","#eaf6fb"],["#ffffff","#075d54"],["#ffffff","#064e48"],["#064c45","#d8f3eb"],["#8a2338","#f6fbff"]]) assert(contrast(foreground,background)>=7,`contraste abaixo de 7:1 para ${foreground} sobre ${background}`);
console.log("Resolução validada: 5 fases, acertos, erro, um clique por passo, gráfico, função e até 7 linhas por passo.");
