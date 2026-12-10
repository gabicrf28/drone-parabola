"use strict";

const AUDIO_VOLUMES = Object.freeze({ click: 0.4, success: 0.6, error: 0.6, music: 0.3 });
const EFFECT_SOURCES = Object.freeze({
  "botao-clique": { path: "audio/botao-clique.mp3", volume: AUDIO_VOLUMES.click },
  "botao-acerto": { path: "audio/botao-acerto.mp3", volume: AUDIO_VOLUMES.success },
  "botao-erro": { path: "audio/botao-erro.mp3", volume: AUDIO_VOLUMES.error }
});
const effectSounds = {};
const warnedMissingSounds = new Set();
let outcomeSoundThisTask = false;
function warnSoundMissing(path) {
  if (warnedMissingSounds.has(path)) return;
  warnedMissingSounds.add(path);
  console.warn("Som não encontrado:", path);
}
for (const [name, config] of Object.entries(EFFECT_SOURCES)) {
  try {
    const audio = new Audio();
    const sound = effectSounds[name] = { audio, path: config.path, volume: config.volume, failed: false };
    audio.preload = "auto";
    audio.volume = config.volume;
    audio.addEventListener("error", () => { sound.failed = true; warnSoundMissing(sound.path); });
    audio.src = config.path;
    audio.load();
  } catch (_) {
    effectSounds[name] = { audio: null, path: config.path, volume: config.volume, failed: true };
    warnSoundMissing(config.path);
  }
}

// Drone Parábola — jogo offline de função quadrática.
// Intervalos sorteados: edite as constantes PHASE_RANGES abaixo.
const PHASE_RANGES = {
  phase1T: [4, 6, 8, 10],
  phase2T: [4, 5, 6, 7, 8, 9, 10, 11, 12],
  phase3H: [3, 4, 5, 6],
  phase3Height: [16, 25],
  phase4Root: [1, 12],
  phase4RootGap: [2, 10], // somente valores pares
  phase5VertexX: [2, 3, 4],
  phase5VertexY: [10, 20]
};
const TOLERANCE = 0.01;
const PAUSA_FEEDBACK = 1200;
const PHASE_POINTS = [10, 20, 20, 20, 30];
const TEAM_PHASE_POINTS = [15, 15, 20, 20, 30];
const PHASE_NAMES = ["Decolagem", "Torre no chão", "Torre de rádio", "Duas torres", "Chefão: a tempestade"];
const PHASE_STORY = [
  { name: "Torre da Praça", place: "Praça central", intro: "A tempestade derrubou o transmissor da praça. Leve o módulo de sinal até lá.", delivery: "A Praça voltou a ter sinal!" },
  { name: "Torre do Mercado", place: "Feira do Mercado", intro: "A feira ficou sem conexão depois da tempestade. Leve um repetidor para os comerciantes.", delivery: "O Mercado voltou a ter sinal!" },
  { name: "Torre do Hospital", place: "Perto do pronto atendimento", intro: "O enlace de emergência caiu, e a equipe médica precisa se comunicar. Leve um rádio até a torre.", delivery: "O Hospital voltou a ter sinal!" },
  { name: "Torre da Escola", place: "Bairro das escolas", intro: "As salas continuam sem rede desde a tempestade. Leve um módulo de conexão até a torre.", delivery: "A Escola voltou a ter sinal!" },
  { name: "Torre do Mirante", place: "Ponto mais alto da cidade", intro: "O repetidor principal caiu, e a cidade toda espera pelo sinal. Leve a última caixa e reconecte a cidade.", delivery: "O Mirante voltou a ter sinal!" }
];
const LESSON_LINES = [
  "Resolva os cálculos e pilote o drone até as torres para restabelecer o sinal da cidade.",
  "O drone voa em forma de parábola, descrita por f(x) = ax² + bx + c.",
  "O sinal de a diz se a parábola abre para cima ou para baixo. As raízes marcam onde o drone toca o chão. O vértice é o ponto mais alto do voo.",
  "Calcule no papel, responda as etapas, digite a, b e c e aperte Voar. A curva só aparece depois do voo.",
  "Quanto antes você acertar, mais pontos ganha. A dica ajuda, mas custa 20% da fase."
];
const LESSON_TITLES = ["Sua missão", "A parábola", "O que cada número faz", "Como funciona cada fase", "Cada bateria conta."];
const MANUAL_SLIDES = [0, 1, 2, 3, 4];
const INTRO_STORY = [
  "Tudo estava tranquilo na cidade, até a tempestade chegar. Os raios derrubaram as torres de sinal e a rede de internet caiu.",
  "Sem internet, o hospital não envia exames, a escola fica sem aula e as famílias não falam com quem está longe. Cada hora sem sinal faz diferença.",
  "Você é piloto de drones da equipe de reparo. Sua missão: levar um equipamento novo até cada torre e religar o sinal da cidade.",
  "As ruas estão bloqueadas, então o drone só pode ir pelo ar. Ele não voa em linha reta: faz uma curva chamada parábola, descrita por f(x) = ax² + bx + c. Quem controla o voo é a matemática.",
  "Em cada missão, você responde perguntas de cálculo, digita os valores de a, b e c e aperta Voar. A curva só aparece depois do voo, então não dá para chutar.",
  "Você tem 3 baterias por fase. Errou, perde uma. Quanto antes acertar, mais pontos ganha. São 100 pontos nas cinco fases. Boa sorte, piloto!"
];
const STORY_TITLES = ["A tempestade", "Cidade sem sinal", "Sua missão", "Voo em parábola", "Calcule antes de voar", "Três baterias"];
const $ = (id) => document.getElementById(id);
const ui = {
  start: $("start-screen"), menu: $("main-menu"), introPrompt: $("intro-prompt"), story: $("story-screen"), lessonArt: $("lesson-art"), game: $("game-screen"), result: $("result-screen"),
  phaseTitle: $("phase-title"),
  scoreboard: $("scoreboard"), batteryList: $("battery-list"),
  missionCopy: $("mission-copy"),
  calcCard: $("calculation-card"), calcQuestions: $("calc-questions"), calcFeedback: $("calc-feedback"), flightCard: $("flight-card"),
  flightFeedback: $("flight-feedback"), hintButton: $("hint-top"), hintCopy: $("hint-copy"), canvas: $("flight-canvas"),
  phaseBriefing: $("phase-briefing"), towerProgress: $("tower-progress"),
  solutionDialog: $("solution-dialog"), solutionBody: $("solution-body"),
  storyLine: $("story-line"), storyTitle: $("story-title"), storyCopy: $("lesson-copy"), storyCounter: $("story-counter"), storyNext: $("story-next"), storySkip: $("story-skip"), storyBackdrop: $("story-backdrop"), teamsDialog: $("teams-dialog"), stageDots: $("stage-dots-holder")
};
let game = null;
let storyIndex = 0;
let storyMode = "narrative";
let manualReturnsToGame = false;
let introReady = false;
let selectedMode = "teams";
let menuSelection = 0;
let audioMuted = false;
let flightAnimation = null;
let idleDroneFrame = null;
let particles = [];
let resizeObserver = null;
let activeTheme = "dark";
let replayFromResult = false;
let replayTeamNames = null;
let resultMenuSelection = 0;
let previousHudScore = null;
let previousHudBatteries = null;
let solutionReturnFocus = null;
const musica = $("background-music");
let musicRequested = false;
let musicPlayPending = false;
let musicFailed = false;
musica.loop = true;
musica.volume = AUDIO_VOLUMES.music;
musica.muted = audioMuted;

function randInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function choose(items) { return items[Math.floor(Math.random() * items.length)]; }
function closeEnough(a, b) { return Number.isFinite(a) && Math.abs(a - b) <= TOLERANCE; }
function fmt(n) {
  if (!Number.isFinite(n)) return "—";
  const rounded = Math.abs(n - Math.round(n)) < 1e-8 ? Math.round(n) : Number(n.toFixed(2));
  return String(rounded).replace(".", ",");
}
function rootPair(a, b, c) {
  const delta = b * b - 4 * a * c;
  if (delta < -1e-8) return [];
  const d = Math.sqrt(Math.max(0, delta));
  return [(-b - d) / (2 * a), (-b + d) / (2 * a)].sort((x, y) => x - y);
}
function newPhase(index, avoidBossValues = []) {
  switch (index) {
    case 0: {
      const T = choose(PHASE_RANGES.phase1T);
      return { index, T, a: -1, b: T, c: 0, startX: 0, endX: T, calc: [{ label: "Qual deve ser o sinal de a?", answers: [-1] }] };
    }
    case 1: {
      const T = choose(PHASE_RANGES.phase2T); const a = choose([-1, -2]);
      return { index, T, a, b: -a * T, c: 0, startX: 0, endX: T, calc: [{ label: "Qual é a primeira raiz?", answers: [0] }, { label: "Qual é a segunda raiz?", answers: [T] }] };
    }
    case 2: {
      const [minHeight, maxHeight] = PHASE_RANGES.phase3Height;
      const choices = [];
      for (const h of PHASE_RANGES.phase3H) for (let H = minHeight; H <= maxHeight; H++) if (H - h * h >= 0) choices.push([h, H]);
      const [h, H] = choose(choices);
      return { index, h, H, a: -1, b: 2 * h, c: H - h * h, startX: 0, endX: h, calc: [{ label: "Qual é o xᵥ do vértice?", answers: [h] }] };
    }
    case 3: {
      // Sorteia raízes inteiras com diferença par; todos os coeficientes ficam inteiros.
      const pairs = [];
      for (let r1 = PHASE_RANGES.phase4Root[0]; r1 <= PHASE_RANGES.phase4Root[1]; r1++) {
        for (let r2 = r1 + 2; r2 <= PHASE_RANGES.phase4Root[1]; r2 += 2) pairs.push([r1, r2]);
      }
      const [r1, r2] = choose(pairs); const a = choose([-1, -2]); const xv = (r1 + r2) / 2;
      return { index, r1, r2, a, b: -a * (r1 + r2), c: a * r1 * r2, xv, Hmax: -a * ((r2 - r1) / 2) ** 2, startX: r1, endX: r2,
        calc: [{ label: "Qual é o xᵥ (média das raízes)?", answers: [xv] }, { label: "Qual é a soma das raízes?", answers: [r1 + r2] }] };
    }
    default: {
      // Mantém yᵥ entre 10 e 20 e escolhe combinações com raízes inteiras e y₀ > 0.
      const valid = [];
      const maxVertexY = avoidBossValues.length ? Math.max(PHASE_RANGES.phase5VertexY[1], 25) : PHASE_RANGES.phase5VertexY[1];
      for (const xv of PHASE_RANGES.phase5VertexX) for (const a of [-1, -2]) for (let yv = PHASE_RANGES.phase5VertexY[0]; yv <= maxVertexY; yv++) {
        const y0 = yv + a * xv * xv; const radicand = -yv / a; const landing = xv + Math.sqrt(radicand);
        if (y0 > 0 && closeEnough(Math.sqrt(radicand), Math.round(Math.sqrt(radicand)))) valid.push({ xv, a, yv, y0, landing: Math.round(landing) });
      }
      const candidates = avoidBossValues.length
        ? valid.filter(candidate => ![candidate.xv, candidate.yv, candidate.y0, candidate.landing].some(value => avoidBossValues.includes(value)))
        : valid;
      const { xv, a, yv, y0, landing } = choose(candidates.length ? candidates : valid);
      return { index, xv, a, yv, y0, b: -2 * a * xv, c: y0, landing, startX: 0, endX: landing, calc: [{ label: "Qual é o valor de a?", answers: [a] }] };
    }
  }
}
function makeGame() {
  const mode = selectedMode;
  const names = mode === "solo" ? [$("team1-name").value.trim() || "Piloto"] : [$("team1-name").value.trim() || "Equipe Aurora", $("team2-name").value.trim() || "Equipe Eclipse"];
  return { mode, names, scores: names.map(() => 0), batteriesSpent: names.map(() => 0), phaseIndex: 0, phaseTeamIndex: 0, phase: newPhase(0), batteries: 3, flightAttempts: 0, calcUnlocked: false, stageIndex: 0, coefficients: { a: "", b: "", c: "" }, lastCalculationAttempt: null, hintUsed: false, hintStagesUsed: [], resolved: false, phaseScored: false, phaseResults: [] };
}
function showScreen(screen) {
  const coverWorld = document.querySelector(".cover-world");
  if (coverWorld) {
    if (screen === ui.result) ui.result.prepend(coverWorld);
    else if (!ui.start.contains(coverWorld)) ui.start.prepend(coverWorld);
  }
  [ui.start, ui.story, ui.game, ui.result].forEach((el) => el.classList.add("hidden"));
  screen.classList.remove("hidden");
  document.body.classList.toggle("cover-active", screen === ui.start);
  document.body.classList.toggle("result-active", screen === ui.result);
  document.body.classList.toggle("story-active", screen === ui.story && storyMode === "narrative");
  document.body.classList.toggle("phase-active", screen === ui.game);
  const activePhase = screen === ui.game && game && !game.phaseFinished;
  ui.hintButton.classList.toggle("hidden", !activePhase);
  $("home-button").classList.toggle("hidden", screen !== ui.game);
  if (idleDroneFrame) cancelAnimationFrame(idleDroneFrame);
  idleDroneFrame = null;
  if (screen === ui.game) idleDroneFrame = requestAnimationFrame(animateIdleDrone);
}
function lessonArt(index) {
  if (index === 1) return `<svg viewBox="0 0 360 220"><path class="lesson-axis" d="M36 180h292M56 195V27"/><path class="lesson-parabola" d="M65 48Q190 260 315 48"/><circle class="lesson-point" cx="65" cy="48" r="5"/><circle class="lesson-point" cx="315" cy="48" r="5"/><circle class="lesson-vertex" cx="190" cy="155" r="7"/><text class="lesson-formula math" x="180" y="24" text-anchor="middle"><tspan>f(x)</tspan> = <tspan>a</tspan><tspan>x</tspan><tspan class="math-sup" baseline-shift="super">2</tspan> + <tspan>b</tspan><tspan>x</tspan> + <tspan>c</tspan></text><text class="math-svg" x="320" y="174">x</text></svg>`;
  if (index === 2) return `<div class="concept-sketches concept-grid">
    <figure class="concept-up"><svg viewBox="0 0 136 104"><path class="lesson-axis" d="M14 84h108M68 96V8"/><path class="lesson-parabola" d="M31 28Q68 116 105 28"/></svg><figcaption><span class="math-pill"><i class="math">a</i> &gt; 0</span><span>abre para cima</span></figcaption></figure>
    <figure class="concept-down"><svg viewBox="0 0 136 104"><path class="lesson-axis" d="M14 84h108M68 96V8"/><path class="lesson-parabola" d="M31 78Q68 -10 105 78"/></svg><figcaption><span class="math-pill"><i class="math">a</i> &lt; 0</span><span>abre para baixo</span></figcaption></figure>
    <figure class="concept-roots"><svg viewBox="0 0 136 104"><path class="lesson-axis" d="M14 78h108M68 96V8"/><path class="lesson-parabola" d="M22 78Q68 -18 114 78"/><circle class="lesson-point" cx="22" cy="78" r="4"/><circle class="lesson-point" cx="114" cy="78" r="4"/><text class="math-svg" x="119" y="96">x</text></svg><figcaption>raízes: onde toca o chão</figcaption></figure>
    <figure class="concept-vertex"><svg viewBox="0 0 136 104"><path class="lesson-axis" d="M14 78h108M68 96V8"/><path class="lesson-parabola" d="M22 78Q68 -18 114 78"/><circle class="lesson-vertex" cx="68" cy="30" r="5"/><text class="math-svg" x="75" y="21">x<tspan class="math-sub" baseline-shift="sub">v</tspan>, y<tspan class="math-sub" baseline-shift="sub">v</tspan></text></svg><figcaption>vértice: o ponto mais alto</figcaption></figure>
  </div>`;
  if (index === 4) {
    const battery = (filled, attempt, points, level) => `<figure class="battery-figure attempt-${level}"><svg viewBox="0 0 110 72" aria-hidden="true"><rect class="lesson-battery-outline" x="5" y="11" width="86" height="50" rx="10"/><rect class="battery-nub-large" x="92" y="27" width="11" height="18" rx="4"/>${[0, 1, 2].map(i => `<rect class="battery-segment ${i < filled ? "filled" : "empty"}" x="${13 + i * 24}" y="22" width="19" height="28" rx="4"/>`).join("")}</svg><figcaption><span>${attempt} tentativa</span><b>${points}%</b></figcaption></figure>`;
    const totalCopy = selectedMode === "teams" ? "65 pontos máximos por equipe" : "100 pontos";
    return `<div class="battery-lesson"><div class="battery-row">${battery(3, "1ª", 100, "high")}${battery(2, "2ª", 50, "mid")}${battery(1, "3ª", 25, "low")}</div><div class="battery-extras"><div class="battery-tip"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 7a13 13 0 0 0-7.5 23.5c2.1 1.5 3.2 3.8 3.5 6.5h8c.3-2.7 1.4-5 3.5-6.5A13 13 0 0 0 24 7Z"/><path d="M19 41h10m-8 4h6"/></svg><b class="lesson-loss">−20%</b><span>Dica: mostra o caminho do cálculo</span></div><div class="battery-total"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M14 7h20v8c0 10-4 16-10 16s-10-6-10-16V7Zm0 4H7v3c0 7 4 10 10 10m17-13h7v3c0 7-4 10-10 10M24 31v8m-9 3h18m-9-3c-6 0-9 1-9 3h18c0-2-3-3-9-3Z"/></svg><span>${totalCopy}</span></div></div></div>`;
  }
  const arts = [
    `<svg viewBox="0 0 360 220"><path class="lesson-cloud" d="M28 72q18-34 48-17 20-50 59-23 34-7 39 26 35 2 34 26H30z"/><path class="lesson-bolt" d="m160 94-22 42h25l-15 38 48-56h-26l17-24z"/><path class="lesson-city" d="M0 190h44v-59h40v59h31v-82h52v82h34v-58h44v58h32v-96h58v96h25v30H0z"/><path class="lesson-window" d="M57 146h7v11h-7zm28 0h7v11h-7zm53-23h7v11h-7zm21 0h7v11h-7zm72 29h7v11h-7zm18 0h7v11h-7zm37-36h7v11h-7zm18 0h7v11h-7z"/></svg>`,
    `<svg viewBox="0 0 360 220"><path class="lesson-axis" d="M36 180h292M56 195V27"/><path class="lesson-parabola" d="M65 48Q190 260 315 48"/><circle class="lesson-point" cx="65" cy="48" r="5"/><circle class="lesson-point" cx="315" cy="48" r="5"/><circle class="lesson-vertex" cx="190" cy="155" r="7"/><text class="lesson-formula math" x="180" y="24" text-anchor="middle">f(x) = ax<tspan class="math-sup" baseline-shift="super">2</tspan> + bx + c</text></svg>`,
    `<div class="concept-sketches"><figure><svg viewBox="0 0 100 74"><path class="lesson-axis" d="M8 62h84M50 68V5"/><path class="lesson-parabola" d="M18 58Q50 3 82 58"/><path class="lesson-parabola alt" d="M18 12Q50 67 82 12"/><text x="3" y="12">a &gt; 0</text><text x="63" y="71">a &lt; 0</text></svg><figcaption>Sinal de a</figcaption></figure><figure><svg viewBox="0 0 100 74"><path class="lesson-axis" d="M8 60h84M50 68V5"/><path class="lesson-parabola" d="M15 20Q50 98 85 20"/><circle class="lesson-point" cx="22" cy="60" r="3"/><circle class="lesson-point" cx="78" cy="60" r="3"/></svg><figcaption>Raízes</figcaption></figure><figure><svg viewBox="0 0 100 74"><path class="lesson-axis" d="M8 62h84M50 68V5"/><path class="lesson-parabola" d="M18 12Q50 72 82 12"/><circle class="lesson-vertex" cx="50" cy="42" r="4"/><text x="54" y="40">v</text></svg><figcaption>Vértice</figcaption></figure></div>`,
    `<div class="lesson-icons"><span><svg viewBox="0 0 48 48"><path d="M7 36h34M13 31l7-12 7 8 8-15"/><circle cx="35" cy="12" r="3"/></svg>Calcule</span><b>›</b><span><svg viewBox="0 0 48 48"><rect x="8" y="9" width="32" height="30" rx="4"/><path d="M16 18h16M16 25h7m5 0h4M16 32h16"/></svg>Responda</span><b>›</b><span><svg viewBox="0 0 48 48"><path d="M8 31h32M12 26h24M17 21h14"/><path d="M24 19v-9m-7 4 7-4 7 4"/></svg>Voe</span></div>`,
    `<div class="lesson-icons lesson-rewards"><span><svg viewBox="0 0 56 48"><rect x="5" y="12" width="43" height="25" rx="4"/><path d="M50 20h4v9h-4"/><path d="M11 18h9v13h-9zM24 18h9v13h-9zM37 18h6v13h-6z"/></svg>3 baterias</span><span class="lesson-score">100% · 50% · 25%</span><span class="lesson-loss"><svg viewBox="0 0 48 48"><path d="M24 7a13 13 0 0 0-7.5 23.5c2.1 1.5 3.2 3.8 3.5 6.5h8c.3-2.7 1.4-5 3.5-6.5A13 13 0 0 0 24 7Z"/><path d="M19 42h10m-8 4h6"/></svg>Dica −20%</span></div>`
  ];
  return arts[index] || "";
}
function setMenuSelection(index) {
  menuSelection = (index + 3) % 3;
    ui.menu.querySelectorAll("[data-menu-index]").forEach(item => {
      const selected = Number(item.dataset.menuIndex) === menuSelection;
      item.classList.toggle("selected", selected); item.setAttribute("aria-current", String(selected));
    });
}
function changeMode() {
  selectedMode = selectedMode === "teams" ? "solo" : "teams";
  $("mode-value").textContent = selectedMode === "teams" ? "‹ 2 times ›" : "‹ Individual ›";
  $("mode-toggle").setAttribute("aria-label", `Modo atual: ${selectedMode === "teams" ? "2 times" : "Individual"}. Ativar para alternar`);
}
function playFromMenu() {
  if (selectedMode === "teams") ui.teamsDialog.showModal();
  else startMission();
}
function openExplanation() { openManual(false); }
function startMission() { openStory("narrative"); }
function startCoverFromGesture() {
  if (introReady) { requestMusicPlayback(); return; }
  introReady = true;
  ui.introPrompt.classList.add("hidden");
  ui.menu.classList.remove("hidden"); ui.menu.classList.add("menu-revealed"); setMenuSelection(0);
  musicRequested = true;
  if (!audioMuted && !musicFailed && musica.paused && !musicPlayPending) {
    musica.loop = true; musica.volume = AUDIO_VOLUMES.music; musica.muted = false; musicPlayPending = true;
    try { watchMusicPlay(musica.play()); }
    catch (erro) { handleMusicPlaybackError(erro); }
  }
  updateSoundButton();
}
function layoutCoverArt() {
  const art = document.querySelector(".cover-art");
  const tower = document.querySelector(".signal-tower");
  const trail = document.querySelector(".cover-art .flight-trail");
  if (window.innerWidth <= 700) {
    art.setAttribute("viewBox", "350 0 900 900");
    tower.setAttribute("transform", "translate(1006 355)");
    trail.setAttribute("d", "M820 450Q900 220 1006 465");
    art.querySelectorAll(".result-mini-tower").forEach((mini, index) => {
      const placements = ["translate(390 580) scale(.27)", "translate(555 555) scale(.34)", "translate(720 585) scale(.25)", "translate(875 560) scale(.31)"];
      mini.setAttribute("transform", placements[index]);
    });
  } else {
    art.setAttribute("viewBox", "0 0 1600 900");
    tower.setAttribute("transform", "translate(1200 355)");
    trail.setAttribute("d", "M820 450Q1000 220 1200 465");
    art.querySelectorAll(".result-mini-tower").forEach((mini, index) => {
      const placements = ["translate(820 585) scale(.26)", "translate(980 560) scale(.34)", "translate(1360 590) scale(.25)", "translate(1490 565) scale(.28)"];
      mini.setAttribute("transform", placements[index]);
    });
  }
  const storyArt = ui.storyBackdrop.querySelector(".story-city-art");
  if (storyArt) { storyArt.setAttribute("viewBox", art.getAttribute("viewBox")); configureStoryScene(); }
}
function openStory(mode = "narrative") { storyMode = mode; storyIndex = 0; renderStory(); showScreen(ui.story); }
function openManual(fromGame) { storyMode = "manual"; manualReturnsToGame = fromGame; storyIndex = 0; renderStory(); showScreen(ui.story); }
function renderStory() {
  const narrative = storyMode === "narrative";
  const slide = narrative ? storyIndex : MANUAL_SLIDES[storyIndex];
  const slideCount = narrative ? INTRO_STORY.length : MANUAL_SLIDES.length;
  ui.story.classList.toggle("story-screen--narrative", narrative);
  [...ui.story.classList].filter(name => name.startsWith("story-slide-")).forEach(name => ui.story.classList.remove(name));
  if (narrative) ui.story.classList.add(`story-slide-${storyIndex + 1}`);
  ui.storyTitle.textContent = narrative ? STORY_TITLES[storyIndex] : LESSON_TITLES[slide];
  ui.storyTitle.classList.toggle("hidden", false);
  ui.storyLine.innerHTML = narrative ? narrativeTextMarkup(storyIndex) : lessonTextMarkup(slide);
  ui.storyCopy.classList.toggle("lesson-copy--concept", !narrative && slide === 2);
  ui.storyCopy.classList.toggle("lesson-copy--final", !narrative && slide === 4);
  ui.storyCounter.innerHTML = Array.from({ length: slideCount }, (_, i) => `<i class="${i === storyIndex ? "active" : i < storyIndex ? "done" : ""}" aria-hidden="true"></i>`).join("");
  ui.storyCounter.setAttribute("aria-label", `Tela ${storyIndex + 1} de ${slideCount}`);
  ui.lessonArt.classList.toggle("hidden", narrative);
  ui.lessonArt.innerHTML = narrative ? "" : lessonArt(slide);
  if (narrative && !ui.storyBackdrop.querySelector(".story-city-art")) {
    const cityScene = document.querySelector(".cover-art").cloneNode(true);
    cityScene.classList.add("story-city-art");
    cityScene.querySelectorAll("[data-parallax]").forEach(layer => layer.style.removeProperty("translate"));
    ui.storyBackdrop.prepend(cityScene);
  }
  ui.storyBackdrop.classList.toggle("hidden", !narrative);
  ui.storySkip.classList.toggle("hidden", !narrative);
  ui.storyNext.textContent = storyIndex === slideCount - 1 ? (narrative ? "Começar missão" : "Fechar") : "Seguir ›";
  ui.storyCopy.classList.remove("story-copy-enter");
  void ui.storyCopy.offsetWidth;
  ui.storyCopy.classList.add("story-copy-enter");
  if (narrative) configureStoryScene();
}
function narrativeTextMarkup(index) {
  if (index === 3) return "As ruas estão bloqueadas, então o drone só pode ir pelo ar. Ele não voa em linha reta: faz uma curva chamada parábola. Quem controla o voo é a matemática.";
  if (index === 4) return `Em cada missão, você responde perguntas de cálculo, digita os valores de <span class="math">a</span>, <span class="math">b</span> e <span class="math">c</span> e aperta Voar. A curva só aparece depois do voo, então não dá para chutar.`;
  if (index === 5 && selectedMode === "teams") return "Você tem 3 baterias por fase. Errou, perde uma. As fases 1 a 4 alternam entre as equipes; no chefão, cada equipe joga uma vez. Cada equipe pode somar até 65 pontos. Boa sorte, pilotos!";
  return escapeHTML(INTRO_STORY[index]);
}
function configureStoryScene() {
  const scene = ui.storyBackdrop.querySelector(".story-city-art");
  if (!scene) return;
  const drone = scene.querySelector(".hero-drone-svg");
  const tower = scene.querySelector(".signal-tower");
  const trail = scene.querySelector(".flight-trail");
  syncStoryTheme();
  const mobile = window.innerWidth <= 700;
  const baseTowerX = mobile ? 1080 : 1100;
  const viewBox = mobile ? { x: 250, width: 1000 } : { x: 420, width: 800 };
  scene.setAttribute("viewBox", `${viewBox.x} 0 ${viewBox.width} 900`);
  scene.setAttribute("preserveAspectRatio", "xMidYMid slice");
  drone.setAttribute("transform", "translate(820 450) scale(1.18) translate(-820 -450)");
  const moves = [
    { drone: [-270, 0], tower: 0 }, { drone: [-270, 0], tower: 0 },
    { drone: [0, 0], tower: 0 }, { drone: [24, -128], tower: 0 },
    { drone: [mobile ? -270 : -220, 40], tower: 0 }, { drone: [120, 0], tower: 0 }
  ];
  const move = moves[storyIndex] || moves[0];
  const deliveredPackage = scene.querySelector(".delivered-package");
  if (deliveredPackage) deliveredPackage.setAttribute("transform", `translate(${baseTowerX - 18} 398)`);
  scene.style.setProperty("--story-package-x", `${baseTowerX - 820 - move.drone[0]}px`);
  const sceneBounds = scene.getBoundingClientRect();
  const sceneScale = Math.max(sceneBounds.width / viewBox.width, sceneBounds.height / 900);
  drone.style.translate = `${move.drone[0] * sceneScale}px ${move.drone[1] * sceneScale}px`;
  tower.setAttribute("transform", `translate(${baseTowerX + move.tower} 355)`);
  if (storyIndex === 3) {
    trail.setAttribute("d", `M844 325Q${(844 + baseTowerX) / 2} 250 ${baseTowerX} 385`);
  } else trail.setAttribute("d", `M820 450Q${Math.round((820 + baseTowerX) / 2)} 220 ${baseTowerX} 465`);
  const controls = ui.storyBackdrop.querySelector(".story-controls-demo");
  const formula = ui.storyBackdrop.querySelector(".story-equation");
  const services = ui.storyBackdrop.querySelector(".story-services");
  const batteries = ui.storyBackdrop.querySelector(".story-batteries");
  controls.classList.toggle("visible", storyIndex === 4);
  formula.classList.toggle("visible", storyIndex === 3);
  services.classList.toggle("visible", storyIndex === 1);
  batteries.classList.toggle("visible", storyIndex === 5);
  trail.classList.remove("story-trail-draw");
  if (storyIndex === 3 && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const trailLength = trail.getTotalLength();
    trail.style.strokeDasharray = String(trailLength);
    trail.style.strokeDashoffset = String(trailLength);
    void trail.getBoundingClientRect().width;
    trail.classList.add("story-trail-draw");
  } else {
    trail.style.strokeDasharray = "";
    trail.style.strokeDashoffset = "";
  }
}
function syncStoryTheme() {
  const orb = ui.storyBackdrop.querySelector(".story-city-art .cover-orb");
  if (orb) {
    orb.setAttribute("cx", storyIndex === 5 ? "1040" : "1000");
    orb.setAttribute("cy", "155");
  }
}
function lessonTextMarkup(index) {
  if (index === 1) return `O drone voa em forma de parábola, descrita por <span class="math">f(x) = ax<sup>2</sup> + bx + c</span>.`;
  if (index === 2) return `O sinal de <span class="math">a</span> diz se a parábola abre para cima ou para baixo. As raízes marcam onde o drone toca o chão. O vértice é o ponto mais alto do voo.`;
  if (index === 0 || index === 4) return escapeHTML(LESSON_LINES[index]);
  return escapeHTML(LESSON_LINES[index])
    .replace(/f\(x\)/g, '<span class="math">f(x)</span>')
    .replace(/\bxᵥ\b/g, '<span class="math">x<sub>v</sub></span>')
    .replace(/\byᵥ\b/g, '<span class="math">y<sub>v</sub></span>')
    .replace(/\bxv\b/g, '<span class="math">x<sub>v</sub></span>')
    .replace(/\byv\b/g, '<span class="math">y<sub>v</sub></span>')
    .replace(/\bx\b/g, '<span class="math">x</span>')
    .replace(/\ba\b/g, '<span class="math">a</span>')
    .replace(/\bb\b/g, '<span class="math">b</span>')
    .replace(/\bc\b/g, '<span class="math">c</span>');
}
function advanceStory() {
  const slideCount = storyMode === "narrative" ? INTRO_STORY.length : MANUAL_SLIDES.length;
  if (storyIndex === slideCount - 1) {
    if (storyMode === "narrative") startGame(); else closeManual();
  } else { storyIndex++; renderStory(); }
}
function backStory() {
  if (storyIndex > 0) { storyIndex--; renderStory(); }
  else if (storyMode === "manual") closeManual();
  else showScreen(ui.start);
}
function skipStory() { if (storyMode === "narrative") startGame(); else closeManual(); }
function closeManual() { showScreen(manualReturnsToGame ? ui.game : ui.start); }
function startGame() { game = makeGame(); showScreen(ui.game); renderPhase(); }
function activeTeamIndex() { return game.mode === "solo" ? 0 : game.phaseIndex === 4 ? game.phaseTeamIndex : game.phaseIndex % game.names.length; }
function currentTeamIndex() { return activeTeamIndex(); }
function shortTeamName(name) { return String(name).replace(/^equipe\s+/i, ""); }
function scoreMarkup() {
  if (game.mode === "solo") return `<span class="score-entry solo-score"><b>${fmt(game.scores[0])} pts</b></span>`;
  return game.names.map((name, i) => `<span class="score-entry ${i === currentTeamIndex() && game.mode === "teams" ? "is-active" : ""}"><span>${escapeHTML(shortTeamName(name))}</span><b>${fmt(game.scores[i])} <small>pts</small></b></span>`).join('<span class="score-separator" aria-hidden="true"></span>');
}
function escapeHTML(text) { return String(text).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch])); }
function highlightNumbers(text) { return escapeHTML(text).replace(/-?\d+(?:[.,]\d+)?/g, value => `<strong class="accent-number">${value}</strong>`); }
function highlightMathNumbers(markup) {
  let mathDepth = 0;
  return markup.split(/(<[^>]+>)/g).map(part => {
    if (part.startsWith("<")) {
      if (/^<span class="math"/.test(part)) mathDepth++;
      else if (part === "</span>" && mathDepth) mathDepth--;
      return part;
    }
    return mathDepth ? part : part.replace(/-?\d+(?:[.,]\d+)?/g, value => `<strong class="accent-number">${value}</strong>`);
  }).join("");
}
function mathMarkup(text) {
  let markup = escapeHTML(text).replace(/f\(x\)\s*=\s*ax(?:\u00b2|\^2)\s*\+\s*bx\s*\+\s*c/gi, ' <span class="math">f(x) = ax<sup>2</sup> + bx + c</span> ');
  markup = markup.replace(/\bsinal de a(?=[\s.,?!]|$)/gi, value => value.replace(/a$/i, '<span class="math">a</span>'));
  const parts = markup.split(/(<[^>]+>)/g);
  let mathDepth = 0;
  return parts.map(part => {
    if (part.startsWith('<')) {
      if (/^<span class="math"/.test(part)) mathDepth++;
      else if (part === '</span>' && mathDepth) mathDepth--;
      return part;
    }
    if (mathDepth) return part;
    return part.replace(/(?<![\p{L}\p{N}_])f\(([^)]*)\)|(?<![\p{L}\p{N}_])ax(?:\u00b2|\^2)(?![\p{L}\p{N}_])|(?<![\p{L}\p{N}_])bx(?![\p{L}\p{N}_])|(?<![\p{L}\p{N}_])x(?:\u00b2|\^2)(?![\p{L}\p{N}_])|(?<![\p{L}\p{N}_])xv(?![\p{L}\p{N}_])|(?<![\p{L}\p{N}_])yv(?![\p{L}\p{N}_])|(?<![\p{L}\p{N}_])2a(?![\p{L}\p{N}_])|(?<![\p{L}\p{N}_])([bc])(?![\p{L}\p{N}_])|(?<![\p{L}\p{N}_])x(?![\p{L}\p{N}_])|(?<![\p{L}\p{N}_])a(?=\s*(?:=|,|;|\+|\(|\)|\?|\u00b2))/giu, (token, argument, coefficient) => {
      if (argument !== undefined) return `<span class="math">f(${argument})</span>`;
      if (/^ax/i.test(token)) return '<span class="math">ax<sup>2</sup></span>';
      if (/^bx$/i.test(token)) return '<span class="math">bx</span>';
      if (/^x(?:\u00b2|\^2)$/i.test(token)) return '<span class="math">x<sup>2</sup></span>';
      if (/^xv$/i.test(token)) return '<span class="math">x<sub>v</sub></span>';
      if (/^yv$/i.test(token)) return '<span class="math">y<sub>v</sub></span>';
      if (/^2a$/i.test(token)) return '2<span class="math">a</span>';
      if (/^a$/i.test(token)) return '<span class="math">a</span>';
      if (coefficient) return `<span class="math">${coefficient}</span>`;
      return '<span class="math">x</span>';
    });
  }).join('');
}
function renderHud() {
  const scoreTotal = game.scores.reduce((total, score) => total + score, 0);
  const scoreIncreased = previousHudScore !== null && scoreTotal > previousHudScore;
  const batteryDecreased = previousHudBatteries !== null && game.batteries < previousHudBatteries;
  ui.scoreboard.innerHTML = scoreMarkup();
  const connectedTowers = new Set(game.phaseResults.filter(result => result.success).map(result => result.phase)).size;
  ui.towerProgress.textContent = `${connectedTowers} de 5 torres no ar`;
  if (scoreIncreased) { ui.scoreboard.classList.remove("hud-score-pulse"); void ui.scoreboard.offsetWidth; ui.scoreboard.classList.add("hud-score-pulse"); }
  ui.scoreboard.setAttribute("aria-label", game.mode === "teams" ? `Placar. Vez de ${shortTeamName(game.names[currentTeamIndex()])}.` : "Placar individual.");
  const batteryLevel = game.batteries === 3 ? "high" : game.batteries === 2 ? "mid" : "low";
  if (previousHudBatteries !== game.batteries) {
    ui.batteryList.innerHTML = [0, 1, 2].map(i => `<svg class="battery-icon level-${batteryLevel} ${i >= game.batteries ? "spent" : ""} ${batteryDecreased && i === game.batteries ? "battery-lost" : ""}" viewBox="0 0 30 16" aria-hidden="true"><rect class="battery-outline" x="1" y="1" width="25" height="14" rx="4"/><rect class="battery-nub" x="27" y="5" width="2" height="6" rx="1"/>${[0, 1, 2].map(segment => `<rect class="battery-fill" x="${4 + segment * 7}" y="4" width="5" height="8" rx="1.5"/>`).join("")}</svg>`).join("");
  }
  if (batteryDecreased) { ui.batteryList.classList.remove("hud-battery-shake"); void ui.batteryList.offsetWidth; ui.batteryList.classList.add("hud-battery-shake"); }
  ui.batteryList.setAttribute("aria-label", `${game.batteries} baterias restantes`);
  previousHudScore = scoreTotal;
  previousHudBatteries = game.batteries;
}
function phaseDescription(p) {
  switch (p.index) {
    case 0: return { copy: `Pouse na torre em <strong>x = ${p.T}</strong>, partindo de <strong>(0, 0)</strong>.` };
    case 1: return { copy: `Saída em <strong>(0, 0)</strong>. A segunda raiz fica na torre; <strong>a = ${fmt(p.a)}</strong>.` };
    case 2: return { copy: `Leve o equipamento ao topo em <strong>(${p.h}, ${p.H})</strong>.` };
    case 3: return { copy: `Pouse nas duas torres. A altura máxima do voo é <strong>${p.Hmax}</strong>.` };
    default: return { copy: `Saída em <strong>(0, ${p.y0})</strong>. Altura máxima <strong>${p.yv}</strong> em <strong>x = ${p.xv}</strong>.` };
  }
}
function stagePlan(p = game.phase) {
  const xv = p.index === 2 ? p.h : p.xv;
  const plans = [
    [
      { type: "answer", kind: "sign", label: "Qual deve ser o sinal de a?", answer: -1, context: "A tempestade derrubou a torre da Praça. Para passar por cima dos prédios, o drone precisa fazer um arco. Em f(x) = ax² + bx + c, o sinal de a diz se a parábola abre para cima ou para baixo." },
      { type: "coefficients", context: `O pouso será na torre em x = ${p.T}. Monte a função que parte de (0, 0) e chega ao chão nesse ponto.` },
      { type: "flight", context: "Confira a função e faça o voo até a torre." }
    ],
    [
      { type: "answer", label: `Quanto vale f(${p.T}) quando o drone pousa?`, answer: 0, context: `Quando o drone pousa, ele está no chão, na altura zero. Pousar na torre em x = ${p.T} quer dizer que f(${p.T}) tem um valor especial.` },
      { type: "coefficients", context: `As raízes são 0 e ${p.T}. Digite b; a = ${fmt(p.a)} e c = 0 já estão fixados.` },
      { type: "flight", context: "Confira a função montada e voe até a torre." }
    ],
    [
      { type: "answer", label: "Qual é o xv do vértice?", answer: p.h, context: `O ponto mais alto do voo se chama vértice. A torre de rádio está em (${p.h}, ${p.H}), e o drone precisa passar exatamente pelo topo.` },
      { type: "answer", label: `Com c = 0, quanto vale f(${xv})?`, answer: p.h * p.h, context: `Use a = −1 e b = ${2 * p.h}, mantendo c = 0. A altura pedida é o valor da função no vértice.` },
      { type: "coefficients", context: `Agora inclua a altura H = ${p.H}. Digite c; a = −1 e b = ${2 * p.h} já estão fixados.` },
      { type: "flight", context: "Confira a função e voe até o topo da torre." }
    ],
    [
      { type: "answer", label: "Qual é o xv do vértice?", answer: p.xv, context: `As duas torres estão nas raízes r₁ = ${p.r1} e r₂ = ${p.r2}. O vértice fica no meio delas.` },
      { type: "answer", label: `Quanto vale (xv − ${p.r1})(xv − ${p.r2})?`, answer: (p.xv - p.r1) * (p.xv - p.r2), context: `Use xv = ${p.xv}. Esse produto aparece ao substituir o vértice na forma fatorada da função.` },
      { type: "coefficients", context: `A altura máxima é ${p.Hmax}. Monte f(x) = ax² + bx + c para atingir as duas torres.` },
      { type: "flight", context: "Confira a função e faça o voo entre as torres." }
    ],
    [
      { type: "answer", label: "Qual é o valor de a?", answer: p.a, context: `O vértice está em (${p.xv}, ${p.yv}) e a saída em (0, ${p.y0}). Use a forma de vértice e a condição da saída para encontrar a.` },
      { type: "coefficients", context: `Use o vértice (${p.xv}, ${p.yv}) e a saída (0, ${p.y0}) para montar a função.` },
      { type: "flight", context: `Confira a função e voe até a torre em x = ${p.landing}.` },
    ]
  ];
  return plans[p.index];
}
function currentStage() { return stagePlan()[game.stageIndex]; }
function stageDotMarkup() {
  const plan = stagePlan();
  return `<span class="stage-dots" aria-label="Etapa ${Math.min(game.stageIndex + 1, plan.length)} de ${plan.length}">${plan.map((_, i) => `<i class="${i < game.stageIndex ? "done" : i === game.stageIndex ? "current" : ""}" aria-hidden="true"></i>`).join("")}</span>`;
}
function renderCalculation() {
  const stage = currentStage();
  if (stage?.type !== "answer") return;
  if (ui.calcFeedback.parentElement !== ui.calcCard) ui.calcCard.appendChild(ui.calcFeedback);
  if (stage.kind === "sign") {
    ui.calcQuestions.innerHTML = `<div class="calc-question"><p class="calc-prompt">${mathMarkup(stage.label)}</p><div class="sign-choices" role="group" aria-label="Sinal de a"><button class="sign-choice" data-answer="1" type="button" aria-pressed="false">Positivo</button><button class="sign-choice" data-answer="-1" type="button" aria-pressed="false">Negativo</button></div></div>`;
    ui.calcQuestions.querySelector(".sign-choices").appendChild(ui.calcFeedback);
    return;
  }
  ui.calcQuestions.innerHTML = `<div class="calc-question"><label for="stage-answer">${highlightMathNumbers(mathMarkup(stage.label))}</label><div class="answer-row"><input class="calc-input" id="stage-answer" type="text" inputmode="decimal" autocomplete="off" aria-label="${escapeHTML(stage.label)}"><button class="answer-submit" type="button" aria-label="Responder" title="Responder"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13m-5-5 5 5-5 5"/></svg></button></div></div>`;
  ui.calcQuestions.querySelector(".answer-row").appendChild(ui.calcFeedback);
}
function renderCoefficientValues() {
  const p = game.phase, editable = p.index === 1 ? ["b"] : p.index === 2 ? ["c"] : ["a", "b", "c"];
  const fixed = { a: p.index === 1 ? p.a : p.index === 2 ? -1 : "", b: p.index === 2 ? 2 * p.h : "", c: p.index === 1 ? 0 : "" };
  ["a", "b", "c"].forEach(key => {
    const input = $(`input-${key}`); if (!input) return;
    input.disabled = !editable.includes(key);
    input.dataset.fixed = String(!editable.includes(key));
    input.value = editable.includes(key) ? (game.coefficients[key] ?? "") : fixed[key];
  });
}
function renderCurrentStage(animate = false) {
  const stage = currentStage(); if (!stage) return;
  const tower = PHASE_STORY[game.phaseIndex];
  const hasTowerName = stage.context.toLocaleLowerCase().includes(tower.name.toLocaleLowerCase());
  const storyContext = window.innerWidth > 800 && !hasTowerName ? `Na entrega para a ${tower.name}, ${stage.context.charAt(0).toLocaleLowerCase()}${stage.context.slice(1)}` : stage.context;
  ui.missionCopy.innerHTML = highlightMathNumbers(mathMarkup(storyContext));
  ui.missionCopy.classList.remove("hidden");
  ui.calcCard.classList.toggle("hidden", stage.type !== "answer");
  ui.flightCard.classList.toggle("hidden", !["coefficients", "flight"].includes(stage.type));
  if (stage.type === "answer") renderCalculation();
  if (["coefficients", "flight"].includes(stage.type)) {
    renderCoefficientValues();
    $("fly").textContent = "Voar";
    $("fly").classList.add("button-primary");
    $("fly").classList.remove("button-quiet");
    const p = game.phase;
    const coefficientPrompt = stage.type === "flight" ? "Confira os valores e faça o voo." : p.index === 1 ? "Digite o valor de b." : p.index === 2 ? "Digite o valor de c." : "Digite os valores de a, b e c.";
    $("coefficient-prompt").innerHTML = highlightMathNumbers(mathMarkup(coefficientPrompt));
  }
  if (stage.type === "answer") { ui.calcFeedback.textContent = ""; ui.calcFeedback.className = "feedback"; }
  ui.hintCopy.textContent = ""; ui.hintCopy.classList.remove("visible");
  ui.phaseTitle.innerHTML = `Fase ${game.phaseIndex + 1} — ${escapeHTML(PHASE_NAMES[game.phaseIndex])}`;
  ui.stageDots.innerHTML = stageDotMarkup();
  ui.hintButton.classList.toggle("hidden", ui.game.classList.contains("hidden"));
  ui.hintButton.disabled = game.resolved || game.phaseFinished;
  if (animate) {
    ui.missionCopy.classList.remove("stage-enter"); void ui.missionCopy.offsetWidth; ui.missionCopy.classList.add("stage-enter");
  }
}
function renderPhase() {
  game.phaseFinished = false; game.pendingPoints = 0; game.pendingTeam = currentTeamIndex();
  game.questionSnapshot = { ...game.phase };
  game.batteries = 3; game.flightAttempts = 0; game.calcUnlocked = false; game.stageIndex = 0; game.coefficients = { a: "", b: "", c: "" }; game.lastCalculationAttempt = null; game.hintUsed = false; game.hintStagesUsed = []; game.resolved = false; game.phaseScored = false;
  ui.game.classList.remove("flight-in-progress");
  renderHud();
  ui.calcCard.classList.remove("hidden"); ui.flightCard.classList.add("hidden");
  ui.calcFeedback.textContent = ""; ui.calcFeedback.className = "feedback"; ui.flightFeedback.textContent = ""; ui.flightFeedback.className = "feedback";
  $("game-question-card").classList.add("hidden");
  resetFlightCanvas();
  const tower = PHASE_STORY[game.phaseIndex];
  game.phaseBriefingPending = true;
  $("phase-briefing-title").textContent = `Missão ${game.phaseIndex + 1} — ${tower.name}`;
  $("phase-briefing-location").textContent = `Local: ${tower.place}`;
  $("phase-briefing-copy").textContent = tower.intro;
  if (window.innerWidth > 800) ui.phaseBriefing.showModal();
  else beginPhaseQuestions();
}
function beginPhaseQuestions() {
  if (!game || !game.phaseBriefingPending) return;
  game.phaseBriefingPending = false;
  $("game-question-card").classList.remove("hidden");
  renderCurrentStage();
}
function parseNumericAnswer(value) {
  const raw = value.trim().toLowerCase().replace(",", ".");
  if (["-", "negativo", "negativa", "negativos", "negativas"].includes(raw)) return -1;
  if (["+", "positivo", "positiva", "positivos", "positivas"].includes(raw)) return 1;
  return raw === "" ? NaN : Number(raw);
}
function checkCalculation() {
  if (game.resolved || game.phaseFinished || game.answerFeedbackPending) return;
  const stage = currentStage(); if (stage?.type !== "answer") return;
  let value;
  if (stage.kind === "sign") {
    const selected = ui.calcQuestions.querySelector(".sign-choice.selected");
    if (!selected) return;
    value = Number(selected.dataset.answer);
  } else {
    const input = $("stage-answer");
    if (!input || input.value.trim() === "") return;
    value = parseNumericAnswer(input.value);
  }
  if (closeEnough(value, stage.answer)) {
    tocarSomResultado("botao-acerto");
    const answeredGame = game;
    game.answerFeedbackPending = true;
    if (stage.kind === "sign") {
      const selected = ui.calcQuestions.querySelector(".sign-choice.selected");
      selected?.classList.add("answer-correct");
    } else ui.calcQuestions.querySelector(".answer-submit")?.classList.add("answer-correct");
    lockAnswerControls(true);
    window.setTimeout(() => {
      if (game !== answeredGame || game.phaseFinished) return;
      game.answerFeedbackPending = false;
      game.stageIndex++;
      renderCurrentStage(true);
      if (ui.game.classList.contains("hidden")) return;
      const next = currentStage();
      if (next?.type === "coefficients") $("input-a").focus(); else if (next?.type === "answer") $("stage-answer")?.focus();
    }, PAUSA_FEEDBACK);
  } else {
    game.lastCalculationAttempt = { stageIndex: game.stageIndex, value, answer: stage.answer, kind: stage.kind, label: stage.label || "" };
    spendBattery(); tocarSomResultado("botao-erro");
    const answeredGame = game;
    game.answerFeedbackPending = true;
    if (stage.kind === "sign") ui.calcQuestions.querySelector(".sign-choice.selected")?.classList.add("answer-wrong");
    else ui.calcQuestions.querySelector(".answer-submit")?.classList.add("answer-wrong");
    lockAnswerControls(true);
    window.setTimeout(() => {
      if (game !== answeredGame || game.phaseFinished) return;
      game.answerFeedbackPending = false;
      if (!game.batteries) endPhase(false, "As baterias acabaram durante a etapa de cálculo.");
      else {
        ui.calcQuestions.querySelectorAll(".answer-wrong, .answer-correct, .selected").forEach(control => control.classList.remove("answer-wrong", "answer-correct", "selected"));
        ui.calcQuestions.querySelectorAll(".sign-choice").forEach(control => control.setAttribute("aria-pressed", "false"));
        lockAnswerControls(false);
      }
    }, PAUSA_FEEDBACK);
  }
}
function lockAnswerControls(locked) {
  ui.calcQuestions.querySelectorAll(".sign-choice, .calc-input, .answer-submit").forEach(control => { control.disabled = locked; });
  ui.hintButton.disabled = locked || game.resolved || game.phaseFinished;
}
function spendBattery() {
  if (!game || game.batteries <= 0) return;
  game.batteries--;
  game.batteriesSpent[currentTeamIndex()]++;
  renderHud();
}
function pointsForCurrentPhase() { return (game.mode === "teams" ? TEAM_PHASE_POINTS : PHASE_POINTS)[game.phaseIndex]; }
function checkCoefficientStep() {
  const stage = currentStage(); if (stage?.type !== "coefficients") return;
  const p = game.phase;
  const editable = p.index === 1 ? ["b"] : p.index === 2 ? ["c"] : ["a", "b", "c"];
  const inputs = ["a", "b", "c"].map(key => $(`input-${key}`));
  if (editable.some(key => {
    const input = $(`input-${key}`); return !input.value.trim() || !Number.isFinite(Number(input.value));
  })) { feedback(ui.flightFeedback, "Tente de novo", false); return; }
  inputs.forEach((input, index) => { game.coefficients[["a", "b", "c"][index]] = input.value; });
  ui.flightFeedback.textContent = ""; ui.flightFeedback.className = "feedback";
  game.calcUnlocked = true; game.stageIndex++; ui.hintCopy.textContent = ""; ui.hintCopy.classList.remove("visible");
  renderCurrentStage(true);
}
function validateFlight(p, a, b, c) {
  const close = (x, y) => closeEnough(x, y);
  switch (p.index) {
    case 0: return a < 0 && close(c, 0) && close(a * p.T * p.T + b * p.T + c, 0);
    case 1: return close(a, p.a) && close(c, 0) && close(a * p.T * p.T + b * p.T + c, 0);
    case 2: return close(a, -1) && close(b, 2 * p.h) && close(a * p.h * p.h + b * p.h + c, p.H);
    case 3: return a < 0 && close(a * p.r1 ** 2 + b * p.r1 + c, 0) && close(a * p.r2 ** 2 + b * p.r2 + c, 0) && close(a * p.xv ** 2 + b * p.xv + c, p.Hmax);
    default: return a < 0 && close(c, p.y0) && close(-b / (2 * a), p.xv) && close(a * p.xv ** 2 + b * p.xv + c, p.yv);
  }
}
function failureLanding(p, a, b, c) {
  const lo = p.startX, hi = Math.max(p.endX, lo + 1); let prevX = lo, prevY = a * lo * lo + b * lo + c;
  for (let i = 1; i <= 240; i++) {
    const x = lo + (hi - lo) * i / 240; const y = a * x * x + b * x + c;
    if (prevY * y <= 0) { const fraction = Math.abs(prevY - y) < 1e-9 ? 0 : prevY / (prevY - y); return prevX + (x - prevX) * fraction; }
    prevX = x; prevY = y;
  }
  return hi;
}
function fly() {
  if (currentStage()?.type === "coefficients") { checkCoefficientStep(); return; }
  if (!game.calcUnlocked || game.resolved || game.phaseFinished) return;
  const vals = ["input-a", "input-b", "input-c"].map(id => Number($(id).value));
  if (vals.some((n, i) => $( ["input-a", "input-b", "input-c"][i] ).value.trim() === "" || !Number.isFinite(n))) { feedback(ui.flightFeedback, "Tente de novo", false); return; }
  const [a, b, c] = vals; if (a === 0) { feedback(ui.flightFeedback, "Tente de novo", false); return; }
  if (game.flightAttempts >= 3 || game.batteries <= 0) return;
  game.flightAttempts++; const correct = validateFlight(game.phase, a, b, c);
  ui.flightFeedback.textContent = ""; lockControls(true); ui.game.classList.add("flight-in-progress");
  const destination = correct ? game.phase.endX : failureLanding(game.phase, a, b, c);
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  animateFlight({ a, b, c, destination, correct, start: performance.now(), duration: reducedMotion ? 120 : 2000 });
}
function lockControls(locked) {
  ["input-a", "input-b", "input-c", "fly"].forEach(id => { const control = $(id); if (control) control.disabled = locked || (id.startsWith("input-") && control.dataset.fixed === "true"); });
  ui.hintButton.disabled = locked || game.resolved || game.phaseFinished;
}
function animateFlight(flight) {
  flightAnimation = flight;
  function frame(now) {
    const progress = Math.min(1, (now - flight.start) / flight.duration);
    drawScene(flight, progress);
    if (progress < 1) requestAnimationFrame(frame);
    else finishFlight(flight);
  }
  requestAnimationFrame(frame);
}
function finishFlight(flight) {
  lockControls(false); ui.game.classList.remove("flight-in-progress");
  if (flight.correct) {
    game.resolved = true; ui.hintButton.disabled = true;
    const phasePoints = pointsForCurrentPhase();
    const mult = [1, .5, .25][3 - game.batteries] || .25; const points = phasePoints * mult - (phasePoints * .2 * game.hintStagesUsed.length);
    game.pendingPoints = Math.max(0, Number(points.toFixed(1))); game.pendingTeam = currentTeamIndex();
    game.phaseScored = true;
    tocarSomResultado("botao-acerto"); makeParticles(); drawScene(flight, 1, true);
    feedback(ui.flightFeedback, window.innerWidth > 800 ? PHASE_STORY[game.phaseIndex].delivery : "Certo!", true);
    endPhase(true, "Entrega concluída.");
  } else {
    spendBattery(); game.phase.lastAttempt = flight; tocarSomResultado("botao-erro");
    feedback(ui.flightFeedback, "Tente de novo", false);
    if (game.batteries > 0 && game.flightAttempts < 3) {
      drawScene(flight, 1, true);
      game.stageIndex = Math.max(0, game.stageIndex - 1);
      renderCurrentStage(true);
    }
    else endPhase(false, "As baterias acabaram antes da entrega.");
  }
}
function hint() {
  if (!game || game.phaseFinished || game.answerFeedbackPending) return;
  const stageKey = game.stageIndex;
  if (game.hintStagesUsed.includes(stageKey)) { showHint(); return; }
  $("hint-confirm").showModal();
}
function showHint() {
  if (!game || game.phaseFinished) return;
  const stageKey = game.stageIndex;
  const p = game.phase; let msg;
  switch (p.index) {
    case 0: msg = stageKey === 0 ? "Em ax² + bx + c, o sinal de a indica para que lado abre a parábola." : `Pousar em x = ${p.T} significa f(${p.T}) = 0. Substitua x por ${p.T} em ax² + bx + c.`; break;
    case 1: msg = stageKey === 0 ? `Use f(x) = ax² + bx. Substitua x por ${p.T} e iguale f(${p.T}) a zero.` : `As raízes são 0 e ${p.T}. Use f(x) = ax² + bx e substitua x por ${p.T}.`; break;
    case 2: msg = stageKey === 0 ? "Use xv = −b/2a com os coeficientes conhecidos." : stageKey === 1 ? `Em f(x) = ax² + bx + c, substitua x por ${p.h} e c por 0.` : `Substitua x = ${p.h} em ax² + bx + c e iguale a altura a ${p.H}.`; break;
    case 3: msg = stageKey === 0 ? `Para as raízes ${p.r1} e ${p.r2}, o vértice fica no ponto médio: xv = (r₁ + r₂)/2.` : stageKey === 1 ? `Use f(x) = a(x − ${p.r1})(x − ${p.r2}) e substitua x por xv.` : `Use f(x) = a(x − ${p.r1})(x − ${p.r2}) e a altura máxima ${p.Hmax}.`; break;
    default: msg = stageKey === 0 ? `Use f(x) = a(x − ${p.xv})² + ${p.yv} e a condição f(0) = ${p.y0}.` : `Use f(x) = a(x − ${p.xv})² + ${p.yv}; confira a condição do ponto de saída (0, ${p.y0}).`;
  }
  if (!game.hintStagesUsed.includes(stageKey)) { game.hintStagesUsed.push(stageKey); game.hintUsed = true; }
  ui.hintCopy.innerHTML = mathMarkup(msg); ui.hintCopy.classList.add("visible");
}
function showResults() {
  showScreen(ui.result);
  const litPhases = new Set(game.phaseResults.filter(result => result.points > 0).map(result => result.phase));
  const litCount = litPhases.size;
  const title = litCount === 5
    ? '<span class="result-title-line">A cidade voltou a</span><span class="result-accent">brilhar!</span>'
    : litCount >= 3
      ? '<span class="result-title-line">A cidade quase voltou a</span><span class="result-accent">brilhar.</span>'
      : litCount >= 1
        ? '<span class="result-title-line">Algumas torres voltaram ao</span><span class="result-accent">ar.</span>'
        : '<span class="result-title-line">A cidade continua no</span><span class="result-accent">escuro.</span>';
  $("result-title").innerHTML = title;
  const teamWinner = game.scores[0] === game.scores[1]
    ? game.batteriesSpent[0] === game.batteriesSpent[1] ? -1 : game.batteriesSpent[0] < game.batteriesSpent[1] ? 0 : 1
    : game.scores[0] > game.scores[1] ? 0 : 1;
  const soloFinalScore = Math.min(100, game.scores[0]);
  const summary = game.mode === "solo"
    ? `${litCount} de 5 torres no ar. Você fez ${fmt(soloFinalScore)} de 100 pontos.`
    : `${litCount} de 5 torres no ar. ${teamWinner < 0 ? "Empate!" : `${escapeHTML(game.names[teamWinner])} venceu!`}`;
  $("result-copy").textContent = summary;
  $("final-scoreboard").innerHTML = game.mode === "solo"
    ? `<span class="score-pill score-pill-solo">${fmt(soloFinalScore)} pts</span>`
    : game.names.map((name, index) => {
      const winner = teamWinner === index;
      const spent = game.batteriesSpent[index];
      const batteryLabel = spent === 1 ? "1 bateria gasta" : `${spent} baterias gastas`;
      return `<span class="score-pill${winner ? " is-winner" : ""}">${escapeHTML(name)} <b>${fmt(game.scores[index])} pts</b><small>${batteryLabel}</small></span>`;
    }).join("");
  document.querySelectorAll("#result-screen [data-result-phase]").forEach(tower => {
    tower.dataset.lit = String(litPhases.has(Number(tower.dataset.resultPhase) - 1));
  });
  const windows = document.querySelector("#result-screen .cover-windows");
  if (windows) {
    windows.dataset.litCount = String(litCount);
    windows.querySelectorAll("[data-window-stage]").forEach((stage, index) => { stage.dataset.active = String(index < litCount); });
  }
  selectedMode = game.mode;
  replayTeamNames = game.mode === "teams" ? [...game.names] : null;
  replayFromResult = false;
  setResultMenuSelection(0);
  positionResultDrone();
  ui.result.focus({ preventScroll: true });
  tocarSomResultado("botao-acerto");
}
function setResultMenuSelection(index) {
  resultMenuSelection = (index + 2) % 2;
  ui.result.querySelectorAll(".result-menu .menu-option").forEach((button, buttonIndex) => {
    const selected = buttonIndex === resultMenuSelection;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-current", String(selected));
  });
}
function positionResultDrone() {
  const art = document.querySelector("#result-screen .cover-art");
  if (!art) return;
  const mainTowerX = window.innerWidth <= 700 ? 1006 : 1200;
  const scale = art.getBoundingClientRect().width / art.viewBox.baseVal.width;
  art.style.setProperty("--result-flight-x", `${(mainTowerX - 820 - 82) * scale}px`);
}
function feedback(el, message, good) {
  window.clearTimeout(el.feedbackTimer);
  el.textContent = message; el.className = `feedback ${good ? "good" : "bad"}`;
  el.feedbackTimer = window.setTimeout(() => { el.textContent = ""; el.className = "feedback"; }, 1800);
}
function showPhaseSolutionShortcut() {
  if (!game || ui.game.classList.contains("hidden")) return;
  $("solution-title").textContent = `Fase ${game.phaseIndex + 1} — ${PHASE_NAMES[game.phaseIndex]}`;
  $("solution-result").textContent = game.phaseFinished ? $("solution-result").textContent : "Resolução da função desta fase";
  $("solution-attempt").textContent = game.phaseFinished ? $("solution-attempt").textContent : "";
  ui.solutionBody.innerHTML = readSolution(game.phase, Boolean(game.resolutionSuccess));
  $("solution-continue").textContent = game.phaseFinished ? (game.phaseIndex < 4 ? "Próxima fase" : "Ver resultado") : "Fechar";
  solutionReturnFocus = document.activeElement;
  if (!ui.solutionDialog.open) ui.solutionDialog.showModal();
  $("solution-continue").focus();
}
function soundIsOn() { return !audioMuted; }
function updateSoundButton() {
  const button = $("sound-toggle"); const soundOn = soundIsOn();
  const slash = soundOn ? "" : '<path d="m4 4 16 16"/>';
  button.querySelector("svg").innerHTML = `<path d="M4 10v4h4l5 4V6l-5 4H4Z"/><path d="M16 9a5 5 0 0 1 0 6M18.5 6.5a9 9 0 0 1 0 11"/>${slash}`;
  button.disabled = false;
  button.setAttribute("aria-label", soundOn ? "Silenciar sons" : "Ativar sons");
  button.title = soundOn ? "Silenciar sons" : "Ativar sons";
}
function reportMusicError(erro) {
  musicPlayPending = false; musicFailed = true; musica.pause();
  updateSoundButton();
  console.error("Erro na música:", erro, musica.src);
}
function handleMusicPlaybackError(erro) {
  if (erro?.name === "NotAllowedError" || erro?.name === "AbortError") {
    musicPlayPending = false;
    updateSoundButton();
    return;
  }
  reportMusicError(erro);
}
function watchMusicPlay(playPromise) {
  if (playPromise && typeof playPromise.then === "function") {
    playPromise.then(() => { musicPlayPending = false; updateSoundButton(); }, handleMusicPlaybackError);
  } else { musicPlayPending = false; updateSoundButton(); }
}
function requestMusicPlayback() {
  if (!musicRequested || audioMuted || musicFailed || !musica.paused || musicPlayPending) return;
  musicPlayPending = true;
  try { watchMusicPlay(musica.play()); }
  catch (erro) { handleMusicPlaybackError(erro); }
}
function stopResultSounds() {
  ["botao-acerto", "botao-erro"].forEach(name => {
    const audio = effectSounds[name]?.audio; if (!audio) return;
    audio.pause(); audio.currentTime = 0;
  });
}
function stopEffectSounds() {
  Object.values(effectSounds).forEach(sound => {
    if (!sound.audio) return;
    sound.audio.pause(); sound.audio.currentTime = 0;
  });
}
function tocarSom(nome) {
  if (audioMuted) return;
  const sound = effectSounds[nome]; if (!sound || sound.failed || !sound.audio) return;
  try {
    if (nome === "botao-acerto" || nome === "botao-erro") stopResultSounds();
    sound.audio.currentTime = 0;
    sound.audio.volume = sound.volume;
    const playback = sound.audio.play();
    if (playback && typeof playback.then === "function") playback.then(undefined, erro => {
      if (sound.audio.error) { sound.failed = true; warnSoundMissing(sound.path); }
      else console.warn("Falha ao reproduzir som:", sound.path, erro);
    });
  } catch (erro) { console.warn("Falha ao reproduzir som:", sound.path, erro); }
}
function tocarSomResultado(nome) {
  outcomeSoundThisTask = true;
  tocarSom(nome);
  window.setTimeout(() => { outcomeSoundThisTask = false; }, 0);
}
function applyTheme(theme, remember = true) {
  activeTheme = theme === "light" ? "light" : "dark";
  document.documentElement.dataset.theme = activeTheme;
  document.documentElement.style.colorScheme = activeTheme;
  $("theme-color").content = activeTheme === "light" ? "#f4f7fb" : "#090d1b";
  const toggle = $("theme-toggle");
  const sun = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>';
  const moon = '<path d="M20.2 15.4A8.4 8.4 0 0 1 8.6 3.8 8.5 8.5 0 1 0 20.2 15.4Z"/>';
  toggle.querySelector(".icon-theme").innerHTML = activeTheme === "dark" ? sun : moon;
  toggle.setAttribute("aria-label", activeTheme === "dark" ? "Ativar tema claro" : "Ativar tema escuro");
  toggle.title = activeTheme === "dark" ? "Tema claro" : "Tema escuro";
  syncStoryTheme();
  if (remember) { try { localStorage.setItem("drone-parabola-theme", activeTheme); } catch (_) { /* armazenamento opcional */ } }
  if (game) drawScene(flightAnimation, 1, Boolean(flightAnimation));
}
function loadTheme() {
  let saved = "dark";
  try { saved = localStorage.getItem("drone-parabola-theme") || "dark"; } catch (_) { /* armazenamento opcional */ }
  applyTheme(saved, false);
}
function canvasSize() {
  const rect = ui.canvas.getBoundingClientRect(); const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.max(1, Math.round(rect.width * dpr)); const height = Math.max(1, Math.round(rect.height * dpr));
  if (ui.canvas.width !== width || ui.canvas.height !== height) { ui.canvas.width = width; ui.canvas.height = height; }
  const ctx = ui.canvas.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); return { ctx, width: rect.width, height: rect.height };
}
function drawScene(flight = null, progress = 1, finished = false) {
  if (!game) return;
  const { ctx, width: w, height: h } = canvasSize(); if (w < 10 || h < 10) return;
  ctx.clearRect(0, 0, w, h);
  const p = game.phase; const range = getRange(p, flight); const xmin = range.min, xmax = range.max;
  let ymin = range.ymin, ymax = range.ymax;
  if (flight) for (let i = 0; i <= 100; i++) { const x = xmin + (xmax - xmin) * i / 100; const y = flight.a*x*x+flight.b*x+flight.c; ymin = Math.min(ymin, y); ymax = Math.max(ymax, y); }
  if (flight) { ymin = Math.min(ymin, 0); ymax = Math.max(ymax, 0); }
  const padY = Math.max(2, (ymax - ymin) * .16); ymin -= padY; ymax += padY;
  // Limita somente a janela visual em voos extremos; as contas e a validação seguem sem alteração.
  ymin = Math.max(-1, ymin); ymax = Math.min(60, ymax);
  const fullScreenScene = document.body.classList.contains("phase-active") && window.innerWidth > 800;
  const chartHeight = fullScreenScene ? h : Math.max(268, Math.min(460, window.innerHeight - 250, (ymax - ymin) * 8 + 52));
  if (Math.abs(ui.canvas.parentElement.getBoundingClientRect().height - chartHeight) > 1) {
    ui.canvas.parentElement.style.height = `${chartHeight}px`;
    requestAnimationFrame(() => drawScene(flight, progress, finished));
    return;
  }
  const plot = fullScreenScene ? { left: 68, right: w - 42, top: 84, bottom: h - 66 } : { left: 36, right: w - 17, top: 15, bottom: h - 37 };
  const X = x => plot.left + (x - xmin) / (xmax - xmin) * (plot.right - plot.left);
  const Y = y => plot.bottom - (y - ymin) / (ymax - ymin) * (plot.bottom - plot.top);
  // Discreta quadrícula cartesiana, com referência e sem escala destacada.
  drawCity(ctx, w, h, X, Y, p, fullScreenScene);
  const lightTheme = activeTheme === "light";
  ctx.lineWidth = fullScreenScene ? 1.1 : 1; ctx.strokeStyle = lightTheme ? (fullScreenScene ? "#70849c55" : "#8091a733") : (fullScreenScene ? "#839bb355" : "#26354a55");
  for (let x = Math.ceil(xmin); x <= xmax; x++) { ctx.beginPath(); ctx.moveTo(X(x), plot.top); ctx.lineTo(X(x), plot.bottom); ctx.stroke(); }
  for (let y = Math.ceil(ymin); y <= ymax; y++) { ctx.beginPath(); ctx.moveTo(plot.left, Y(y)); ctx.lineTo(plot.right, Y(y)); ctx.stroke(); }
  if (ymin <= 0 && ymax >= 0) { ctx.strokeStyle = lightTheme ? "#52657b99" : "#8ea3bd70"; ctx.beginPath(); ctx.moveTo(plot.left, Y(0)); ctx.lineTo(plot.right, Y(0)); ctx.stroke(); }
  if (xmin <= 0 && xmax >= 0) { ctx.strokeStyle = lightTheme ? "#52657b77" : "#8ea3bd55"; ctx.beginPath(); ctx.moveTo(X(0), plot.top); ctx.lineTo(X(0), plot.bottom); ctx.stroke(); }
  ctx.font = fullScreenScene ? "12px ui-monospace, monospace" : "7px ui-monospace, monospace"; ctx.fillStyle = lightTheme ? "#35465d" : "#a0aec2";
  ctx.textAlign = fullScreenScene ? "center" : "start";
  for (let x = Math.ceil(xmin); x <= xmax; x++) ctx.fillText(String(x), fullScreenScene ? X(x) : X(x)-3, plot.bottom+(fullScreenScene ? 23 : 14));
  ctx.textAlign = fullScreenScene ? "right" : "start";
  for (let y = Math.ceil(ymin); y <= ymax; y++) ctx.fillText(String(y), fullScreenScene ? plot.left-12 : 5, Y(y)+(fullScreenScene ? 4 : 3));
  ctx.textAlign = "start";
  drawTargetLabels(ctx, p, X, Y, lightTheme, fullScreenScene);
  const startHeight = p.index === 4 ? p.y0 : 0;
  const startX = X(p.startX), startY = Y(startHeight);
  ctx.save(); ctx.strokeStyle = lightTheme ? "#0b5660" : "#a5f5ee"; ctx.lineWidth = fullScreenScene ? 2.2 : 1.3; ctx.beginPath(); ctx.arc(startX, startY, fullScreenScene ? 10 : 7, 0, Math.PI * 2); ctx.stroke();
  ctx.font = fullScreenScene ? "13px Segoe UI, sans-serif" : "8px Segoe UI, sans-serif"; ctx.fillStyle = lightTheme ? "#33465d" : "#b3c3d7"; ctx.fillText("partida", startX + (fullScreenScene ? 15 : 10), startY - (fullScreenScene ? 13 : 9)); ctx.restore();
  if (!flight) drawDrone(ctx, startX, startY, false, fullScreenScene);
  if (flight) {
    const flightMax = Math.max(1, Math.floor((w - 8) / 2)); const samples = Math.max(20, Math.floor((flightMax - 1) * progress));
    ctx.beginPath();
    for (let i = 0; i <= samples; i++) { const t = i / Math.max(1, flightMax - 1); const x = p.startX + (flight.destination - p.startX) * t; const y = flight.a*x*x+flight.b*x+flight.c; const px = X(x), py = Y(y); if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
    const accent = lightTheme ? "#0b8a7e" : "#62e5dc";
    ctx.strokeStyle = accent; ctx.lineWidth = 2.5; ctx.shadowColor = lightTheme ? "#0b8a7e55" : "#62e5dc99"; ctx.shadowBlur = 9; ctx.stroke(); ctx.shadowBlur = 0;
    const t = Math.min(1, progress); const droneX = p.startX + (flight.destination-p.startX)*t; const droneY = flight.a*droneX*droneX+flight.b*droneX+flight.c;
    drawDrone(ctx, X(droneX), Y(droneY), finished && !flight.correct, fullScreenScene);
    if (finished && !flight.correct) { const landX = X(flight.destination), landY = Y(flight.a*flight.destination**2+flight.b*flight.destination+flight.c); ctx.fillStyle = "#d94569"; ctx.beginPath(); ctx.arc(landX, landY, 4, 0, Math.PI*2); ctx.fill(); ctx.fillStyle = lightTheme ? "#8d2944" : "#ff9ab3"; ctx.font="9px ui-monospace,monospace"; ctx.fillText("queda", Math.min(w-40,landX+7), Math.max(12,landY-8)); }
    if (finished && flight.correct) { for (const part of particles) { ctx.globalAlpha = Math.max(0, part.life); ctx.fillStyle = part.color; ctx.beginPath(); ctx.arc(X(p.endX)+part.dx, Y(flight.a*p.endX*p.endX+flight.b*p.endX+flight.c)+part.dy, 2, 0, Math.PI*2); ctx.fill(); part.life -= .012; part.dy -= .15; } ctx.globalAlpha=1; particles=particles.filter(part=>part.life>0); }
  }
}
function getRange(p, flight) {
  const min = Math.min(0, p.startX) - 1; const max = Math.max(p.endX, p.startX + 4) + 1;
  const maxY = p.index === 2 ? p.H : p.index === 3 ? p.Hmax : p.index === 4 ? p.yv : 0;
  return { min, max, ymin: -1, ymax: Math.max(8, maxY + 3) };
}
function drawCity(ctx, w, h, X, Y, p, fullScreenScene = false) {
  const base = h - 17; const seed = p.index + 4;
  const lightTheme = activeTheme === "light";
  for (let i = 0; i < 9; i++) {
    const bw = w / 10 + (i % 3) * 5; const bx = i * w / 9 - 4; const bh = 24 + ((i * 37 + seed * 13) % 58);
    ctx.fillStyle = lightTheme ? (i % 2 ? "#d9e2ec" : "#cbd7e4") : (i % 2 ? "#121e31" : "#172238"); ctx.fillRect(bx, base - bh, bw, bh);
    ctx.fillStyle = lightTheme ? "#9cb6c766" : "#e8b45a33";
    for (let wy = base-bh+8; wy < base-5; wy+=11) for (let wx = bx+6; wx < bx+bw-4; wx+=11) if ((Math.floor(wx+wy+seed)%3)!==0) ctx.fillRect(wx,wy,3,4);
  }
  const targets = p.index === 3 ? [{x:p.r1,y:0},{x:p.r2,y:0}] : p.index === 2 ? [{x:p.h,y:p.H}] : p.index === 4 ? [{x:p.landing,y:0}] : [{x:p.T,y:0}];
  targets.forEach(({x,y})=>{
    if (x < p.startX-0.5 || x > p.endX+0.5) return;
    const tx=X(x), targetY=Y(y), towerBase=Math.min(h-5,Y(0)+(fullScreenScene?74:25)), towerTop=y>0?targetY:Math.max(fullScreenScene?52:8,Y(0)-(fullScreenScene?86:24));
    ctx.strokeStyle=lightTheme?"#52677f":"#91a4bf";ctx.lineWidth=fullScreenScene?3:2;ctx.beginPath();ctx.moveTo(tx,towerBase);ctx.lineTo(tx,towerTop);ctx.moveTo(tx-(fullScreenScene?13:8),towerTop+8);ctx.lineTo(tx+(fullScreenScene?13:8),towerTop+8);ctx.stroke();
    const successfulDelivery=game.phaseScored && flightAnimation && flightAnimation.correct;
    const lit=successfulDelivery && (!fullScreenScene || Math.abs(x-p.endX)<1e-6);
    ctx.fillStyle=lit?"#ffcf72":(lightTheme?"#475d75":"#9aaac0");ctx.shadowColor=lit?"#ffcf72":"transparent";ctx.shadowBlur=lit?12:0;ctx.beginPath();ctx.arc(tx,targetY,fullScreenScene?6:3.4,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
    if(lit && fullScreenScene){ctx.save();ctx.strokeStyle=lightTheme?"#1e9b5a":"#76f2a2";ctx.lineWidth=2;for(const radius of [12,19]){ctx.beginPath();ctx.arc(tx,targetY,radius,-.82,.82);ctx.stroke();ctx.beginPath();ctx.arc(tx,targetY,radius,Math.PI-.82,Math.PI+.82);ctx.stroke();}ctx.restore();}
  });
}
function targetCoordinates(p) { return p.index === 3 ? [{x:p.r1,y:0},{x:p.r2,y:0}] : p.index === 2 ? [{x:p.h,y:p.H}] : p.index === 4 ? [{x:p.landing,y:0}] : [{x:p.T,y:0}]; }
function drawTargetLabels(ctx, p, X, Y, lightTheme, fullScreenScene = false) {
  const targets = targetCoordinates(p), tower = PHASE_STORY[p.index]; ctx.font = fullScreenScene ? "14px ui-monospace, monospace" : "10px ui-monospace, monospace"; ctx.textAlign = "center"; ctx.fillStyle = lightTheme ? "#14213d" : "#e1ebf8";
  targets.forEach(({x,y}) => {
    const isDestination = Math.abs(x - p.endX) < 1e-6, mainLabel = fullScreenScene && isDestination ? tower.name : (y === 0 ? `x = ${fmt(x)}` : `(${fmt(x)}, ${fmt(y)})`);
    const markerY = y === 0 ? Y(0) - 25 : Y(y) - 9;
    ctx.fillText(mainLabel, X(x), Math.max(12, markerY), fullScreenScene ? 160 : 70);
    if (fullScreenScene && isDestination) {
      ctx.font = fullScreenScene ? "10px ui-monospace, monospace" : "7px ui-monospace, monospace";
      ctx.fillText(y === 0 ? `x = ${fmt(x)}` : `(${fmt(x)}, ${fmt(y)})`, X(x), y === 0 ? Y(0) + (fullScreenScene ? 19 : 12) : Y(y) + (fullScreenScene ? 18 : 12));
      ctx.font = fullScreenScene ? "14px ui-monospace, monospace" : "10px ui-monospace, monospace";
    }
  });
  ctx.textAlign = "start";
}
function drawDrone(ctx,x,y,smoke=false,prominent=false) {
  const lightTheme = activeTheme === "light", accent = lightTheme ? "#0b8a7e" : "#62e5dc";
  const floatY = smoke ? 0 : Math.sin(performance.now() / 260) * 1.2;
  ctx.save(); ctx.translate(x, y + floatY); if (prominent) ctx.scale(2.2,2.2);
  if (smoke) {
    ctx.fillStyle = lightTheme ? "#586b7c66" : "#bec9d566";
    [[-8,-8,4],[-3,-14,5],[4,-10,4],[9,-17,3]].forEach(([sx,sy,r])=>{ctx.beginPath();ctx.arc(sx,sy,r,0,Math.PI*2);ctx.fill();});
  }
  ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.lineWidth = 1.7; ctx.strokeStyle = lightTheme ? "#173c4a" : "#e8fffc"; ctx.fillStyle = accent;
  ctx.beginPath(); ctx.moveTo(-5,-2); ctx.lineTo(-15,-7); ctx.moveTo(5,-2); ctx.lineTo(15,-7); ctx.moveTo(-5,1); ctx.lineTo(-14,5); ctx.moveTo(5,1); ctx.lineTo(14,5); ctx.stroke();
  const rotorAngle = performance.now() * .06;
  for (const [rx,ry] of [[-16,-8],[16,-8],[-15,6],[15,6]]) { ctx.beginPath(); ctx.ellipse(rx,ry,5,1.2,rotorAngle,0,Math.PI*2); ctx.stroke(); }
  ctx.shadowColor = accent; ctx.shadowBlur = 5; ctx.beginPath(); ctx.roundRect(-7,-4.5,14,9,4); ctx.fill(); ctx.shadowBlur = 0; ctx.stroke();
  ctx.beginPath(); ctx.arc(0,4,2.1,0,Math.PI*2); ctx.fillStyle = lightTheme ? "#f1fffc" : "#f6ffff"; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0,6); ctx.lineTo(0,10); ctx.stroke();
  ctx.fillStyle = "#d69a50"; ctx.beginPath(); ctx.roundRect(-4,10,8,7,1.5); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-2,12); ctx.lineTo(2,12); ctx.moveTo(-2,14); ctx.lineTo(2,14); ctx.stroke();
  ctx.restore();
}
function animateIdleDrone() {
  if (!game || ui.game.classList.contains("hidden")) { idleDroneFrame = null; return; }
  if (!flightAnimation) drawScene();
  idleDroneFrame = requestAnimationFrame(animateIdleDrone);
}
function makeParticles() { const colors=[activeTheme==="light"?"#0b8a7e":"#62e5dc","#ffbd6a","#8ef2bd","#f3f7ff"];particles=Array.from({length:25},()=>({dx:randInt(-23,23),dy:randInt(-24,24),life:1,color:choose(colors)})); }
function resetFlightCanvas() { flightAnimation=null; particles=[]; drawScene(); }
function startFresh() { game = null; replayFromResult = false; replayTeamNames = null; showScreen(ui.start); }
function returnToStart() {
  const leavingActiveGame = Boolean(game && ui.result.classList.contains("hidden"));
  if (leavingActiveGame) { $("home-confirm").showModal(); return; }
  startFresh();
}
function confirmReturnToStart() {
  $("home-confirm").close();
  if (ui.solutionDialog.open) ui.solutionDialog.close();
  if (ui.teamsDialog.open) ui.teamsDialog.close();
  game = null;
  ui.hintCopy.textContent = "";
  ui.hintCopy.classList.remove("visible");
  showScreen(ui.start);
  setMenuSelection(0);
}
function installEvents() {
  document.addEventListener("click", event => {
    startCoverFromGesture();
    const target = event.target instanceof Element ? event.target : event.target?.parentElement;
    const button = target?.closest('button, [role="button"]');
    if (!button) return;
    queueMicrotask(() => {
      if (outcomeSoundThisTask) { outcomeSoundThisTask = false; return; }
      tocarSom("botao-clique");
    });
  }, true);
  document.querySelector(".brand").addEventListener("click", event => { event.preventDefault(); returnToStart(); });
  $("home-button").addEventListener("click", returnToStart);
  $("home-confirm-leave").addEventListener("click", confirmReturnToStart);
  $("home-confirm-stay").addEventListener("click", () => $("home-confirm").close());
  $("hint-confirm-show").addEventListener("click", () => { $("hint-confirm").close(); showHint(); });
  $("hint-confirm-cancel").addEventListener("click", () => $("hint-confirm").close());
  $("play").addEventListener("click", playFromMenu);
  $("mode-toggle").addEventListener("click", () => changeMode());
  $("how-to").addEventListener("click", () => openExplanation("help"));
  ui.menu.querySelectorAll("[data-menu-index]").forEach(item => item.addEventListener("mouseenter", () => setMenuSelection(Number(item.dataset.menuIndex))));
  $("story-next").addEventListener("click", advanceStory); $("story-back").addEventListener("click", backStory); $("story-skip").addEventListener("click", skipStory);
  $("phase-briefing-continue").addEventListener("click", () => ui.phaseBriefing.close());
  ui.phaseBriefing.addEventListener("close", beginPhaseQuestions);
  function closeTeamsDialog() {
    ui.teamsDialog.close();
    if (replayFromResult) { showScreen(ui.result); ui.result.focus({ preventScroll: true }); }
    else $("play").focus();
  }
  $("team-back").addEventListener("click", closeTeamsDialog);
  $("teams-close").addEventListener("click", closeTeamsDialog);
  $("team-follow").addEventListener("click", () => { ui.teamsDialog.close(); if (replayFromResult) game = null; replayFromResult = false; startMission(); });
  $("fly").addEventListener("click", fly); ui.hintButton.addEventListener("click", hint);
  document.addEventListener("pointerdown", event => {
    if (!ui.hintButton.contains(event.target) && !ui.hintCopy.contains(event.target)) ui.hintCopy.classList.remove("visible");
  });
  ["input-a", "input-b", "input-c"].forEach((id, i) => $(id).addEventListener("input", event => {
    if (game) {
      game.coefficients[["a", "b", "c"][i]] = event.target.value;
      if (currentStage()?.type === "coefficients") { ui.flightFeedback.textContent = ""; ui.flightFeedback.className = "feedback"; }
    }
  }));
  $("solution-continue").addEventListener("click", continueFromSolution);
  $("play-again").addEventListener("click", () => {
    if (!game) return;
    if (musicRequested && !audioMuted) requestMusicPlayback();
    selectedMode = game.mode;
    replayTeamNames = game.mode === "teams" ? [...game.names] : null;
    if (selectedMode === "teams") {
      if (replayTeamNames) { $("team1-name").value = replayTeamNames[0] || "Equipe Aurora"; $("team2-name").value = replayTeamNames[1] || "Equipe Eclipse"; }
      replayFromResult = true;
      ui.teamsDialog.showModal();
      $("team1-name").focus();
    } else { game = null; replayFromResult = false; startMission(); }
  });
  $("back-home").addEventListener("click", startFresh);
  ui.result.querySelectorAll(".result-menu .menu-option").forEach((button, index) => {
    button.addEventListener("mouseenter", () => setResultMenuSelection(index));
    button.addEventListener("focus", () => setResultMenuSelection(index));
  });
  ui.calcQuestions.addEventListener("click", e => {
    if (e.target.closest(".answer-submit")) { checkCalculation(); return; }
    const choice = e.target.closest(".sign-choice"); if (!choice) return;
    ui.calcQuestions.querySelectorAll(".sign-choice").forEach(button => { const selected = button === choice; button.classList.toggle("selected", selected); button.classList.remove("answer-wrong", "answer-correct"); button.setAttribute("aria-pressed", String(selected)); });
    ui.calcFeedback.textContent = ""; ui.calcFeedback.className = "feedback";
    checkCalculation();
  });
  ui.calcQuestions.addEventListener("input", e => {
    if (e.target.matches(".calc-input")) ui.calcQuestions.querySelector(".answer-submit")?.classList.remove("answer-correct", "answer-wrong");
  });
  $("theme-toggle").addEventListener("click", () => applyTheme(activeTheme === "dark" ? "light" : "dark"));
  $("sound-toggle").addEventListener("click", () => {
    if (soundIsOn()) {
      audioMuted = true; musica.muted = true; if (musicRequested) musica.pause(); stopEffectSounds();
    } else {
      audioMuted = false; musica.muted = false; requestMusicPlayback();
    }
    updateSoundButton();
  });
  musica.addEventListener("playing", () => { musicPlayPending = false; updateSoundButton(); });
  musica.addEventListener("pause", updateSoundButton);
  musica.addEventListener("error", () => {
    musicPlayPending = false; musicFailed = true;
    console.error("Erro na música:", musica.src, musica.error);
    updateSoundButton();
  });
  $("fullscreen").addEventListener("click", async () => { try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen(); else await document.exitFullscreen(); } catch (_) { $("fullscreen").title="Tela cheia indisponível neste navegador"; } });
  document.addEventListener("fullscreenchange", () => $("fullscreen").setAttribute("aria-label", document.fullscreenElement ? "Sair da tela cheia" : "Ativar tela cheia"));
  document.addEventListener("keydown", e => {
    if (!introReady) { startCoverFromGesture(); return; }
    if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "g") { e.preventDefault(); showPhaseSolutionShortcut(); return; }
    if (ui.teamsDialog.open) {
        if (e.key === "Escape") { e.preventDefault(); closeTeamsDialog(); }
      return;
    }
      if (!ui.result.classList.contains("hidden")) {
        if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); setResultMenuSelection(resultMenuSelection + 1); }
        else if (e.key === "Enter") { e.preventDefault(); ui.result.querySelectorAll(".result-menu .menu-option")[resultMenuSelection]?.click(); }
        return;
      }
    if (!ui.start.classList.contains("hidden")) {
      if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); setMenuSelection(menuSelection + (e.key === "ArrowDown" ? 1 : 2)); }
      else if (e.key === "ArrowLeft" || e.key === "ArrowRight") { if (menuSelection === 2) { e.preventDefault(); tocarSom("botao-clique"); changeMode(); } }
      else if (e.key === "Enter") { e.preventDefault(); tocarSom("botao-clique"); if (menuSelection === 0) playFromMenu(); else if (menuSelection === 1) openExplanation("help"); else changeMode(); }
      else if (e.key === "Escape") { e.preventDefault(); setMenuSelection(0); }
      return;
    }
    if (!ui.story.classList.contains("hidden")) {
      if (e.key === "ArrowRight" || e.key === "ArrowDown" || e.key === "Enter") { e.preventDefault(); if (e.key === "Enter") tocarSom("botao-clique"); advanceStory(); }
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); backStory(); }
      else if (e.key === "Escape") { e.preventDefault(); tocarSom("botao-clique"); if (storyMode === "manual") closeManual(); else skipStory(); }
    }
  });
  window.addEventListener("pointermove", event => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const dx = (event.clientX / window.innerWidth - .5) * 20, dy = (event.clientY / window.innerHeight - .5) * 14;
    document.querySelectorAll(".cover-world [data-parallax]").forEach(layer => {
      const depth = Number(layer.dataset.parallax || 0); layer.style.translate = `${dx * depth}px ${dy * depth}px`;
    });
  }, { passive: true });
  document.querySelectorAll("[data-close]").forEach(btn=>btn.addEventListener("click",()=>$(btn.dataset.close).close()));
  ui.solutionDialog.addEventListener("close", () => {
    const target = solutionReturnFocus;
    solutionReturnFocus = null;
    if (target?.isConnected && !target.disabled) target.focus();
    else { ui.game.tabIndex = -1; ui.game.focus(); }
  });
  $("calc-questions").addEventListener("keydown", e=>{if(e.key==="Enter"&&e.target.id==="stage-answer"){e.preventDefault();checkCalculation();}});
  layoutCoverArt(); window.addEventListener("resize",()=>{drawScene();layoutCoverArt();if(!ui.result.classList.contains("hidden"))positionResultDrone();});
  if ("ResizeObserver" in window) { resizeObserver = new ResizeObserver(()=>drawScene()); resizeObserver.observe(ui.canvas); }
}

// Auto-teste disponível no console: runDroneAutoTests(). Gera 50 casos de cada fase.
function runDroneAutoTests() {
  const totals = [];
  for (let index=0; index<5; index++) {
    let passed=0;
    for (let n=0; n<50; n++) {
      const p=newPhase(index); const valid=validateFlight(p,p.a,p.b,p.c);
      const integerAnswers=[p.a,p.b,p.c,...p.calc.flatMap(q=>q.answers), ...(p.index===4?[p.landing]:[])].every(Number.isInteger);
      if(valid && integerAnswers && p.a<0) passed++;
    }
    totals.push({ fase:index+1, aprovados:passed, total:50 });
  }
  const ok=totals.every(row=>row.aprovados===row.total);
  console[ok?"info":"error"]("Auto-teste Drone Parábola:",totals);
  return { ok, totals };
}
window.runDroneAutoTests=runDroneAutoTests;

installEvents();
loadTheme();
updateSoundButton();
drawScene();

// Resolução final da fase: conteúdo educativo e avanço também após derrota.
function resolutionNumber(n) { const s = fmt(n); return s.startsWith("-") ? `−${s.slice(1)}` : s; }
function resolutionFactor(n) { return n < 0 ? `(−${resolutionNumber(-n)})` : resolutionNumber(n); }
function resolutionCoefficientPrefix(n) { return Math.abs(n - 1) < 1e-9 ? "" : Math.abs(n + 1) < 1e-9 ? "−" : resolutionNumber(n); }
function resolutionDifference(n) { return n < 0 ? `x − (${resolutionNumber(n)})` : `x − ${resolutionNumber(n)}`; }
function polynomialMarkup(a, b, c) {
  const terms = [{ value: a, power: 2 }, { value: b, power: 1 }, { value: c, power: 0 }].filter(t => Math.abs(t.value) > 1e-9);
  if (!terms.length) return '<span class="math">f(x) = 0</span>';
  return `<span class="math">${resolutionZeroMarkup(`f(x) = ${terms.map((t, i) => `${i ? (t.value < 0 ? " − " : " + ") : (t.value < 0 ? "−" : "")}${t.power && Math.abs(Math.abs(t.value) - 1) < 1e-9 ? "" : resolutionNumber(Math.abs(t.value))}${t.power === 2 ? "x<sup>2</sup>" : t.power === 1 ? "x" : ""}`).join("")}`)}</span>`;
}
function resolutionCalc(lines) { return `<div class="resolution-calculation">${lines.filter(Boolean).map(line => `<span>${line}</span>`).join("")}</div>`; }
function resolutionFailureReason(p, f, calculationAttempt = game.lastCalculationAttempt) {
  if (!f && calculationAttempt) {
    const selected = calculationAttempt.kind === "sign" ? (calculationAttempt.value < 0 ? "Negativo" : "Positivo") : resolutionNumber(calculationAttempt.value);
    const answer = calculationAttempt.kind === "sign" ? (calculationAttempt.answer < 0 ? "Negativo" : "Positivo") : resolutionNumber(calculationAttempt.answer);
    const why = [
      "a precisa ser negativo para o drone fazer um arco.",
      `na torre, em x = ${p.T}, o pouso exige f(${p.T}) = 0.`,
      `o ponto mais alto fica na posição x = ${p.h}.`,
      `o vértice fica no meio das torres, em x = ${p.xv}.`,
      `a função precisa passar pelo ponto de saída (0, ${p.y0}) e pelo vértice (${p.xv}, ${p.yv}).`
    ][p.index];
    return `Na etapa de cálculo você escolheu ${selected}; a resposta certa era ${answer}, porque ${why}`;
  }
  if (!f) return "As três tentativas de cálculo terminaram antes do voo.";
  const { a, b, c } = f;
  if (p.index === 0) {
    if (a >= 0) return "O [[a]] era positivo, então a parábola abriu para cima e o drone caiu.";
    if (!closeEnough(c, 0)) return "O drone não saiu do chão: o [[c]] precisa ser [[0]].";
    const landing = -b / a;
    if (landing < p.T - TOLERANCE) return `Quase! O drone pousou em x = ${resolutionNumber(landing)}, antes da torre, que está em x = ${p.T}.`;
    if (landing > p.T + TOLERANCE) return `Foi longe demais: pousou em x = ${resolutionNumber(landing)}, depois da torre.`;
    if (b <= 0) return "Com [[b]] negativo ou zero, o voo não sobe. O [[b]] precisa ser positivo.";
    return `A curva chegou perto, mas o pouso precisa acontecer na torre, em x = ${p.T}.`;
  }
  if (a >= 0) return `O valor de [[a]] era ${resolutionNumber(a)}, então a parábola abriu para cima e não fez o arco pedido.`;
  if (p.index === 1) {
    const landing = -b / a;
    if (!closeEnough(c, 0)) return `O drone saiu a ${resolutionNumber(c)} m; nesta fase ele precisa sair do chão, com c = 0.`;
    if (landing < p.T - TOLERANCE) return `A segunda raiz ficou em x = ${resolutionNumber(landing)}, antes da torre em x = ${p.T}.`;
    if (landing > p.T + TOLERANCE) return `A segunda raiz ficou em x = ${resolutionNumber(landing)}, depois da torre em x = ${p.T}.`;
    return `A raiz na torre precisa ser x = ${p.T}, mas a função digitada não chegou a zero ali.`;
  }
  if (p.index === 2) {
    if (!closeEnough(c, p.c)) return `O drone saiu a ${resolutionNumber(c)} m, mas o ponto de saída desta questão pede ${resolutionNumber(p.c)} m.`;
    const xv = -b / (2 * a), yv = a * xv * xv + b * xv + c;
    if (!closeEnough(xv, p.h)) return `O ponto mais alto ficou em x = ${resolutionNumber(xv)}; a torre está em x = ${p.h}.`;
    return `Na torre, a altura ficou em ${resolutionNumber(yv)} m; a altura pedida era ${p.H} m.`;
  }
  if (p.index === 3) {
    const l = a * p.r1 ** 2 + b * p.r1 + c, r = a * p.r2 ** 2 + b * p.r2 + c, v = a * p.xv ** 2 + b * p.xv + c;
    if (!closeEnough(l, 0)) return `Na torre x = ${p.r1}, a altura ficou ${resolutionNumber(l)}; para pousar, precisava ser 0.`;
    if (!closeEnough(r, 0)) return `Na torre x = ${p.r2}, a altura ficou ${resolutionNumber(r)}; para pousar, precisava ser 0.`;
    return `O ponto mais alto ficou em ${resolutionNumber(v)} m; a altura esperada era ${p.Hmax} m.`;
  }
  if (!closeEnough(c, p.y0)) return `O drone saiu a ${resolutionNumber(c)} m, mas deveria sair a ${p.y0} m.`;
  const xv = -b / (2 * a), yv = a * xv * xv + b * xv + c;
  if (!closeEnough(xv, p.xv)) return `O ponto mais alto ficou em x = ${resolutionNumber(xv)}; a questão pede x = ${p.xv}.`;
  return `No ponto mais alto, a altura ficou em ${resolutionNumber(yv)} m; a questão pede ${p.yv} m.`;
}
function resolutionGraph(p, a, b, c) {
  const roots = rootPair(a, b, c), xv = -b / (2 * a), yv = a * xv * xv + b * xv + c, towerX = p.index < 2 ? p.T : p.index === 2 ? p.h : p.index === 3 ? p.r2 : p.landing;
  const lo = Math.min(0, ...roots, xv, towerX) - .75, hi = Math.max(roots.at(-1) || 0, xv, towerX, 1) + .75, bottom = Math.min(0, yv) - 1, top = Math.max(1, yv) + 2;
  const sx = x => 20 + (x - lo) / (hi - lo) * 220, sy = y => 128 - (y - bottom) / (top - bottom) * 104;
  const curve = Array.from({ length: 41 }, (_, i) => { const x = lo + (hi - lo) * i / 40; return `${i ? "L" : "M"}${sx(x).toFixed(1)},${sy(a * x * x + b * x + c).toFixed(1)}`; }).join(" "), zero = sy(0), tx = sx(towerX), vx = sx(xv), vy = sy(yv);
  return `<svg class="resolution-graph" viewBox="0 0 260 150" role="img" aria-label="Gráfico do voo com raízes, vértice e torre"><path class="resolution-axis" d="M18 ${zero}H242"/><path class="resolution-tower" d="M${tx} 27V${zero} M${tx - 7} 47H${tx + 7} M${tx - 5} 63H${tx + 5}"/><path class="resolution-curve" d="${curve}"/>${roots.map(x => `<circle class="resolution-root" cx="${sx(x)}" cy="${zero}" r="3.5"/>`).join("")}<circle class="resolution-vertex" cx="${vx}" cy="${vy}" r="4"/><text class="resolution-graph-label math" x="${Math.min(218, vx + 7)}" y="${Math.max(14, vy - 6)}">(${resolutionNumber(xv)}, ${resolutionNumber(yv)})</text><text class="resolution-graph-label math" x="${Math.max(18, tx - 9)}" y="20">torre</text>${roots.map(x => `<text class="resolution-graph-label math" x="${Math.max(16, sx(x) - 5)}" y="${Math.min(147, zero + 16)}">${resolutionNumber(x)}</text>`).join("")}</svg>`;
}
function resolutionSteps(p) {
  const { a, b, c } = p, rows = [];
  if (p.index === 0) {
    const t2 = p.T ** 2, at = a * t2, bt = b * p.T;
    rows.push(["O formato do voo", "a define a curva. Negativo abre para baixo, como um arco; positivo abre para cima, como um U. O drone precisa de um arco, então usamos a = −1.", resolutionCalc([`<span class="math">a = ${resolutionNumber(a)} &lt; 0</span>`])]);
    rows.push(["De onde ele sai", "O drone sai do chão em x = 0, então a altura inicial é 0. c representa essa altura; por isso c = 0.", resolutionCalc([`<span class="math">f(0) = c = ${resolutionNumber(c)} = 0</span>`])]);
    rows.push(["Onde ele pousa", `A torre está em x = ${p.T} e fica no chão, então f(${p.T}) precisa dar 0. b controla a inclinação do voo; substituímos x e isolamos b.`, resolutionCalc([`<span class="math">0 = ${resolutionFactor(a)} × ${p.T}² + b × ${p.T}</span>`, `<span class="math">${p.T}² = ${t2}; ${resolutionNumber(a)} × ${t2} = ${resolutionNumber(at)}</span>`, `<span class="math">0 = ${resolutionNumber(at)} + ${p.T}b</span>`, `<span class="math">${p.T}b = ${resolutionNumber(-at)}; b = ${resolutionNumber(-at)} ÷ ${p.T} = ${resolutionNumber(b)}</span>`])]);
    rows.push(["Conferindo", "Na torre, a função precisa resultar em zero porque ela está no chão.", resolutionCalc([`<span class="math">f(${p.T}) = ${resolutionNumber(at)} + ${resolutionNumber(bt)} = 0 ✓</span>`, `<span class="resolution-shortcut">Atalho: com a = −1 e c = 0, b é igual ao x da torre (${p.T}).</span>`])]);
  } else if (p.index === 1) {
    const t2 = p.T ** 2, at = a * t2;
    rows.push(["As raízes", `Raízes são onde o voo toca o chão. O drone sai em x = 0 e pousa na torre em x = ${p.T}.`, resolutionCalc([`<span class="math">x₁ = 0; x₂ = ${p.T}</span>`])]);
    rows.push(["Encontrando b", `A torre está no chão, então f(${p.T}) = 0. Substituímos x e isolamos b.`, resolutionCalc([`<span class="math">0 = ${resolutionFactor(a)} × ${p.T}² + b × ${p.T} + 0</span>`, `<span class="math">${p.T}² = ${t2}; ${resolutionNumber(a)} × ${t2} = ${resolutionNumber(at)}</span>`, `<span class="math">0 = ${resolutionNumber(at)} + ${p.T}b</span>`, `<span class="math">${p.T}b = ${resolutionNumber(-at)}; b = ${resolutionNumber(-at)} ÷ ${p.T} = ${resolutionNumber(b)}</span>`])]);
    rows.push(["Conferindo", "Soma e produto confirmam onde o voo toca o chão.", resolutionCalc([`<span class="math">Soma: −(${resolutionNumber(b)}) ÷ (${resolutionNumber(a)}) = ${resolutionNumber(-b / a)} = 0 + ${p.T} ✓</span>`, `<span class="math">Produto: (${resolutionNumber(c)}) ÷ (${resolutionNumber(a)}) = ${resolutionNumber(c / a)} = 0 × ${p.T} ✓</span>`])]);
  } else if (p.index === 2) {
    const h2 = p.h ** 2, ah = a * h2, bh = b * p.h;
    rows.push(["O ponto mais alto", "O vértice é o ponto mais alto da parábola. xv = −b ÷ (2 × a) mostra onde ele fica.", resolutionCalc([`<span class="math">xv = −(${resolutionNumber(b)}) ÷ (2 × ${resolutionFactor(a)})</span>`, `<span class="math">2 × ${resolutionNumber(a)} = ${resolutionNumber(2 * a)}</span>`, `<span class="math">xv = ${resolutionNumber(-b)} ÷ (${resolutionNumber(2 * a)}) = ${p.h} ✓</span>`])]);
    rows.push(["Encontrando c", `A torre está em x = ${p.h}, na altura ${p.H} m. c é a altura de saída; substituímos a posição e isolamos c.`, resolutionCalc([`<span class="math">${p.H} = ${resolutionFactor(a)} × ${p.h}² + ${resolutionNumber(b)} × ${p.h} + c</span>`, `<span class="math">${p.h}² = ${h2}; ${resolutionNumber(a)} × ${h2} = ${resolutionNumber(ah)}; ${resolutionNumber(b)} × ${p.h} = ${resolutionNumber(bh)}</span>`, `<span class="math">c = ${p.H} − (${resolutionNumber(ah)}) − (${resolutionNumber(bh)}) = ${resolutionNumber(c)}</span>`])]);
    rows.push(["Conferindo", `A torre tem ${p.H} m. Substituímos x pelo ponto mais alto.`, resolutionCalc([`<span class="math">f(${p.h}) = ${resolutionNumber(ah)} + ${resolutionNumber(bh)} + ${resolutionNumber(c)} = ${p.H} ✓</span>`])]);
  } else if (p.index === 3) {
    const d1 = p.xv - p.r1, d2 = p.xv - p.r2, rootSum = p.r1 + p.r2, rootProduct = p.r1 * p.r2;
    rows.push(["As duas torres", "A forma fatorada mostra onde o voo toca o chão: cada parêntese indica uma torre.", resolutionCalc([`<span class="math">f(x) = a(x − ${p.r1})(x − ${p.r2})</span>`, `<span class="math">x = ${p.r1} ⇒ f(x) = 0; x = ${p.r2} ⇒ f(x) = 0</span>`])]);
    rows.push(["O ponto mais alto", "Com duas torres, o ponto mais alto fica no meio. Calculamos a média das posições.", resolutionCalc([`<span class="math">xv = (${p.r1} + ${p.r2}) ÷ 2 = ${p.xv} ✓</span>`])]);
    rows.push(["A altura e o valor de a", `A altura máxima é ${p.Hmax} m. Substituímos o ponto mais alto na forma fatorada para encontrar a.`, resolutionCalc([`<span class="math">${p.Hmax} = a(${p.xv} − ${p.r1})(${p.xv} − ${p.r2})</span>`, `<span class="math">${p.xv} − ${p.r1} = ${d1}; ${p.xv} − ${p.r2} = ${d2}; ${d1} × ${d2} = ${d1 * d2}</span>`, `<span class="math">a = ${p.Hmax} ÷ (${d1 * d2}) = ${resolutionNumber(a)}</span>`])]);
    rows.push(["Expandindo e conferindo", "Abrimos os parênteses para escrever ax² + bx + c e conferir os pousos.", resolutionCalc([`<span class="math">(x − ${p.r1})(x − ${p.r2}) = x² − ${rootSum}x + ${rootProduct}</span>`, `<span class="math">f(x) = ${resolutionFactor(a)}(x² − ${rootSum}x + ${rootProduct})</span>`, polynomialMarkup(a, b, c), `<span class="math">f(${p.r1}) = 0; f(${p.r2}) = 0 ✓</span>`])]);
  } else {
    const dx = -p.xv, dx2 = dx ** 2, dy = p.y0 - p.yv, twiceXv = 2 * p.xv, xv2 = p.xv ** 2, axv2 = a * xv2;
    rows.push(["A forma do voo", "A forma canônica destaca o vértice: xv é sua posição e yv, sua altura.", resolutionCalc([`<span class="math">f(x) = a(x − ${p.xv})² + ${p.yv}</span>`, `<span class="math">Vértice: (${p.xv}, ${p.yv})</span>`])]);
    rows.push(["Usando o ponto de saída", `O drone sai em x = 0 e está a ${p.y0} m de altura. Usamos esse ponto para descobrir a.`, resolutionCalc([`<span class="math">${p.y0} = a(0 − ${p.xv})² + ${p.yv}</span>`, `<span class="math">0 − ${p.xv} = ${resolutionNumber(dx)}; (${resolutionNumber(dx)})² = ${dx2}</span>`, `<span class="math">${p.y0} − ${p.yv} = ${resolutionNumber(dy)} = ${dx2}a</span>`, `<span class="math">a = ${resolutionNumber(dy)} ÷ ${dx2} = ${resolutionNumber(a)}</span>`])]);
    rows.push(["Expandindo e conferindo", "Desenvolvemos os parênteses para obter ax² + bx + c e verificamos a saída.", resolutionCalc([`<span class="math">f(x) = ${resolutionFactor(a)}(x − ${p.xv})² + ${p.yv}</span>`, `<span class="math">= ${resolutionFactor(a)}(x² − ${twiceXv}x + ${xv2}) + ${p.yv}</span>`, polynomialMarkup(a, b, c), `<span class="math">f(0) = ${resolutionNumber(c)} = ${p.y0} ✓</span>`])]);
  }
  return rows.map((v, i) => `<article class="resolution-step"><span class="resolution-step-number">${i + 1}</span><div><h3>${v[0]}</h3><p>${v[1]}</p>${v[2]}</div></article>`).join("");
}
function readSolution(p, success = false) {
  const { a, b, c } = p, delta = b * b - 4 * a * c, xv = -b / (2 * a), yv = a * xv * xv + b * xv + c, flight = success ? null : p.lastAttempt || null, raw = game.coefficients || {};
  const typed = flight ? { a: flight.a, b: flight.b, c: flight.c } : Object.fromEntries(["a", "b", "c"].map(k => [k, Number(raw[k])])), valid = Boolean(flight) || (["a", "b", "c"].every(k => String(raw[k] ?? "").trim() !== "") && Object.values(typed).every(Number.isFinite));
  const differs = valid && ["a", "b", "c"].some(k => !closeEnough(typed[k], p[k])), shown = valid ? typed : { a, b, c }, display = success ? shown : { a, b, c }, roots = rootPair(a, b, c), rootText = roots.length ? roots.map(resolutionNumber).join(" e ") : "não há raízes reais";
  const happened = success ? `Sua resposta está certa!${differs ? " A sua função também vale como resposta." : ""}` : resolutionFailureReason(p, flight);
  const attempt = flight ? `<p class="resolution-attempt-formula">${polynomialMarkup(flight.a, flight.b, flight.c)}</p>` : valid ? `<p class="resolution-attempt-formula">${polynomialMarkup(shown.a, shown.b, shown.c)}</p>` : '<p class="resolution-attempt-formula">Não houve voo: as baterias acabaram nas perguntas de preparação.</p>';
  const extra = p.index === 0 ? `<p><span>Onde toca o chão</span><span class="math">x = 0 e x = ${p.T}</span></p><p><span>Ponto mais alto</span><span class="math">x = ${resolutionNumber(xv)}; f(${resolutionNumber(xv)}) = ${resolutionNumber(yv)} m</span></p>` : `<p><span>Discriminante</span><span class="math">Δ = b² − 4 × a × c = ${resolutionNumber(delta)}</span></p><p><span>Raízes</span><span class="math">x = (${resolutionNumber(-b)} ± √${resolutionNumber(delta)}) ÷ (2 × ${resolutionFactor(a)}) = ${rootText}</span></p><p><span>Soma e produto</span><span class="math">Soma = −b ÷ a = ${resolutionNumber(-b / a)}; produto = c ÷ a = ${resolutionNumber(c / a)}</span></p><p><span>Vértice</span><span class="math">xv = ${resolutionNumber(xv)}; yv = ${resolutionNumber(yv)}</span></p><p><span>Forma fatorada</span><span class="math">${roots.length === 2 ? `f(x) = ${resolutionCoefficientPrefix(a)}(${resolutionDifference(roots[0])})(${resolutionDifference(roots[1])})` : "Não há raízes reais."}</span></p><p><span>Forma canônica</span><span class="math">f(x) = ${resolutionCoefficientPrefix(a)}(${resolutionDifference(xv)})² + ${resolutionNumber(yv)}</span></p>`;
  return `<section class="resolution-happened"><h3 class="resolution-section-title">O QUE ACONTECEU</h3>${attempt}<p>${happened}</p></section><section class="resolution-function"><div><p class="resolution-kicker">${success ? "SUA FUNÇÃO" : "UMA RESPOSTA CERTA"}</p>${polynomialMarkup(display.a, display.b, display.c)}${success && differs ? '<p class="resolution-own-answer">Sua resposta também vale! ✓</p>' : ""}</div>${resolutionGraph(p, display.a, display.b, display.c)}</section><div class="resolution-scroll"><section class="resolution-work"><h3 class="resolution-section-title">PASSO A PASSO</h3>${resolutionSteps(p)}</section><details class="resolution-details"><summary>Quer ver mais contas? (opcional)</summary><div class="resolution-detail-grid">${extra}</div></details></div>`;
}
function endPhase(success, reason) {
  if (!game.phaseScored) { game.pendingPoints = 0; game.pendingTeam = currentTeamIndex(); game.phaseScored = true; }
  if (success && !game.phaseResults.some(row => row.phase === game.phaseIndex)) game.scores[game.pendingTeam] += game.pendingPoints;
  game.phaseResults.push({ phase: game.phaseIndex, success, points: success ? game.pendingPoints : 0, team: game.pendingTeam, reason });
  ui.hintButton.disabled = true; ui.hintButton.classList.add("hidden"); renderHud();
  $("solution-title").textContent = `Fase ${game.phaseIndex + 1} — ${PHASE_NAMES[game.phaseIndex]}`;
  $("solution-result").textContent = success ? `Missão cumprida! +${fmt(game.pendingPoints)} pontos${game.mode === "teams" ? ` para a ${game.names[game.pendingTeam]}` : ""}` : "Não foi desta vez";
  $("solution-result").classList.toggle("is-error", !success);
  $("solution-attempt").textContent = success ? (game.batteries === 3 ? "acertou de primeira" : `na ${4 - game.batteries}ª bateria`) : "As 3 baterias acabaram. Esta fase vale 0 pontos.";
  ui.solutionBody.innerHTML = readSolution(game.phase, success);
  $("solution-continue").textContent = game.phaseIndex < 4 ? "Próxima fase" : "Ver resultado";
  game.resolutionSuccess = success; game.phaseFinished = true; solutionReturnFocus = document.activeElement;
  if (!ui.solutionDialog.open) ui.solutionDialog.showModal(); $("solution-continue").focus();
}
function continueFromSolution() {
  if (!game || !game.phaseFinished) { ui.solutionDialog.close(); return; }
  solutionReturnFocus = null; ui.solutionDialog.close();
  if (game.phaseIndex >= 4) { showResults(); return; }
  game.phaseIndex++; game.phase = newPhase(game.phaseIndex); game.phaseFinished = false; renderPhase();
}

// Apresentação em páginas: um cartão mostra o resultado, o gráfico e um passo por vez.
function resolutionMath(value) { return `<span class="math">${resolutionZeroMarkup(value)}</span>`; }
function resolutionZeroMarkup(value) { return String(value).replace(/(?<![\d.,>])0(?![\d.,<])/g, '<span class="resolution-zero">0</span>'); }
function resolutionExplanation(copy) {
  return String(copy).split(/(?<=\.)\s+|;\s+/u).filter(line => line.trim()).map(line =>
    `<span class="resolution-explanation-line">${line.replace(/\b(negativo|negativa|positivo|positiva|arco|raízes?|vértice|pousar|pouso|soma|produto|forma fatorada|forma canônica|altura de saída|ponto mais alto)\b/giu, '<strong class="resolution-keyword">$1</strong>')}</span>`
  ).join("");
}
function resolutionStepData(p) {
  const shown = p.index === 0 && game.phaseFinished && game.resolutionSuccess ? game.coefficients : p;
  const a = Number(shown.a ?? p.a), b = Number(shown.b ?? p.b), c = Number(shown.c ?? p.c), m = resolutionMath, r = [];
  if (p.index === 0) {
    const t2 = p.T ** 2, at = a * t2, bt = b * p.T;
    r.push({ title: "O formato do voo", copy: `A forma geral é ${m("f(x) = ax² + bx + c")}. O coeficiente ${m("a")} é o número que acompanha ${m("x²")}. Na função do gráfico, observe o termo com ${m("x²")} : ${m(`${resolutionCoefficientPrefix(a)}x²`)}. O número que acompanha ${m("x²")} é ${m(`${resolutionNumber(a)}`)}, então ${m(`a = ${resolutionNumber(a)}`)}. Não estamos escolhendo esse valor: ele já aparece na função. Quando ${m("a")} é positivo, a parábola abre para cima, como um U. Quando ${m("a")} é negativo, ela abre para baixo, como um U de cabeça para baixo. O drone precisa passar pelos prédios e chegar à torre fazendo um arco, então o valor negativo indica o formato do trajeto. No gráfico, o ponto verde é o vértice: o ponto mais alto da parábola.`, lines: [`a = ${resolutionNumber(a)}`], resultLabel: "Coeficiente identificado" });
    r.push({ title: "De onde ele sai", copy: `O drone sai do chão em ${m("x = 0")}, então a altura inicial é ${m("0")}. Na fórmula, quando ${m("x = 0")}, os termos com ${m("x")} desaparecem e só sobra ${m("c")}. Por isso ${m(`c = ${resolutionNumber(c)}`)}.`, lines: [`f(0) = c = ${resolutionNumber(c)}`] });
    r.push({ title: "Onde ele pousa", copy: `Pousar significa altura ${m("0")}, então ${m(`f(${p.T})`)} tem que dar ${m("0")}. ${m("b")} decide o quanto o drone sobe no começo. Somamos ${m(`${-at}`)} aos dois lados e depois dividimos por ${m(`${p.T}`)}.`, lines: [`f(${p.T}) = ${resolutionFactor(a)} × ${p.T}² + b × ${p.T}`, `${p.T}² = ${t2}`, `${resolutionFactor(a)} × ${t2} = ${resolutionNumber(at)}`, `0 = ${resolutionNumber(at)} + ${p.T}b`, `0 + ${resolutionNumber(-at)} = ${resolutionNumber(at)} + ${resolutionNumber(-at)} + ${p.T}b`, `${p.T}b = ${resolutionNumber(-at)}`, `b = ${resolutionNumber(-at)} ÷ ${p.T} = ${resolutionNumber(b)}`], result: `b = ${resolutionNumber(-at)} ÷ ${p.T} = ${resolutionNumber(b)}` });
    r.push({ title: "Conferindo", copy: `É a mesma conta do passo anterior, agora como verificação. Trocamos x pelo número ${m(`${p.T}`)} da torre; a altura precisa dar ${m("0")}.`, lines: [`f(${p.T}) = ${resolutionNumber(at)} + ${resolutionNumber(bt)} = 0`], result: "Deu certo!", tip: `Atalho: ${m("b")} fica igual ao número ${m("x")} da torre somente quando ${m("a = −1")} e ${m("c = 0")}.` });
  } else if (p.index === 1) {
    const t2 = p.T ** 2, at = a * t2;
    r.push({ title: "O formato do voo", copy: `O número ${m("a")} define a curva. Como ${m(`a = ${resolutionNumber(a)} < 0`)}, a parábola abre para baixo e forma um arco.`, lines: [`a = ${resolutionNumber(a)} < 0`], result: "O arco abre para baixo." });
    r.push({ title: "De onde ele sai", copy: `O drone parte do chão em ${m("x = 0")}. Quando ${m("x = 0")}, os termos com x desaparecem e só sobra c; como a altura é ${m("0")}, temos ${m("c = 0")}. Essa é a primeira raiz.`, lines: [`f(0) = c = 0`, `x₁ = 0`], result: "Primeira raiz: x = 0." });
    r.push({ title: "Onde ele pousa", copy: `A segunda raiz fica na torre em ${m(`x = ${p.T}`)}. Pousar significa altura ${m("0")}, então ${m(`f(${p.T})`)} tem que dar ${m("0")}. Somamos ${m(`${-at}`)} aos dois lados e dividimos por ${m(`${p.T}`)} para encontrar b.`, lines: [`f(${p.T}) = ${resolutionFactor(a)} × ${p.T}² + b × ${p.T}`, `${p.T}² = ${t2}`, `${resolutionFactor(a)} × ${t2} = ${resolutionNumber(at)}`, `0 = ${resolutionNumber(at)} + ${p.T}b`, `0 + ${resolutionNumber(-at)} = ${resolutionNumber(at)} + ${resolutionNumber(-at)} + ${p.T}b`, `${p.T}b = ${resolutionNumber(-at)}`, `b = ${resolutionNumber(-at)} ÷ ${p.T} = ${resolutionNumber(b)}`], result: `b = ${resolutionNumber(b)}` });
    r.push({ title: "Conferindo as raízes", copy: `A soma das raízes é ${m("−b ÷ a")} e o produto é ${m("c ÷ a")}. A soma deve dar ${m(`${p.T}`)}; o produto deve dar ${m("0")}.`, lines: [`Soma: −(${resolutionNumber(b)}) ÷ (${resolutionNumber(a)}) = ${resolutionNumber(-b / a)} = 0 + ${p.T} = ${p.T} ✓`, `Produto: (${resolutionNumber(c)}) ÷ (${resolutionNumber(a)}) = ${resolutionNumber(c / a)} = 0 × ${p.T} = 0 ✓`], result: "As duas raízes conferem." });
  } else if (p.index === 2) {
    const h2 = p.h ** 2, ah = a * h2, bh = b * p.h;
    r.push({ title: "O formato do voo", copy: `O número ${m("a")} define a curva. Como ${m(`a = ${resolutionNumber(a)} < 0`)}, o drone faz um arco que abre para baixo.`, lines: [`a = ${resolutionNumber(a)} < 0`], result: "O arco abre para baixo." });
    r.push({ title: "O ponto mais alto", copy: `O vértice é o ponto mais alto da parábola. Usamos ${m("xv = −b ÷ (2 × a)")} para encontrar sua posição.`, lines: [`xv = −(${resolutionNumber(b)}) ÷ (2 × ${resolutionFactor(a)})`, `2 × ${resolutionNumber(a)} = ${resolutionNumber(2 * a)}`, `xv = ${resolutionNumber(-b)} ÷ (${resolutionNumber(2 * a)}) = ${p.h}`], result: `xv = ${p.h}` });
    r.push({ title: "Encontrando c", copy: `O número ${m("c")} é a altura de saída: quando ${m("x = 0")}, os termos com x desaparecem e só sobra c. A torre está em ${m(`x = ${p.h}`)} e mede ${m(`${p.H} m`)}; substituímos esses valores para descobrir c.`, lines: [`${p.H} = ${resolutionFactor(a)} × ${p.h}² + ${resolutionNumber(b)} × ${p.h} + c`, `${p.h}² = ${h2}`, `${resolutionFactor(a)} × ${h2} = ${resolutionNumber(ah)}`, `${resolutionNumber(b)} × ${p.h} = ${resolutionNumber(bh)}`, `c = ${p.H} − (${resolutionNumber(ah)}) = ${resolutionNumber(p.H - ah)}`, `c = ${resolutionNumber(p.H - ah)} − (${resolutionNumber(bh)}) = ${resolutionNumber(c)}`], result: `c = ${resolutionNumber(c)}` });
    r.push({ title: "Conferindo", copy: `Trocamos ${m(`x por ${p.h}`)}. O resultado precisa ser a altura da torre.`, lines: [`f(${p.h}) = ${resolutionNumber(ah)} + ${resolutionNumber(bh)} + ${resolutionNumber(c)} = ${p.H}`], result: "Deu certo!" });
  } else if (p.index === 3) {
    const d1 = p.xv - p.r1, d2 = p.xv - p.r2, sum = p.r1 + p.r2, product = p.r1 * p.r2;
    r.push({ title: "O formato do voo", copy: `O número ${m("a")} define a curva. Negativo abre para baixo. A forma fatorada ${m("f(x) = a(x − r₁)(x − r₂)")} marca onde o voo toca o chão.`, lines: [`a = ${resolutionNumber(a)} < 0`, `f(x) = a(x − ${p.r1})(x − ${p.r2})`], result: "As raízes são as duas torres." });
    r.push({ title: "As duas raízes", copy: `As raízes são os pontos de pouso. Nesta fase, as torres estão em ${m(`x = ${p.r1}`)} e ${m(`x = ${p.r2}`)}.`, lines: [`f(${p.r1}) = 0`, `f(${p.r2}) = 0`], result: "O drone toca o chão nas duas torres." });
    r.push({ title: "O ponto mais alto", copy: `O vértice é o ponto mais alto e fica no meio das duas raízes. Calculamos a média das posições.`, lines: [`xv = (${p.r1} + ${p.r2}) ÷ 2`, `${p.r1} + ${p.r2} = ${sum}`, `xv = ${sum} ÷ 2 = ${p.xv}`], result: `xv = ${p.xv}` });
    r.push({ title: "A altura máxima", copy: `A altura máxima é ${m(`${p.Hmax} m`)}. Substituímos o vértice na forma fatorada para encontrar ${m("a")}.`, lines: [`${p.Hmax} = a(${p.xv} − ${p.r1})(${p.xv} − ${p.r2})`, `${p.xv} − ${p.r1} = ${d1}`, `${p.xv} − ${p.r2} = ${resolutionNumber(d2)}`, `${d1} × ${resolutionFactor(d2)} = ${resolutionNumber(d1 * d2)}`, `a = ${p.Hmax} ÷ (${resolutionFactor(d1 * d2)}) = ${resolutionNumber(a)}`], result: `a = ${resolutionNumber(a)}` });
    r.push({ title: "Expandindo e conferindo", copy: `A forma fatorada mostra as raízes. Abrimos os parênteses e juntamos os termos semelhantes para obter ${m("ax² + bx + c")}. Depois, fazemos a mesma conferência: trocamos x por cada torre; como ambas ficam no chão, as duas contas têm que dar ${m("0")}.`, lines: [`(x − ${p.r1})(x − ${p.r2}) = x² − ${p.r2}x − ${p.r1}x + ${product}`, `= x² − ${sum}x + ${product}`, `a = ${resolutionNumber(a)}; −a × ${sum} = ${resolutionNumber(b)}; a × ${product} = ${resolutionNumber(c)}`, polynomialMarkup(a, b, c).replace(/^<span class="math">|<\/span>$/g, ""), `f(${p.r1}) = 0; f(${p.r2}) = 0 ✓`], result: "Deu certo!" });
  } else {
    const dx = -p.xv, dx2 = dx ** 2, dy = p.y0 - p.yv, twiceXv = 2 * p.xv, xv2 = p.xv ** 2;
    r.push({ title: "O formato do voo", copy: `A forma canônica mostra o vértice. O vértice é o ponto mais alto: ${resolutionMath(`(${p.xv}, ${p.yv})`)}.`, lines: [`f(x) = a(x − ${p.xv})² + ${p.yv}`, `a = ${resolutionNumber(a)} < 0`], result: "O arco abre para baixo." });
    r.push({ title: "De onde ele sai", copy: `O drone começa em ${resolutionMath("x = 0")} e a altura inicial é ${resolutionMath(`${p.y0} m`)}. Na fórmula geral, quando x é zero, só sobra c; aqui essa altura é y₀. Usamos o ponto de saída para encontrar ${resolutionMath("a")}.`, lines: [`${p.y0} = a(0 − ${p.xv})² + ${p.yv}`, `0 − ${p.xv} = ${resolutionNumber(dx)}; (${resolutionNumber(dx)})² = ${dx2}`, `${p.y0} − ${p.yv} = ${resolutionNumber(dy)} = ${dx2}a`, `a = ${resolutionNumber(dy)} ÷ ${dx2} = ${resolutionNumber(a)}`], result: `a = ${resolutionNumber(a)}` });
    r.push({ title: "Expandindo a função", copy: `Desenvolvemos a forma canônica para obter ${resolutionMath("ax² + bx + c")}.`, lines: [`f(x) = ${resolutionFactor(a)}(x − ${p.xv})² + ${p.yv}`, `= ${resolutionFactor(a)}(x² − ${twiceXv}x + ${xv2}) + ${p.yv}`, polynomialMarkup(a, b, c).replace(/^<span class="math">|<\/span>$/g, "")], result: polynomialMarkup(a, b, c).replace(/^<span class="math">|<\/span>$/g, "") });
    r.push({ title: "Conferindo", copy: `Trocamos ${resolutionMath("x = 0")} para verificar a altura de saída.`, lines: [`f(0) = ${resolutionNumber(c)} = ${p.y0}`], result: "Deu certo!" });
  }
  return r;
}
function resolutionGraph(p, a, b, c, stepIndex = 5, extra = false) {
  const roots = rootPair(a, b, c), xv = -b / (2 * a), yv = a * xv * xv + b * xv + c;
  const towerX = p.index < 2 ? p.T : p.index === 2 ? p.h : p.index === 3 ? p.r2 : p.landing;
  const startX = p.startX ?? 0, startY = p.index === 4 ? p.y0 : 0;
  const lo = Math.min(startX, towerX, ...roots, xv) - .8, hi = Math.max(startX, towerX, ...roots, xv, 1) + .8;
  const lowY = Math.min(0, yv) - 2, highY = Math.max(1, yv) + 3;
  const sx = x => 30 + (x - lo) / (hi - lo) * 320, sy = y => 190 - (y - lowY) / (highY - lowY) * 145;
  const floor = sy(0), tx = sx(towerX), sx0 = sx(startX), sy0 = sy(startY), vx = sx(xv), vy = sy(yv);
  const complete = stepIndex >= 5;
  const pathFor = (qa, qb, qc, className) => {
    const qr = rootPair(qa, qb, qc), left = Math.min(...qr), right = Math.max(...qr);
    if (!Number.isFinite(left) || !Number.isFinite(right) || left === right) return "";
    const d = Array.from({ length: 61 }, (_, i) => { const x = left + (right - left) * i / 60; return `${i ? "L" : "M"}${sx(x).toFixed(1)},${sy(qa * x * x + qb * x + qc).toFixed(1)}`; }).join(" ");
    return `<path class="${className}" d="${d}"/>`;
  };
  const rootsMarkup = complete ? roots.map(x => `<circle class="resolution-root" cx="${sx(x)}" cy="${floor}" r="5"/><text class="resolution-graph-label" x="${sx(x)}" y="${Math.min(230, floor + 23)}" text-anchor="middle">x = ${resolutionNumber(x)}</text>`).join("") : "";
  const departure = stepIndex === 2 ? `<circle class="resolution-highlight-point" cx="${sx0}" cy="${sy0}" r="6"/><text class="resolution-graph-label resolution-highlight-label" x="${sx0 + 8}" y="${sy0 - 9}">sai daqui</text>` : "";
  const landing = stepIndex === 3 || stepIndex === 4 ? `<circle class="resolution-highlight-point" cx="${tx}" cy="${floor}" r="6"/><text class="resolution-graph-label resolution-highlight-label" x="${tx}" y="${floor - 12}" text-anchor="middle">pousa aqui</text>` : "";
  const drone = !complete ? `<g class="resolution-drone" transform="translate(${sx0} ${sy0 - 14})"><path d="M-12 0h24M-8 -4l-5 -4m18 4 5 -4"/><circle cx="0" cy="0" r="4"/></g>` : "";
  const curve = complete ? `${extra && p.index === 0 ? pathFor(-2, 2 * towerX, 0, "resolution-curve resolution-curve-alt") : ""}${pathFor(a, b, c, "resolution-curve")}` : "";
  const vertex = complete ? `<circle class="resolution-vertex" cx="${vx}" cy="${vy}" r="6"/><text class="resolution-graph-label" x="${Math.max(68, Math.min(310, vx))}" y="${Math.max(15, vy - 11)}" text-anchor="middle">ponto mais alto (${resolutionNumber(xv)}, ${resolutionNumber(yv)})</text>` : "";
  return `<svg class="resolution-graph" viewBox="0 0 380 245" role="img" aria-label="Cena do voo e torre"><path class="resolution-ground" d="M18 ${floor}H362"/><path class="resolution-tower" d="M${tx} 24V${floor} M${tx - 10} 47H${tx + 10} M${tx - 7} 68H${tx + 7}"/><text class="resolution-graph-label" x="${tx}" y="17" text-anchor="middle">torre</text><text class="resolution-graph-label" x="${tx}" y="${Math.min(232, floor + 22)}" text-anchor="middle">x = ${resolutionNumber(towerX)}</text>${drone}${curve}${rootsMarkup}${departure}${landing}${vertex}</svg>`;
}
function resolutionCalcProduct(coefficient, factor) {
  if (Math.abs(coefficient) < 1e-9) return "";
  if (Math.abs(coefficient - 1) < 1e-9) return factor;
  if (Math.abs(coefficient + 1) < 1e-9) return `(−1) × ${factor}`;
  return `${resolutionFactor(coefficient)} × ${factor}`;
}
function resolutionAtExpression(x, a, b, c) {
  const terms = [];
  if (Math.abs(a) > 1e-9) terms.push(resolutionCalcProduct(a, `${x}²`));
  if (Math.abs(b) > 1e-9) terms.push(resolutionCalcProduct(b, x));
  if (Math.abs(c) > 1e-9) terms.push(resolutionFactor(c));
  return `f(${x}) = ${terms.join(" + ") || "0"}`;
}
function resolutionStepData(p) {
  const usePlayerValues = game.phaseFinished && game.resolutionSuccess, raw = game.coefficients || {};
  const value = key => { const n = parseNumericAnswer(String(raw[key] ?? "")); return usePlayerValues && Number.isFinite(n) ? n : Number(p[key]); };
  const a = value("a"), b = value("b"), c = value("c"), m = resolutionMath, r = [];
  const f = x => a * x * x + b * x + c;
  const add = (title, idea, assembly, lines) => r.push({ title, idea, assembly, lines });
  const extra = (idea, assembly, lines) => add("Extra (opcional)", idea, assembly, lines);
  if (p.index === 0) {
    const T = p.T, T2 = T * T, xv = -b / (2 * a), yv = f(xv);
    add("O que a função mostra", `${m("f(x)")} é a altura do drone na posição ${m("x")}.`, "Três números mudam o voo:", [m("f(x) = ax² + bx + c"), `${m("a")}: o formato da curva`, `${m("b")}: a inclinação da subida`, `${m("c")}: a altura de onde ele sai`]);
    add(`O formato do voo (${m("a")})`, `Se ${m("a")} é negativo, a parábola abre para baixo, como um arco; se positivo, abre para cima.`, `Você escolheu ${m(`a = ${resolutionNumber(a)}`)}; ${a < 0 ? "o drone faz um arco" : "o drone não faz o arco pedido"}.`, [m(`a = ${resolutionNumber(a)}`), m(a < 0 ? "a < 0: abre para baixo" : "a ≥ 0: abre para cima")]);
    add(`De onde ele sai (${m("c")})`, `O drone sai do chão, então sua altura inicial é ${m("0")}.`, `Com ${m("x = 0")}, os termos com ${m("x")} valem zero e só sobra ${m("c")}.`, [m("f(0) = a × 0² + b × 0 + c"), m("0² = 0; a × 0 = 0; b × 0 = 0"), m("f(0) = c"), m(`c = ${resolutionNumber(c)}`)]);
    const secondRoot = -b / a;
    add("Onde ele pousa", `A torre fica no chão; por isso, pousar nela pede altura ${m("0")}.`, `Com ${m("c = 0")}, o segundo pouso acontece em ${m("x = −b ÷ a")}.`, [m("A primeira raiz é x = 0"), m(`−(${resolutionNumber(b)}) ÷ (${resolutionFactor(a)}) = ${resolutionNumber(secondRoot)}`), m(`Torre: x = ${T}`), m(closeEnough(secondRoot, T) ? "O segundo pouso fica na torre ✓" : `O segundo pouso não é x = ${T}`)]);
    add("Conferindo o pouso", `Se a conta fecha, a altura na posição da torre volta a ser ${m("0")}.`, `Com estes valores, conferimos ${m(`f(${T})`)}.`, [m(`${resolutionAtExpression(T, a, b, c)} = ${resolutionNumber(f(T))}`), m(closeEnough(f(T), 0) ? `f(${T}) = 0 ✓` : `f(${T}) = ${resolutionNumber(f(T))} ≠ 0`)]);
    extra("As raízes mostram onde o drone toca o chão; o vértice é o ponto mais alto.", `Nesta função, o pouso esperado fica em ${m(`x = ${T}`)}.`, [m(`Raízes: x = 0 e x = ${T}`), m(`Vértice: (${resolutionNumber(xv)}, ${resolutionNumber(yv)})`)]);
  } else if (p.index === 1) {
    const T = p.T, landing = -b / a, atTower = f(T);
    add("O que é uma raiz", `Raiz é uma posição em que a altura do drone vale ${m("0")}.`, `Ele sai em ${m("x = 0")} e a torre está em ${m(`x = ${T}`)}.`, [m(`x₁ = 0; x₂ = ${T}`)]);
    add("A saída do drone", `Ao sair do chão, a altura inicial é ${m("0")}.`, `Com ${m("x = 0")}, os termos com ${m("x")} somem e sobra ${m("c")}.`, [m("f(0) = a × 0² + b × 0 + c"), m("f(0) = c"), m(`c = ${resolutionNumber(c)}`)]);
    add("A raiz da torre", `No pouso, a função precisa valer ${m("0")}.`, `Trocamos ${m("x")} por ${m(String(T))} e conferimos os valores escolhidos.`, [m(`${T}² = ${T * T}`), m(`${resolutionAtExpression(T, a, b, c)} = ${resolutionNumber(atTower)}`), m(`−b ÷ a = ${resolutionNumber(landing)}`)]);
    add("Conferindo a soma", "A soma das raízes também mostra se o pouso confere.", `Comparamos ${m(`0 + ${T}`)} com ${m("−b ÷ a")}.`, [m(`0 + ${T} = ${T}`), m(`−(${resolutionNumber(b)}) ÷ (${resolutionFactor(a)}) = ${resolutionNumber(-b / a)} ✓`)]);
    add("Conferindo o produto", `O produto das raízes confere com ${m("c ÷ a")}.`, `Uma raiz é ${m("0")}; por isso, o produto esperado é ${m("0")}.`, [m(`0 × ${T} = 0`), m(`${resolutionFactor(c)} ÷ ${resolutionFactor(a)} = ${resolutionNumber(c / a)} ✓`), m(`f(0) = 0; f(${T}) = ${resolutionNumber(atTower)}${closeEnough(atTower, 0) ? " ✓" : ""}`)]);
    extra("O discriminante ajuda a encontrar as raízes pela fórmula quadrática.", `Nesta questão, as raízes conhecidas são ${m(`0 e ${T}`)}.`, [m(`Δ = b² − 4 × a × c = ${resolutionNumber(b * b - 4 * a * c)}`), m(`Forma fatorada: f(x) = ${resolutionFactor(a)} × x × (x − ${T})`)]);
  } else if (p.index === 2) {
    const h = p.h, h2 = h * h, ah = a * h2, bh = b * h, topY = f(h), xv = -b / (2 * a);
    add("O ponto mais alto", "O vértice é o ponto mais alto da parábola.", `Nesta fase, ele fica sobre a torre em ${m(`x = ${h}`)}.`, [m(`xᵥ = −b ÷ (2 × a) = ${resolutionNumber(xv)}`), m(`xᵥ esperado = ${h}`)]);
    add("De onde ele sai", `${m("c")} indica a altura do drone quando ${m("x = 0")}.`, `Com ${m("x = 0")}, os termos com ${m("x")} somem e resta ${m("c")}.`, [m("f(0) = a × 0² + b × 0 + c"), m("f(0) = c"), m(`c = ${resolutionNumber(c)} m`)]);
    add("A altura na torre", `A torre pede altura ${m(`${p.H} m`)}.`, `Trocamos ${m("x")} por ${m(String(h))} e comparamos ${m(`f(${h})`)} com essa altura.`, [m(`${h}² = ${h2}`), m(`${resolutionCalcProduct(a, String(h2))} = ${resolutionNumber(ah)}`), m(`${resolutionCalcProduct(b, String(h))} = ${resolutionNumber(bh)}`), m(`${resolutionAtExpression(h, a, b, c)} = ${resolutionNumber(topY)}`)]);
    add("Conferindo a altura", `O voo precisa alcançar ${m(`${p.H} m`)} na torre.`, `Usamos os valores de ${m("a")}, ${m("b")} e ${m("c")} analisados nesta resolução.`, [m(`${resolutionNumber(ah)} + ${resolutionNumber(bh)} + ${resolutionFactor(c)} = ${resolutionNumber(topY)}`), m(`f(${h}) = ${resolutionNumber(topY)}${closeEnough(topY, p.H) ? " ✓" : `; esperado ${p.H}`}`)]);
    add("Conferindo o vértice", "A posição e a altura precisam coincidir com o topo da torre.", `O ponto mais alto esperado é ${m(`(${h}, ${p.H})`)}.`, [m(`xᵥ = ${resolutionNumber(xv)}; yᵥ = ${resolutionNumber(topY)}`), m(`Vértice esperado: (${h}, ${p.H})`)]);
    extra("A forma canônica mostra diretamente a posição e a altura do vértice.", `Usamos o ponto ${m(`(${h}, ${p.H})`)} da torre.`, [m(`f(x) = a(x − ${h})² + ${p.H}`), m(`Forma geral: ${polynomialMarkup(a, b, c).replace(/^<span class="math">|<\/span>$/g, "")}`)]);
  } else if (p.index === 3) {
    const r1 = p.r1, r2 = p.r2, sum = r1 + r2, product = r1 * r2, xv = (r1 + r2) / 2, d1 = xv - r1, d2 = xv - r2, v = f(xv);
    add("As raízes", "Cada raiz marca uma torre onde o drone toca o chão.", `As torres desta fase ficam em ${m(`x = ${r1}`)} e ${m(`x = ${r2}`)}.`, [m(`f(x) = a(x − ${r1})(x − ${r2})`), m(`f(${r1}) = 0; f(${r2}) = 0`)]);
    add("Multiplicando os fatores", "Cada parêntese vira zero em uma das torres.", "Multiplicamos os dois fatores para abrir a função.", [m(`(x − ${r1})(x − ${r2})`), m(`= x² − ${r1}x − ${r2}x + ${product}`), m(`= x² − ${sum}x + ${product}`)]);
    add("O ponto mais alto", "Com duas torres, o ponto mais alto fica entre elas.", `Calculamos o meio entre ${m(String(r1))} e ${m(String(r2))}.`, [m(`xᵥ = (${r1} + ${r2}) ÷ 2`), m(`xᵥ = ${sum} ÷ 2 = ${resolutionNumber(xv)}`)]);
    add("A altura do voo", `A altura máxima nesta fase é ${m(`${p.Hmax} m`)}.`, "Substituímos o vértice nos fatores para conferir a curva.", [m(`(${resolutionNumber(xv)} − ${r1}) = ${resolutionNumber(d1)}`), m(`(${resolutionNumber(xv)} − ${r2}) = ${resolutionNumber(d2)}`), m(`${resolutionFactor(a)} × ${resolutionFactor(d1)} × ${resolutionFactor(d2)} = ${resolutionNumber(v)}`), m(`yᵥ esperado = ${p.Hmax}`)]);
    add("Conferindo a função", "A função precisa tocar as duas torres e alcançar a altura máxima.", "Conferimos os pousos e o ponto mais alto.", [m(`f(${r1}) = ${resolutionNumber(f(r1))}; f(${r2}) = ${resolutionNumber(f(r2))}`), m(`f(${xv}) = ${resolutionNumber(v)}${closeEnough(v, p.Hmax) ? " ✓" : `; esperado ${p.Hmax}`}`), m(`f(x) = ${polynomialMarkup(a, b, c).replace(/^<span class="math">|<\/span>$/g, "")}`)]);
    extra("A forma canônica também mostra o ponto mais alto.", `O vértice fica em ${m(`(${resolutionNumber(xv)}, ${resolutionNumber(v)})`)}.`, [m(`f(x) = a(x − ${resolutionNumber(xv)})² + ${resolutionNumber(v)}`), m(`Forma fatorada: f(x) = ${resolutionFactor(a)}(x − ${r1})(x − ${r2})`)]);
  } else {
    const xv = p.xv, yv = p.yv, y0 = p.y0, dx = -xv, dx2 = dx * dx, dy = y0 - yv, calcXv = -b / (2 * a), calcYv = f(calcXv), twiceXv = 2 * xv, xv2 = xv * xv;
    add("A forma canônica", "A forma canônica deixa visível o ponto mais alto.", `O vértice desta fase é ${m(`(${xv}, ${yv})`)}.`, [m(`f(x) = a(x − ${xv})² + ${yv}`), m(`xᵥ = ${xv}; yᵥ = ${yv}`)]);
    add("O ponto de saída", `Quando ${m("x = 0")}, a altura do drone precisa ser ${m(`${y0} m`)}.`, `Substituímos o ponto ${m(`(0, ${y0})`)} para conferir a saída.`, [m(`${y0} = a(0 − ${xv})² + ${yv}`), m(`0 − ${xv} = ${resolutionNumber(dx)}; (${resolutionNumber(dx)})² = ${dx2}`), m(`${y0} − ${yv} = ${resolutionNumber(dy)} = ${dx2}a`), m(`a = ${resolutionNumber(dy)} ÷ ${dx2} = ${resolutionNumber(a)}`)]);
    add("Encontrando b e c", `Ao abrir a forma canônica, aparecem os valores de ${m("b")} e ${m("c")}.`, `Usamos o ${m("a")} analisado e o vértice ${m(`(${xv}, ${yv})`)}.`, [m(`b = −2 × a × ${xv} = ${resolutionNumber(b)}`), m(`c = a × ${xv}² + ${yv} = ${resolutionNumber(c)}`)]);
    add("Abrindo os parênteses", "A forma geral ajuda a conferir os três números da função.", "Multiplicamos e juntamos os termos iguais.", [m(`f(x) = ${resolutionFactor(a)}(x − ${xv})² + ${yv}`), m(`(x − ${xv})² = x² − ${twiceXv}x + ${xv2}`), m(`f(x) = ${polynomialMarkup(a, b, c).replace(/^<span class="math">|<\/span>$/g, "")}`)]);
    add("Conferindo o voo", "A função precisa passar pela saída e pelo ponto mais alto.", `Conferimos ${m(`(0, ${y0})`)} e o vértice ${m(`(${xv}, ${yv})`)}.`, [m(`f(0) = ${resolutionNumber(c)} = ${y0}${closeEnough(c, y0) ? " ✓" : ""}`), m(`xᵥ = ${resolutionNumber(calcXv)}; yᵥ = ${resolutionNumber(calcYv)}`)]);
    extra("A forma geral também permite calcular onde o voo toca o chão.", `As raízes são as posições em que ${m("f(x)")} vale ${m("0")}.`, [m(`Δ = b² − 4 × a × c = ${resolutionNumber(b * b - 4 * a * c)}`), m(`Pouso confirmado: x = ${p.landing}`)]);
  }
  return r;
}
function readSolution(p, success = false, preview = false) {
  const flight = success ? null : p.lastAttempt || null, raw = game.coefficients || {};
  const typed = flight ? { a: flight.a, b: flight.b, c: flight.c } : Object.fromEntries(["a", "b", "c"].map(k => [k, Number(raw[k])]));
  const valid = Boolean(flight) || (["a", "b", "c"].every(k => String(raw[k] ?? "").trim() !== "") && Object.values(typed).every(Number.isFinite));
  const differs = valid && ["a", "b", "c"].some(k => !closeEnough(typed[k], p[k]));
  const display = success && valid ? typed : { a: p.a, b: p.b, c: p.c }, reason = !success && !preview ? resolutionFailureReason(p, flight) : "";
  const result = preview ? "Prévia da resolução" : success ? "Missão cumprida" : "Não foi desta vez";
  const points = preview ? "" : success ? `+${fmt(game.pendingPoints)} pontos` : "";
  const phaseTitle = `Fase ${p.index + 1} — ${PHASE_NAMES[p.index]}`;
  const batteryLine = preview ? "" : success ? (game.batteries === 3 ? "acertou de primeira" : `na ${4 - game.batteries}ª bateria`) : "As 3 baterias acabaram. Esta fase vale 0 pontos.";
  const teamLine = !preview && game.mode === "teams" ? `para ${escapeHTML(game.names[game.pendingTeam])}` : "";
  const kicker = preview ? "RESPOSTA DE REFERÊNCIA" : success ? "SUA RESPOSTA" : "UMA RESPOSTA CERTA";
  return `<div class="resolution-layout"><aside class="resolution-left"><div class="resolution-status-row"><span id="solution-result" class="resolution-status ${success || preview ? "is-success" : "is-error"}">${result}</span><p class="resolution-phase-title">${phaseTitle}</p></div><strong class="resolution-points">${points}</strong>${batteryLine ? `<p id="solution-attempt" class="resolution-battery-result">${batteryLine}</p>` : ""}${teamLine ? `<p class="resolution-team">${teamLine}</p>` : ""}${reason ? `<p class="resolution-reason">${resolutionReasonMarkup(reason)}</p>` : ""}<section class="resolution-graph-card"><h3 class="resolution-kicker">${kicker}</h3>${polynomialMarkup(display.a, display.b, display.c)}${resolutionGraph(p, display.a, display.b, display.c)}</section></aside><section class="resolution-step-panel"><p id="solution-step-counter" class="resolution-step-counter"></p><div id="solution-step-content"></div></section></div>`;
}
function readSolution(p, success = false, preview = false) {
  const raw = game.coefficients || {};
  const typed = Object.fromEntries(["a", "b", "c"].map(key => [key, parseNumericAnswer(String(raw[key] ?? "")).valueOf()]));
  const valid = ["a", "b", "c"].every(key => String(raw[key] ?? "").trim() !== "") && Object.values(typed).every(Number.isFinite);
  const display = success && valid ? typed : { a: p.a, b: p.b, c: p.c };
  const diagnosis = success ? "Você acertou! Vamos ver por que funciona." : preview ? "" : resolutionFailureReason(p, p.lastAttempt || null, game.lastCalculationAttempt);
  const result = preview ? "Prévia da resolução" : success ? "Missão cumprida!" : "Não foi desta vez";
  const points = preview ? "" : success ? `+${fmt(game.pendingPoints)} pontos` : "0 pontos";
  const phaseTitle = `Fase ${p.index + 1} — ${PHASE_NAMES[p.index]}`;
  const batteryLine = preview ? "" : success ? (game.batteries === 3 ? "de primeira" : `na ${4 - game.batteries}ª bateria`) : "As 3 baterias acabaram";
  const teamLine = !preview && game.mode === "teams" ? `para ${escapeHTML(game.names[game.pendingTeam])}` : "";
  const kicker = success ? "SUA FUNÇÃO" : "UMA RESPOSTA CERTA";
  return `<div class="resolution-layout"><aside class="resolution-left"><div class="resolution-status-row"><span id="solution-result" class="resolution-status ${success || preview ? "is-success" : "is-error"}">${result}</span><p class="resolution-phase-title">${phaseTitle}</p></div><strong class="resolution-points">${points}</strong>${batteryLine ? `<p id="solution-attempt" class="resolution-battery-result">${batteryLine}</p>` : ""}${teamLine ? `<p class="resolution-team">${teamLine}</p>` : ""}<section class="resolution-graph-card"><h3 class="resolution-kicker">${kicker}</h3>${polynomialMarkup(display.a, display.b, display.c)}${resolutionGraph(p, display.a, display.b, display.c)}</section></aside><section class="resolution-step-panel">${diagnosis ? `<p id="solution-diagnostic" class="resolution-diagnostic">${resolutionReasonMarkup(diagnosis)}</p>` : ""}<p id="solution-step-counter" class="resolution-step-counter"></p><div id="solution-step-content"></div></section></div>`;
}
function resolutionReasonMarkup(text) {
  return escapeHTML(text).replace(/\[\[([abcx0-9]+)\]\]/g, '<span class="math">$1</span>').replace(/(f\(\d+\)|x\s*=\s*[−-]?\d+(?:[,.]\d+)?|[abc]\s*=\s*[−-]?\d+(?:[,.]\d+)?|\d+(?:[,.]\d+)?\s*m)/g, '<span class="math">$1</span>');
}
function renderResolutionStep() {
  if (!game || !ui.solutionDialog.open) return;
  const steps = resolutionStepData(game.resolutionPhase || game.phase), index = Math.max(0, Math.min(game.resolutionStepIndex || 0, steps.length - 1)), step = steps[index];
  game.resolutionStepIndex = index;
  $("solution-step-counter").textContent = index < 5 ? `PASSO ${index + 1} DE 5` : "EXTRA OPCIONAL";
  const calculations = step.lines.map((line, i) => `<div class="resolution-calculation-line${i === step.lines.length - 1 ? " is-final" : ""}">${line}</div>`).join("");
  $("solution-step-content").classList.toggle("resolution-step-one", (game.resolutionPhase || game.phase).index === 0 && index === 0);
  $("solution-step-content").innerHTML = `<h3 class="resolution-step-title">${step.title}</h3><p class="resolution-step-copy">${step.idea}</p><p class="resolution-step-copy">${step.assembly}</p><div class="resolution-calculation-card">${calculations}</div>`;
  $("solution-step-dots").innerHTML = steps.map((_, i) => `<span class="resolution-step-dot ${i === index ? "is-current" : ""}" aria-hidden="true"></span>`).join("");
  $("solution-back").hidden = index === 0;
  $("solution-continue").textContent = index === 4 ? "Ver extra opcional" : index < steps.length - 1 ? "Próximo passo" : game.phaseFinished ? (game.phaseIndex < 4 ? "Próxima fase" : "Ver resultado") : "Fechar";
}
function endPhase(success, reason) {
  if (!game.phaseScored) { game.pendingPoints = 0; game.pendingTeam = currentTeamIndex(); game.phaseScored = true; }
  if (success && !game.phaseResults.some(row => row.phase === game.phaseIndex)) game.scores[game.pendingTeam] += game.pendingPoints;
  game.phaseResults.push({ phase: game.phaseIndex, success, points: success ? game.pendingPoints : 0, team: game.pendingTeam, reason });
  ui.hintButton.disabled = true; ui.hintButton.classList.add("hidden"); renderHud();
  $("solution-title").textContent = "RESOLUÇÃO";
  game.resolutionSuccess = success; game.phaseFinished = true; game.resolutionStepIndex = 0;
  game.resolutionPhase = { ...(game.questionSnapshot || game.phase), lastAttempt: game.phase.lastAttempt };
  ui.solutionBody.innerHTML = readSolution(game.resolutionPhase, success);
  solutionReturnFocus = document.activeElement;
  if (!ui.solutionDialog.open) ui.solutionDialog.showModal();
  renderResolutionStep(); $("solution-continue").focus();
}
function continueFromSolution() {
  if (!game || !game.phaseFinished) { ui.solutionDialog.close(); return; }
  const steps = resolutionStepData(game.resolutionPhase || game.phase);
  if ((game.resolutionStepIndex || 0) < steps.length - 1) { game.resolutionStepIndex++; renderResolutionStep(); return; }
  solutionReturnFocus = null; ui.solutionDialog.close();
  if (game.phaseIndex >= 4) { showResults(); return; }
  game.phaseIndex++; game.phase = newPhase(game.phaseIndex); game.phaseFinished = false; renderPhase();
}
function showPhaseSolutionShortcut() {
  if (!game || ui.game.classList.contains("hidden")) return;
  $("solution-title").textContent = "RESOLUÇÃO";
  game.resolutionStepIndex = 0;
  game.resolutionPhase = { ...(game.questionSnapshot || game.phase), lastAttempt: game.phase.lastAttempt };
  ui.solutionBody.innerHTML = readSolution(game.resolutionPhase, Boolean(game.resolutionSuccess), !game.phaseFinished);
  solutionReturnFocus = document.activeElement;
  if (!ui.solutionDialog.open) ui.solutionDialog.showModal();
  renderResolutionStep(); $("solution-continue").focus();
}
function moveResolutionStep(direction) {
  if (!ui.solutionDialog.open || !game) return;
  const length = resolutionStepData(game.resolutionPhase || game.phase).length;
  game.resolutionStepIndex = Math.max(0, Math.min(length - 1, (game.resolutionStepIndex || 0) + direction));
  renderResolutionStep();
}
$("solution-back").addEventListener("click", () => moveResolutionStep(-1));
ui.solutionDialog.addEventListener("keydown", event => {
  if (event.key === "ArrowLeft") { event.preventDefault(); moveResolutionStep(-1); }
  if (event.key === "ArrowRight") { event.preventDefault(); moveResolutionStep(1); }
});

// A resolução constrói a função em linhas e mantém a missão visível em cada etapa.
function resolutionStepData(p) {
  const usePlayer = game.phaseFinished && game.resolutionSuccess, raw = game.coefficients || {};
  const val = key => { const n = parseNumericAnswer(String(raw[key] || "")); return usePlayer && Number.isFinite(n) ? n : Number(p[key]); };
  const a = val("a"), b = val("b"), c = val("c"), T = p.T;
  const row = (text, note, result, changed) => ({ text: String(text), note: note || "", result: Boolean(result), changed: changed || "" });
  const step = (title, guide, assembly, known, bridge, lines, extra, accent) => ({ title, guide, assembly, known, bridge, lines, isExtra: Boolean(extra), accent: accent || "" });
  let result = [];
  if (p.index === 0) {
    const t2 = T * T, aTerm = a * t2, balanceTerm = -aTerm, bFound = -a * T;
    result = [
      step("O que a função mostra", "O que decide o voo do drone?", "Três números mudam o voo.", ["Ainda nada. Vamos descobrir a, b e c."], "Para fazer o drone voar, precisamos descobrir esses três números. Começamos pelo a.", [
        row("f(x) = ax² + bx + c", "", false), row("a: o formato da curva", "", false), row("b: a inclinação da subida", "", false), row("c: a altura de onde ele sai", "", false)
      ], false, "função"),
      step("O formato do voo (a)", "O drone precisa fazer um arco. O que isso diz sobre o [[a]]?", "O drone decola do chão, sobe até o ponto mais alto e depois desce. Esse trajeto forma um arco voltado para baixo.\n\nQuando [[a]] < 0, a parábola abre para baixo. Quando [[a]] > 0, ela abre para cima, como um U. Para acompanhar o arco do drone, [[a]] precisa ser negativo.", ["f(x) = ax² + bx + c"], "Já temos o [[a]]. Agora falta saber de onde o drone sai.", [
        row("a = " + resolutionNumber(a), "O coeficiente [[a]] precisa ser negativo para a parábola abrir para baixo e acompanhar o arco do drone. Qualquer valor negativo serve. Nesta resolução, escolhemos [[a]] = " + resolutionNumber(a) + ", então o termo com x² fica " + resolutionCoefficientPrefix(a) + "x².", true, "a = " + resolutionNumber(a))
      ]),
      step("De onde ele sai (c)", "O drone sai do chão, então a altura inicial é zero.", "Como o drone está no chão em x = 0, sua altura nesse ponto é f(0) = 0. Vamos usar a função para descobrir qual valor de c faz isso acontecer.", ["a = " + resolutionNumber(a)], "Já temos o a e o c. Só falta o b, e a torre vai nos ajudar.", [
        row("f(0) = a × 0² + b × 0 + c", "Substituímos x por 0 na função."), row("f(0) = a × 0 + b × 0 + c", "Como 0² = 0, o primeiro termo vira a × 0."), row("f(0) = 0 + 0 + c", "Multiplicar a ou b por 0 dá 0."), row("f(0) = c", "Os dois termos com x desaparecem. Resta c."), row("c = " + resolutionNumber(c), "Como f(0) = 0, concluímos que c = " + resolutionNumber(c) + ".", true)
      ]),
      step("Onde ele pousa (b)", "Pousar na torre quer dizer que, ali, a altura é zero.", "A torre está em x = " + T + ", então f(" + T + ") tem que dar 0.", ["a = " + resolutionNumber(a), "c = " + resolutionNumber(c)], "Montamos a conta que contém o b. Agora é só resolver.", [
        row("f(x) = ax² + bx + c", "a função"), row("f(" + T + ") = a × " + T + "² + b × " + T + " + c", "trocamos x por " + T),
        row("f(" + T + ") = " + resolutionFactor(a) + " × " + T + "² + b × " + T + " + " + resolutionNumber(c), "agora a = " + resolutionNumber(a) + " e c = " + resolutionNumber(c)),
        row("f(" + T + ") = " + resolutionFactor(a) + " × " + t2 + " + " + T + " × b", T + "² é " + T + " × " + T + ", que dá " + t2 + "."),
        row("f(" + T + ") = " + resolutionNumber(aTerm) + " + " + T + "b", resolutionFactor(a) + " × " + t2 + " dá " + resolutionNumber(aTerm) + ". " + T + " × b se escreve " + T + "b", true)
      ]),
      step("Achando o b", "Queremos deixar o b sozinho de um lado.", "Partimos de 0 = " + resolutionNumber(aTerm) + " + " + T + "b. Somamos " + resolutionNumber(balanceTerm) + " aos dois lados para cancelar o termo conhecido. Depois dividimos os dois lados por " + T + ".", ["a = " + resolutionNumber(a), "c = " + resolutionNumber(c), "f(" + T + ") = " + resolutionNumber(a * t2) + " + " + T + "b"], "Descobrimos o b. Já temos a função inteira. Falta conferir se o drone pousa mesmo.", [
        row("0 = " + resolutionNumber(aTerm) + " + " + T + "b", "f(" + T + ") tem que dar 0"),
        row(resolutionNumber(balanceTerm) + " = " + T + "b", "Somamos " + resolutionNumber(balanceTerm) + " aos dois lados para cancelar " + resolutionNumber(aTerm) + ".", false, resolutionNumber(balanceTerm)),
        row("b = " + resolutionNumber(balanceTerm) + " ÷ " + T, "Dividimos os dois lados por " + T + " para deixar b sozinho."),
        row("b = " + resolutionNumber(bFound), resolutionNumber(balanceTerm) + " ÷ " + T + " = " + resolutionNumber(bFound) + ".", true)
      ]),
      step("Conferindo", "Agora testamos se o drone pousa mesmo na torre.", "A função ficou " + polynomialText(a, b, c) + " e a torre está em x = " + T + ".", ["a = " + resolutionNumber(a), "b = " + resolutionNumber(b), "c = " + resolutionNumber(c)], "Missão cumprida: o drone sai do chão e pousa na torre.", [
        row("f(" + T + ") = " + (Math.abs(a) === 1 ? (a < 0 ? "−(" + T + "²)" : T + "²") : resolutionFactor(a) + " × " + T + "²") + " + " + resolutionNumber(b) + " × " + T, "trocamos x por " + T),
        row("f(" + T + ") = " + resolutionNumber(a * t2) + " + " + resolutionNumber(b) + " × " + T, T + "² = " + t2),
        row("f(" + T + ") = " + resolutionNumber(a * t2) + " + " + resolutionNumber(b * T), resolutionNumber(b) + " × " + T + " = " + resolutionNumber(b * T)),
        row("f(" + T + ") = " + resolutionNumber(a * t2 + b * T + c), "deu zero. O drone pousa na torre", true)
      ]),
      step("Extra (opcional)", "Será que só existe uma resposta que funciona?", "Também podemos mudar a curva e pousar na mesma torre.", ["f(x) = " + polynomialText(a, b, c)], "Com c = 0, b pode ser calculado por b = −a × x da torre.", [
        row("f(x) = −2x² + " + (2 * T) + "x", "uma segunda resposta possível"),
        row("f(" + T + ") = (−2) × " + T + "² + " + (2 * T) + " × " + T, "trocamos x por " + T),
        row("f(" + T + ") = (−2) × " + t2 + " + " + (2 * T) + " × " + T, T + "² = " + t2),
        row("f(" + T + ") = " + (-2 * t2) + " + " + (2 * T * T), "Os valores se anulam (" + resolutionNumber(-2 * t2) + " + " + resolutionNumber(2 * T * T) + " = 0)."),
        row("f(" + T + ") = 0", "o drone também pousa na torre", true),
        row("b = −a × " + T, "esta regra vale quando c = 0")
      ], true)
    ];
    return result;
  }
  const tower = p.index < 2 ? p.T : p.index === 2 ? p.h : p.index === 3 ? p.r2 : p.landing;
  const f = x => a * x * x + b * x + c, fn = polynomialText(a, b, c);
  const known = keys => keys.map(key => key + " = " + resolutionNumber({ a, b, c }[key]));
  const rootA = p.index === 1, vertex = p.index === 2, twoTowers = p.index === 3, canonical = p.index === 4;
  const shared = [
    step("O que a função mostra", "A função transforma cada posição do drone em uma altura.", "Vamos construir o voo a partir das pistas desta fase.", ["Ainda nada. Vamos descobrir os coeficientes."], "Já temos as condições do voo. Agora vamos usar a primeira pista.", [
      row("f(x) = ax² + bx + c", ""), row("a: o formato da curva", ""), row("b: a inclinação da subida", ""), row("c: a altura de onde ele sai", "")
    ]),
    step(rootA ? "O que é uma raiz" : "A primeira pista", rootA ? "Raiz é uma posição em que a altura do drone vale zero." : "A posição ou a altura conhecida prende a curva a um ponto.", rootA ? "O drone sai em x = 0 e a torre está em x = " + tower + "." : "Nesta fase, a pista principal fica na posição x = " + tower + ".", rootA ? ["a = " + resolutionNumber(a), "c = " + resolutionNumber(c)] : [], "Já entendemos a primeira pista. Vamos montar a forma da função.", rootA ? [
      row("x₁ = 0", "a saída é uma raiz"), row("x₂ = " + tower, "a torre é a outra raiz", true)
    ] : [
      row("x = " + tower, "posição indicada na fase"), row("f(" + tower + ") = " + resolutionNumber(f(tower)), "altura calculada nessa posição", true)
    ]),
    step(twoTowers ? "Montando os fatores" : vertex ? "O ponto mais alto" : canonical ? "O vértice da parábola" : "Montando a função", twoTowers ? "Forma fatorada é uma escrita que mostra onde a função zera." : rootA ? "Podemos escrever a função usando as duas raízes." : "O vértice é o ponto mais alto da parábola.", twoTowers ? "As torres estão em x = " + p.r1 + " e x = " + p.r2 + "." : vertex ? "O topo está em (" + p.h + ", " + p.H + ")." : canonical ? "O topo está em (" + p.xv + ", " + p.yv + ")." : "As raízes são 0 e " + tower + ".", known(rootA ? ["a", "c"] : vertex ? ["a", "b"] : []), rootA ? "Agora vamos usar a fórmula geral para calcular o valor de b." : "Com esta forma montada, podemos descobrir o coeficiente que falta.", twoTowers ? [
      row("f(x) = a(x − " + p.r1 + ")(x − " + p.r2 + ")", "um fator para cada torre"), row("f(x) = a(x² − " + (p.r1 + p.r2) + "x + " + p.r1 * p.r2 + ")", "multiplicamos os fatores", true)
    ] : vertex ? [
      row("xᵥ = " + p.h, "posição do ponto mais alto"), row("yᵥ = " + p.H, "altura da torre", true)
    ] : canonical ? [
      row("f(x) = a(x − " + p.xv + ")² + " + p.yv, "forma que usa o vértice"), row("xᵥ = " + p.xv + ". yᵥ = " + p.yv, "posição e altura do topo", true)
    ] : [
      row("f(x) = a × x × (x − " + tower + ")", "um fator para cada raiz"), row("f(x) = ax² − a(" + tower + ")x", "abrimos os parênteses", true)
    ]),
    step(rootA ? "Achando o b" : vertex ? "De onde ele sai" : twoTowers ? "O ponto mais alto" : "Achando o a", rootA ? "Abrir os parênteses mostra o número que acompanha x." : vertex ? "Quando x é zero, os termos com x somem e sobra c." : "Usamos o ponto conhecido para descobrir o valor que falta.", rootA ? "A torre está em x = " + tower + " e f(" + tower + ") precisa dar zero." : vertex ? "O drone começa em x = 0 e sua altura inicial é c." : "Substituímos os valores da fase na fórmula.", known(rootA ? ["a", "c"] : vertex ? ["a", "b"] : []), "O coeficiente que faltava foi encontrado. Agora vamos conferir a conta.", rootA ? [
      row("b = −a × " + tower, "a raiz da torre determina b"), row("b = −(" + resolutionNumber(a) + ") × " + tower, "substituímos o valor de a"), row("b = " + resolutionNumber(b), "calculamos a multiplicação", true)
    ] : vertex ? [
      row("f(0) = a × 0² + b × 0 + c", "trocamos x por zero"), row("f(0) = c", "com zero, só sobra c"), row("c = " + resolutionNumber(c), "a altura de saída é c", true)
    ] : twoTowers ? [
      row("xᵥ = (" + p.r1 + " + " + p.r2 + ") ÷ 2", "calculamos o meio das torres"), row("xᵥ = " + resolutionNumber((p.r1 + p.r2) / 2), "esse é o ponto mais alto", true)
    ] : [
      row("f(" + tower + ") = " + resolutionNumber(f(tower)), "substituímos a posição da torre"), row(fn, "usamos os valores encontrados", true)
    ]),
    step("Conferindo a função", "Substituir os valores confirma se o voo atende às pistas.", "A função completa é " + fn + ".", known(["a", "b", "c"]), "As contas conferem. A função está pronta para o voo.", [
      row("f(0) = " + resolutionNumber(c), "conferimos a altura inicial"), row("f(" + tower + ") = " + resolutionNumber(f(tower)), "conferimos a torre"), row(fn, "esta é a função completa", true)
    ]),
    step("Conferindo o voo", "A última conferência junta as pistas da fase.", "A curva precisa alcançar a altura pedida e o ponto final.", known(["a", "b", "c"]), "Missão cumprida: a função atende às condições do voo.", [
      row("a = " + resolutionNumber(a), "formato da curva"), row("b = " + resolutionNumber(b), "inclinação da subida"), row("c = " + resolutionNumber(c), "altura de saída"), row(fn, "função completa", true)
    ]),
    step("Extra (opcional)", "Uma forma diferente também pode descrever o mesmo voo.", "A função completa é " + fn + ".", [fn], "As formas mostram a mesma curva de jeitos diferentes.", [
      row(fn, "forma geral"), row("xᵥ = " + resolutionNumber(-b / (2 * a)), "posição do ponto mais alto", true)
    ], true)
  ];
  if (rootA) { shared[0].known = ["a = " + resolutionNumber(a), "c = " + resolutionNumber(c)]; shared[2].known = shared[0].known.slice(); shared[3].known = shared[2].known.slice(); }
  if (vertex) { shared[0].known = ["a = " + resolutionNumber(a), "b = " + resolutionNumber(b)]; shared[2].known = shared[0].known.slice(); shared[3].known = shared[2].known.slice(); }
  if (rootA) {
    const t2 = tower * tower, expectedB = -a * tower;
    shared[3] = step("Achando o b", "A raiz na torre deixa a conta com b e mostra como isolá-lo.", "Na torre, x = " + tower + " e a altura é zero. Por isso, substituímos x por " + tower + " e fazemos f(" + tower + ") = 0. Depois isolamos b.", known(["a", "c"]), "Encontramos b. Agora vamos conferir de onde vêm as duas raízes.", [
      row("f(" + tower + ") = a × " + tower + "² + b × " + tower + " + c", "Substituímos x pela posição da torre."),
      row("0 = " + resolutionFactor(a) + " × " + t2 + " + " + tower + "b", "Usamos a = " + resolutionNumber(a) + ", c = 0 e f(" + tower + ") = 0."),
      row(resolutionNumber(-a * t2) + " = " + tower + "b", "Somamos " + resolutionNumber(-a * t2) + " aos dois lados para cancelar o termo conhecido."),
      row("b = " + resolutionNumber(-a * t2) + " ÷ " + tower, "Dividimos os dois lados por " + tower + " para deixar b sozinho."),
      row("b = " + resolutionNumber(expectedB), resolutionNumber(-a * t2) + " ÷ " + tower + " = " + resolutionNumber(expectedB) + ".", true)
    ]);
    shared[4] = step("Como os coeficientes confirmam as raízes", "Na forma geral, a soma das raízes é −b ÷ a e o produto é c ÷ a.", "As raízes previstas são 0 e " + tower + ". Vamos comparar a soma e o produto delas com os valores que a função prevê.", known(["a", "b", "c"]), "As relações confirmam os pousos. Agora vamos testar os pontos diretamente na função.", [
      row("0 + " + tower + " = " + tower, "Soma dos dois pontos de pouso."),
      row("−b ÷ a = −(" + resolutionNumber(b) + ") ÷ (" + resolutionNumber(a) + ") = " + resolutionNumber(-b / a), "Os coeficientes também dão essa soma."),
      row("0 × " + tower + " = 0", "Produto dos dois pontos de pouso."),
      row("c ÷ a = " + resolutionNumber(c) + " ÷ (" + resolutionNumber(a) + ") = " + resolutionNumber(c / a), "Os coeficientes também dão esse produto."),
      row("As raízes são 0 e " + tower, "Soma e produto coincidem com os pontos das torres.", true)
    ]);
    const landingTermA = a * t2, landingTermB = b * tower;
    shared[5] = step("Testando os pousos", "Nos dois pontos de pouso, a altura do drone precisa ser zero.", "Vamos substituir x = 0 e x = " + tower + " na função.", known(["a", "b", "c"]), "Os dois pousos foram conferidos. O extra mostra por que as raízes, sozinhas, não definem a curva.", [
      row("f(0) = c = " + resolutionNumber(c), "Na saída, o drone está no chão."),
      row("f(" + tower + ") = a × " + tower + "² + b × " + tower + " + c", "Substituímos x pela posição da torre."),
      row("f(" + tower + ") = " + resolutionNumber(landingTermA) + " + " + resolutionNumber(landingTermB) + " + " + resolutionNumber(c) + " = " + resolutionNumber(f(tower)), "Somamos os termos. O resultado é zero."),
      row(fn, "A função completa confere os dois pousos.", true)
    ]);
    const alternativeA = Math.abs(a + 1) < 1e-9 ? -2 : -1;
    const alternativePeak = -alternativeA * tower * tower / 4;
    shared[6] = step("Extra: mesmas raízes, outra curva", "Os pontos de pouso, sozinhos, não determinam a altura do arco.", "Nesta missão, a pista também fixa a = " + resolutionNumber(a) + ". Se usarmos outro a negativo, a curva ainda pode tocar o chão nas mesmas torres, mas terá outra altura. Essa comparação explica por que precisamos considerar todas as pistas.", [fn], "A curva alternativa ajuda a entender as raízes, mas não substitui a resposta exigida nesta missão.", [
      row("f(x) = " + fn.replace(/^f\(x\) = /, ""), "Função que respeita todas as pistas da missão."),
      row("g(x) = " + resolutionCoefficientPrefix(alternativeA) + "x(x − " + tower + ")", "Exemplo com outro valor negativo para a."),
      row("g(0) = 0 e g(" + tower + ") = 0", "As duas curvas tocam o chão nas mesmas posições."),
      row("g(" + resolutionNumber(tower / 2) + ") = " + resolutionNumber(alternativePeak) + " m", "A curva alternativa tem outra altura no meio do voo.", true)
    ], true);
  }
  if (vertex) {
    const h = p.h, h2 = h * h, termA = a * h2, termB = b * h, partial = termA + termB;
    shared[1] = step("A pista da torre", "A torre marca o ponto mais alto do voo.", "A missão informa que esse ponto fica em x = " + h + " e tem altura " + p.H + " m. Como f(x) representa a altura na posição x, essa pista significa f(" + h + ") = " + p.H + ".", [], "A posição e a altura já são conhecidas. Agora vamos marcar o vértice no gráfico.", [
      row("xᵥ = " + h, "A coordenada x mostra a posição da torre."), row("f(" + h + ") = " + p.H + " m", "A coordenada y é a altura da torre. Por isso, f(" + h + ") = " + p.H + ".", true)
    ]);
    shared[2] = step("O ponto mais alto", "O vértice marca a posição e a altura máximas da parábola.", "O vértice é (" + h + ", " + p.H + "). O primeiro número é a posição x. O segundo é a altura y, medida em metros.", [], "Agora usamos a altura do vértice para descobrir c, a altura de onde o drone sai.", [
      row("xᵥ = " + h, "Posição horizontal do ponto mais alto."), row("yᵥ = " + p.H + " m", "Altura do ponto mais alto. O gráfico marca essa medida.", true)
    ]);
    shared[3] = step("Encontrando c", "A altura no topo mostra qual deve ser a altura de saída.", "No vértice, x = " + h + " e f(" + h + ") = " + p.H + ". Substituímos esse ponto e os valores conhecidos de a e b. Assim, a conta deixa c como única incógnita.", known(["a", "b"]), "Encontramos c. Agora vamos conferir se a função chega à altura do topo.", [
      row("f(" + h + ") = a × " + h + "² + b × " + h + " + c", "Escrevemos a função na posição do vértice."),
      row(p.H + " = a × " + h + "² + b × " + h + " + c", "A pista diz que a altura nesse ponto é " + p.H + " m."),
      row(h + "² = " + h2, h + " ao quadrado é " + h2 + "."),
      row(resolutionFactor(a) + " × " + h2 + " = " + resolutionNumber(termA), "Calculamos o termo com a."),
      row(resolutionNumber(b) + " × " + h + " = " + resolutionNumber(termB), "Calculamos o termo com b."),
      row(resolutionNumber(termA) + " + " + resolutionNumber(termB) + " = " + resolutionNumber(partial), "Somamos os dois termos que já conhecemos."),
      row("c = " + p.H + " − (" + resolutionNumber(partial) + ") = " + resolutionNumber(c), "Subtraímos essa soma de " + p.H + " para deixar c sozinho. Portanto, c = " + resolutionNumber(c) + ".", true)
    ]);
    shared[4] = step("Conferindo a altura do topo", "No ponto x = " + h + ", a função precisa devolver " + p.H + ".", "Substituímos x = " + h + " na função completa. Se o resultado for " + p.H + " m, a altura do vértice confere.", known(["a", "b", "c"]), "A altura confere. Agora vamos confirmar que esse ponto é mesmo o vértice.", [
      row(h + "² = " + h2, "Calculamos o quadrado da posição."),
      row(resolutionFactor(a) + " × " + h2 + " = " + resolutionNumber(termA), "Calculamos o termo com a."),
      row(resolutionNumber(b) + " × " + h + " = " + resolutionNumber(termB), "Calculamos o termo com b."),
      row(resolutionNumber(termA) + " + " + resolutionNumber(termB) + " + " + resolutionNumber(c) + " = " + resolutionNumber(f(h)), "Somamos os dois termos e a altura inicial c."),
      row("f(" + h + ") = " + resolutionNumber(f(h)) + " m", "O resultado é a altura informada para a torre.", true)
    ]);
    shared[5] = step("Conferindo o vértice", "O ponto mais alto precisa ter posição x = " + h + ".", "Usamos xᵥ = −b ÷ (2 × a) para encontrar a posição do vértice. Se o resultado for " + h + ", o topo fica sobre a torre. Sua altura já foi confirmada como " + p.H + " m.", known(["a", "b", "c"]), "A posição e a altura do vértice conferem com o ponto indicado pela missão.", [
      row("xᵥ = −b ÷ (2 × a)", "Fórmula da posição horizontal do vértice."),
      row("xᵥ = −(" + resolutionNumber(b) + ") ÷ (2 × " + resolutionFactor(a) + ")", "Substituímos os valores de b e a."),
      row("2 × " + resolutionFactor(a) + " = " + resolutionNumber(2 * a), "Calculamos o denominador."),
      row("xᵥ = −(" + resolutionNumber(b) + ") ÷ (" + resolutionNumber(2 * a) + ") = " + resolutionNumber(-b / (2 * a)), "Efetuamos a divisão e encontramos a posição do topo."),
      row("xᵥ = " + h + " e yᵥ = " + p.H + " m", "O vértice está na posição da torre e na altura informada.", true)
    ]);
    shared[6] = step("Extra: por que c é a altura de saída?", "Quando x = 0, os termos com x desaparecem e só resta c.", "Na função completa, c = " + resolutionNumber(c) + ". Isso significa que o drone começa a " + resolutionNumber(c) + " m do chão. O valor também precisa fazer a função passar pelo vértice informado.", [fn], "A função agora está ligada aos dois pontos principais: a saída do drone e o topo da torre.", [
      row("f(0) = a × 0² + b × 0 + c", "Colocamos x = 0 para representar a saída."),
      row("f(0) = c", "Os termos com x viram zero."),
      row("f(0) = " + resolutionNumber(c) + " m", "Esse é o valor de c e também a altura inicial do drone.", true),
      row("f(" + h + ") = " + resolutionNumber(f(h)) + " m", "A mesma função chega à altura da torre no ponto mais alto.")
    ], true);
  }
  if (twoTowers) {
    const r1 = p.r1, r2 = p.r2, xv = p.xv, d1 = xv - r1, d2 = xv - r2, product = d1 * d2, rootProduct = r1 * r2, sum = r1 + r2;
    shared[1] = step("As duas raízes", "Cada raiz indica onde o drone toca o chão.", "As torres ficam em x = " + r1 + " e x = " + r2 + ".", [], "Com os dois pousos definidos, montamos os fatores da função.", [
      row("x₁ = " + r1, "primeiro ponto de pouso"), row("x₂ = " + r2, "segundo ponto de pouso", true)
    ]);
    shared[2] = step("Montando os fatores", "Cada parêntese zera a função em uma das torres.", "Usamos as raízes x = " + r1 + " e x = " + r2 + ".", [], "Agora usamos o topo para descobrir o a.", [
      row("f(x) = a(x − " + r1 + ")(x − " + r2 + ")", "escrevemos um fator para cada raiz"),
      row("(x − " + r1 + ")(x − " + r2 + ") = x² − " + r1 + "x − " + r2 + "x + " + r1 * r2, "multiplicamos cada parte"),
      row("f(x) = a(x² − " + sum + "x + " + r1 * r2 + ")", "juntamos os termos com x", true)
    ]);
    shared[3] = step("O ponto mais alto", "Com duas torres, o topo fica no meio delas.", "Calculamos a posição entre x = " + r1 + " e x = " + r2 + ".", [], "O topo está em x = " + resolutionNumber(xv) + ". Agora usamos a altura para descobrir a.", [
      row(r1 + " + " + r2 + " = " + sum, "somamos as posições"),
      row("xᵥ = " + sum + " ÷ 2", "dividimos a soma por dois"),
      row("xᵥ = " + resolutionNumber(xv), "encontramos o meio", true)
    ]);
    shared[4] = step("Achando o a", "A altura máxima mostra quanto a curva precisa subir.", "O topo deve chegar a " + p.Hmax + " m.", ["xᵥ = " + resolutionNumber(xv)], "Encontramos a. Agora expandimos os fatores para achar b e c.", [
      row(p.Hmax + " = a(" + resolutionNumber(xv) + " − " + r1 + ")(" + resolutionNumber(xv) + " − " + r2 + ")", "colocamos o topo na função"),
      row(resolutionNumber(xv) + " − " + r1 + " = " + resolutionNumber(d1), "calculamos o primeiro parêntese"),
      row(resolutionNumber(xv) + " − " + r2 + " = " + resolutionNumber(d2), "calculamos o segundo parêntese"),
      row(resolutionNumber(d1) + " × " + resolutionNumber(d2) + " = " + resolutionNumber(product), "multiplicamos os resultados"),
      row(p.Hmax + " = a × " + resolutionNumber(product), "Substituímos as diferenças pelo produto calculado."),
      row("a = " + p.Hmax + " ÷ (" + resolutionNumber(product) + ") = " + resolutionNumber(a), "Dividimos os dois lados pelo produto para deixar a sozinho.", true)
    ]);
    shared[5] = step("Expandindo e conferindo", "Abrir os fatores revela b e c na função geral.", "Na forma geral, b acompanha x e c é o termo sem x. Vamos identificar esses dois valores e testar os pousos.", ["a = " + resolutionNumber(a)], "Os dois pousos e o ponto mais alto conferem.", [
      row("(x − " + r1 + ")(x − " + r2 + ") = x² − " + sum + "x + " + r1 * r2, "Multiplicamos os fatores."),
      row(polynomialText(a, -a * sum, a * rootProduct), "Multiplicamos cada termo por a."),
      row("b = −a × " + sum + " = " + resolutionNumber(b), "O número que acompanha x é b."),
      row("c = a × " + rootProduct + " = " + resolutionNumber(a * rootProduct), "O termo sem x é c."),
      row("f(" + r1 + ") = " + resolutionNumber(f(r1)), "No primeiro pouso, a altura precisa ser zero."),
      row("f(" + r2 + ") = " + resolutionNumber(f(r2)), "No segundo pouso, a altura também precisa ser zero.", true)
    ]);
    shared[6] = step("Extra: por que precisamos da altura máxima?", "As raízes indicam os pousos, mas não dizem qual arco o drone deve fazer.", "A altura no vértice escolhe o valor de a. Assim, as duas torres e a altura máxima determinam a curva desta missão.", [fn], "As três pistas juntas definem a função completa.", [
      row("Raízes: " + r1 + " e " + r2, "Mostram onde o voo toca o chão."),
      row("xᵥ = (" + r1 + " + " + r2 + ") ÷ 2 = " + resolutionNumber(xv), "O ponto mais alto fica no meio das duas raízes."),
      row("f(" + resolutionNumber(xv) + ") = " + resolutionNumber(p.Hmax) + " m", "A altura máxima informa quanto o arco deve subir."),
      row(fn, "As pistas juntas produzem esta função.", true)
    ], true);
  }
  if (canonical) {
    const xv = p.xv, yv = p.yv, y0 = p.y0, diff = y0 - yv, d = -xv, d2 = d * d;
    shared[1] = step("Pontos conhecidos", "A missão informa o topo e a altura de saída do drone.", "O vértice é (" + xv + ", " + yv + "). Na saída, x = 0 e f(0) = c = " + y0 + ". Essas informações serão usadas para montar a curva.", [], "Começamos pelo vértice para escrever a função na forma canônica.", [
      row("Vértice = (" + xv + ", " + yv + ")", "Posição e altura do ponto mais alto."), row("f(0) = c = " + y0 + " m", "Altura do drone no ponto de saída.", true)
    ]);
    shared[2] = step("Montando a forma canônica", "A forma canônica começa pelo ponto mais alto.", "O vértice desta fase é (" + xv + ", " + yv + ").", [], "Agora usamos a altura de saída para encontrar a.", [
      row("f(x) = a(x − " + xv + ")² + " + yv, "colocamos o vértice na fórmula"),
      row("f(0) = a(0 − " + xv + ")² + " + yv, "usamos a posição de saída", true)
    ]);
    shared[3] = step("Achando o a", "O ponto de saída revela o formato da curva.", "Em x = 0, a altura do drone é " + y0 + " m.", [], "Encontramos a. Agora abrimos os parênteses para descobrir b e c.", [
      row(y0 + " = a(0 − " + xv + ")² + " + yv, "substituímos o ponto de saída"),
      row("0 − " + xv + " = " + resolutionNumber(d), "calculamos a diferença"),
      row("(" + resolutionNumber(d) + ")² = " + d2, "calculamos o quadrado"),
      row(y0 + " − " + yv + " = " + resolutionNumber(diff), "subtraímos a altura do topo"),
      row(resolutionNumber(diff) + " = " + d2 + "a", "Depois de substituir o quadrado, sobra a multiplicado por " + d2 + "."),
      row("a = " + resolutionNumber(diff) + " ÷ " + d2, "Dividimos os dois lados por " + d2 + " para deixar a sozinho."),
      row("a = " + resolutionNumber(a), "este é o formato da curva", true)
    ]);
    shared[4] = step("Encontrando b e c", "Abrir os parênteses revela os outros coeficientes.", "Ao expandir a forma canônica, o termo com x vira −2axᵥ e o termo sem x vira axᵥ² + yᵥ. Comparando com ax² + bx + c, identificamos b e c.", ["a = " + resolutionNumber(a)], "Já temos a função completa. Falta conferir a saída e o topo.", [
      row("b = −2 × a × " + xv, "O coeficiente do termo com x é −2axᵥ."),
      row("b = " + resolutionNumber(b), "Substituímos a e calculamos b."),
      row("c = a × " + xv + "² + " + yv, "O termo constante é axᵥ² + yᵥ."),
      row("c = " + resolutionNumber(c), "Substituímos os valores conhecidos e encontramos c.", true)
    ]);
    shared[5] = step("Expandindo e conferindo", "A forma geral permite conferir os três números.", "A função completa é " + fn + ".", ["a = " + resolutionNumber(a), "b = " + resolutionNumber(b), "c = " + resolutionNumber(c)], "O drone sai na altura pedida e alcança o topo.", [
      row("(x − " + xv + ")² = x² − " + 2 * xv + "x + " + xv * xv, "abrimos o quadrado"),
      row("f(x) = " + resolutionFactor(a) + "x² + " + resolutionNumber(b) + "x + " + resolutionNumber(c), "multiplicamos e juntamos os termos"),
      row("f(0) = " + resolutionNumber(y0), "conferimos a saída"),
      row("f(" + xv + ") = " + resolutionNumber(yv), "conferimos o topo", true)
    ]);
    shared[6] = step("Extra: duas formas da mesma curva", "A forma canônica destaca o vértice. A forma geral destaca a, b e c.", "As duas expressões descrevem o mesmo voo. Uma ajuda a localizar o ponto mais alto. A outra mostra os coeficientes pedidos.", [fn], "As duas escritas coincidem na saída e no topo.", [
      row("f(x) = " + resolutionCoefficientPrefix(a) + "(x − " + xv + ")² + " + yv, "Forma canônica: mostra o vértice (" + xv + ", " + yv + ")."),
      row(fn, "Forma geral: mostra os coeficientes a, b e c."),
      row("f(0) = " + resolutionNumber(y0), "As duas formas dão a mesma altura de saída."),
      row("f(" + xv + ") = " + resolutionNumber(yv), "As duas formas dão a mesma altura no topo.", true)
    ], true);
  }
  return shared;
}
function polynomialText(a, b, c) {
  return polynomialMarkup(a, b, c).replace(/^<span class="math">|<\/span>$/g, "").replace(/<sup>2<\/sup>/g, "²");
}
function resolutionConstruction(p, index, values, extra) {
  const revealed = new Set();
  if (p.index === 0) { if (index >= 1) revealed.add("a"); if (index >= 2) revealed.add("c"); if (index >= 4) revealed.add("b"); }
  else if (p.index === 1) { revealed.add("a"); revealed.add("c"); if (index >= 3) revealed.add("b"); }
  else if (p.index === 2) { revealed.add("a"); revealed.add("b"); if (index >= 3) revealed.add("c"); }
  else if (p.index === 3 ? index >= 4 : index >= 3) revealed.add("a");
  if ((p.index === 3 && index >= 5) || (p.index === 4 && index >= 4)) { revealed.add("b"); revealed.add("c"); }
  const box = key => {
    const pulse = p.index === 0 && index === 3 && key === "b";
    const isZero = revealed.has(key) && Math.abs(Number(values[key])) < 1e-9;
    return '<span class="resolution-coefficient-box' + (revealed.has(key) ? " is-filled" : "") + (isZero ? " is-zero" : "") + (pulse ? " is-building" : "") + '" aria-label="' + (revealed.has(key) ? key + " = " + escapeHTML(resolutionNumber(values[key])) : "coeficiente " + key + " ainda não descoberto") + '">' + (revealed.has(key) ? '<span class="math">' + escapeHTML(resolutionNumber(values[key])) + "</span>" : '<span class="resolution-empty-value" aria-hidden="true"></span>') + "</span>";
  };
    return '<div class="resolution-construction-label">função do voo</div><div class="resolution-construction-line">' +
    (index >= 5 || extra ? polynomialMarkup(values.a, values.b, values.c) : "f(x) = " + box("a") + "x² + " + box("b") + "x + " + box("c")) + "</div>";
}
function resolutionGraph(p, a, b, c, stepIndex, extra) {
  const roots = rootPair(a, b, c), xv = -b / (2 * a), yv = a * xv * xv + b * xv + c;
  const towerX = p.index < 2 ? p.T : p.index === 2 ? p.h : p.index === 3 ? p.r2 : p.landing;
  const startX = p.startX || 0, startY = p.index === 4 ? p.y0 : 0, lo = Math.min(startX, towerX, ...roots, xv) - 0.8, hi = Math.max(startX, towerX, ...roots, xv, 1) + 0.8;
  const sy = y => 190 - (y - (Math.min(0, yv) - 2)) / (Math.max(1, yv) + 3 - (Math.min(0, yv) - 2)) * 145;
  const sx = x => 30 + (x - lo) / (hi - lo) * 320, floor = sy(0), tx = sx(towerX), sx0 = sx(startX), sy0 = sy(startY), vx = sx(xv), vy = sy(yv);
  const path = (qa, qb, qc, cls) => {
    const rr = rootPair(qa, qb, qc); if (rr.length < 2) return "";
    const d = Array.from({ length: 61 }, (_, i) => { const x = rr[0] + (rr[1] - rr[0]) * i / 60; return (i ? "L" : "M") + sx(x).toFixed(1) + "," + sy(qa * x * x + qb * x + qc).toFixed(1); }).join(" ");
    return '<path pathLength="1" class="' + cls + (stepIndex >= 5 ? " is-animated" : "") + '" d="' + d + '"/>';
  };
  const full = stepIndex >= 5, labelX = full ? "" : '<text class="resolution-graph-label" x="' + sx0 + '" y="' + Math.min(232, floor + 22) + '" text-anchor="middle">x = ' + resolutionNumber(startX) + '</text><text class="resolution-graph-label" x="' + tx + '" y="' + Math.min(232, floor + 22) + '" text-anchor="middle">x = ' + resolutionNumber(towerX) + "</text>";
  const heightLabelX = vx > 300 ? vx - 9 : vx + 9, heightAnchor = vx > 300 ? "end" : "start";
  const vertexHeightMarkup = '<path class="resolution-height-guide" d="M' + vx + " " + vy + "V" + floor + '"/><text class="resolution-graph-label resolution-height-label" x="' + heightLabelX + '" y="' + ((vy + floor) / 2) + '" text-anchor="' + heightAnchor + '">' + resolutionNumber(yv) + ' m</text>';
  let markers = "", curve = "";
  if (full) {
    curve = path(a, b, c, "resolution-curve");
    if (extra && p.index === 0) curve = path(-2, 2 * towerX, 0, "resolution-curve-alt") + curve;
    if (extra && p.index === 1) { const altA = Math.abs(a + 1) < 1e-9 ? -2 : -1; curve = path(altA, -altA * towerX, 0, "resolution-curve-alt") + curve; }
    markers = roots.map(x => '<circle class="resolution-root" cx="' + sx(x) + '" cy="' + floor + '" r="5"/><text class="resolution-graph-label" x="' + sx(x) + '" y="' + Math.min(230, floor + 23) + '" text-anchor="middle">x = ' + resolutionNumber(x) + "</text>").join("") +
      vertexHeightMarkup + '<circle class="resolution-vertex" cx="' + vx + '" cy="' + vy + '" r="6"/><text class="resolution-graph-label" x="' + Math.max(65, Math.min(310, vx)) + '" y="' + Math.max(15, vy - 11) + '" text-anchor="middle">ponto mais alto (' + resolutionNumber(xv) + ", " + resolutionNumber(yv) + ")</text>" +
      '<g class="resolution-drone" transform="translate(' + tx + " " + (floor - 13) + ')"><path d="M-12 0h24M-8 -4l-5 -4m18 4 5 -4"/><circle cx="0" cy="0" r="4"/></g>';
  } else if (p.index === 2 && stepIndex < 5) markers = vertexHeightMarkup + '<circle class="resolution-vertex" cx="' + vx + '" cy="' + vy + '" r="6"/><text class="resolution-graph-label" x="' + Math.max(65, Math.min(310, vx)) + '" y="' + Math.max(15, vy - 11) + '" text-anchor="middle">vértice (' + resolutionNumber(xv) + ", " + resolutionNumber(yv) + ")</text>";
  else if (stepIndex === 2) markers = '<circle class="resolution-highlight-point" cx="' + sx0 + '" cy="' + sy0 + '" r="6"/><text class="resolution-graph-label resolution-highlight-label" x="' + (sx0 + 8) + '" y="' + (sy0 - 9) + '">sai daqui</text>';
  else if (stepIndex === 3 || stepIndex === 4) markers = '<circle class="resolution-highlight-point" cx="' + tx + '" cy="' + floor + '" r="6"/><text class="resolution-graph-label resolution-highlight-label" x="' + tx + '" y="' + (floor - 12) + '" text-anchor="middle">pousa aqui</text>';
  else markers = '<g class="resolution-drone" transform="translate(' + sx0 + " " + (sy0 - 13) + ')"><path d="M-12 0h24M-8 -4l-5 -4m18 4 5 -4"/><circle cx="0" cy="0" r="4"/></g>';
  return '<svg class="resolution-graph" viewBox="0 0 380 245" role="img" aria-label="Cena progressiva do voo"><path class="resolution-ground" d="M18 ' + floor + 'H362"/><path class="resolution-tower" d="M' + tx + " 24V" + floor + " M" + (tx - 10) + " 47H" + (tx + 10) + " M" + (tx - 7) + " 68H" + (tx + 7) + '"/><text class="resolution-graph-label" x="' + tx + '" y="17" text-anchor="middle">torre</text>' + labelX + curve + markers + "</svg>";
}
function resolutionReasonMarkup(text) {
  return escapeHTML(text).replace(/\[\[([abcx0-9]+)\]\]/g, '<span class="math">$1</span>').replace(/(f\(\d+\)|x\s*=\s*[−-]?\d+(?:[,.]\d+)?|[abc]\s*=\s*[−-]?\d+(?:[,.]\d+)?|\d+(?:[,.]\d+)?\s*m)/g, '<span class="math">$1</span>');
}
function resolutionVariableMarkup(text) {
  return escapeHTML(text).replace(/\[\[([abc])\]\]/g, '<span class="resolution-variable-accent">$1</span>');
}
function readSolution(p, success, preview) {
  const raw = game.coefficients || {}, typed = Object.fromEntries(["a", "b", "c"].map(key => [key, parseNumericAnswer(String(raw[key] || ""))]));
  const valid = ["a", "b", "c"].every(key => String(raw[key] || "").trim() !== "") && Object.values(typed).every(Number.isFinite);
  const values = success && valid ? typed : { a: p.a, b: p.b, c: p.c };
  const diagnosis = success || preview ? "" : resolutionFailureReason(p, p.lastAttempt || null, game.lastCalculationAttempt);
  const title = success ? "Missão cumprida" : preview ? "Prévia da resolução" : "Não foi desta vez";
  const points = preview ? "" : success ? "+" + fmt(game.pendingPoints) : "0";
  const attempt = preview ? "" : success ? (game.batteries === 3 ? "de primeira" : "na " + (4 - game.batteries) + "ª bateria") : "As 3 baterias acabaram";
  const team = !preview && game.mode === "teams" ? '<span class="resolution-team-pill">' + escapeHTML(game.names[game.pendingTeam]) + "</span>" : "";
  const phase = "Fase " + (p.index + 1) + " · " + PHASE_NAMES[p.index];
  const tower = p.index < 2 ? p.T : p.index === 2 ? p.h : p.index === 3 ? p.r2 : p.landing;
  const mission = p.index === 4 ? "Missão: sair de (0, " + p.y0 + ") e chegar à torre em x = " + tower + "." : "Missão: fazer o drone sair do chão (x = " + (p.startX || 0) + ") e pousar na torre (x = " + tower + ").";
  const cls = success ? "is-success" : preview ? "is-preview" : "is-error";
  return '<div class="resolution-layout"><aside class="resolution-left"><p class="resolution-phase-label">' + escapeHTML(phase) + '</p><h2 class="resolution-headline ' + cls + '">' + title + '</h2></aside><div class="resolution-reward' + (team ? ' has-team' : ' no-team') + '"><div class="resolution-score-row"><strong class="resolution-points">' + escapeHTML(points) + '</strong><span class="resolution-points-word">pontos</span></div>' +
    (attempt ? '<div class="resolution-result-pills"><span class="resolution-attempt-pill">' + escapeHTML(attempt) + "</span>" + team + "</div>" : "") + '</div><aside class="resolution-left">' +
    '<section class="resolution-graph-card"><p class="resolution-graph-heading">' + (!success && !preview ? "Uma resposta certa" : "") + '</p><div class="resolution-graph-slot"></div><div class="resolution-construction-slot"></div><div class="resolution-graph-legend"><span><i class="root-key"></i>ponto laranja: toca o chão</span><span><i class="vertex-key"></i>ponto verde: ponto mais alto</span></div></section></aside><section class="resolution-step-panel"><p id="resolution-mission" class="resolution-mission">' + escapeHTML(mission) + '</p><p class="resolution-diagnostic"' + (diagnosis ? "" : " hidden") + ">" + (diagnosis ? resolutionReasonMarkup(diagnosis) : "") + '</p><div class="resolution-progress-row"><div class="resolution-progress-track" aria-label="Progresso dos passos"></div><span class="resolution-step-counter"></span></div><div id="solution-step-content"></div></section></div>';
}
function renderResolutionStep() {
  if (!game || !ui.solutionDialog.open) return;
  const p = game.resolutionPhase || game.phase, steps = resolutionStepData(p), si = Math.max(0, Math.min(game.resolutionStepIndex || 0, steps.length - 1));
  const current = steps[si], raw = game.coefficients || {};
  const value = key => game.phaseFinished && game.resolutionSuccess && String(raw[key] || "").trim() ? parseNumericAnswer(String(raw[key])) : Number(p[key]);
  const values = { a: value("a"), b: value("b"), c: value("c") }, dialog = $("solution-dialog"), content = $("solution-step-content");
  const title = current.accent ? escapeHTML(current.title).replace(current.accent, '<span class="resolution-title-accent">' + current.accent + "</span>") : escapeHTML(current.title);
  const rows = current.lines.map((line, i) => {
    let equation = escapeHTML(line.text), changed = String(line.changed || "");
    if (!changed && i > 0) {
      const previous = current.lines[i - 1].text, next = line.text;
      let prefix = 0, suffix = 0;
      while (prefix < previous.length && prefix < next.length && previous[prefix] === next[prefix]) prefix++;
      while (suffix < previous.length - prefix && suffix < next.length - prefix && previous[previous.length - 1 - suffix] === next[next.length - 1 - suffix]) suffix++;
      changed = next.slice(prefix, next.length - suffix);
    }
    const changedAt = changed ? line.text.indexOf(changed) : -1;
    if (changedAt >= 0) equation = escapeHTML(line.text.slice(0, changedAt)) + '<span class="resolution-changed">' + escapeHTML(changed) + "</span>" + escapeHTML(line.text.slice(changedAt + changed.length));
    equation = equation.replace(/×/g, "·").replace(/x/g, '<i class="resolution-variable-x">x</i>');
    const coefficientLabel = line.text.match(/^([abc]:)(.*)$/u);
    if (coefficientLabel) equation = '<strong class="resolution-coefficient-label">' + escapeHTML(coefficientLabel[1]) + '</strong><span class="resolution-coefficient-description">' + escapeHTML(coefficientLabel[2]) + '</span>';
    const cls = line.result ? " is-result" : "";
    const note = resolutionVariableMarkup(line.note);
    return '<div class="resolution-notebook-row' + cls + '"><div class="resolution-equation math">' + equation + '</div><p class="resolution-row-note' + (changedAt >= 0 ? " resolution-note-highlight" : "") + '">' + note + "</p></div>";
  }).join("");
  const known = current.known.length ? '<div class="resolution-known"><span class="resolution-small-label">JÁ SABEMOS</span><div>' + current.known.map(item => '<span class="resolution-known-chip math">' + escapeHTML(item) + "</span>").join("") + "</div></div>" : "";
  const bridgeText = resolutionVariableMarkup(current.bridge).replace(/(Começamos pelo a\.)$/u, "<strong>$1</strong>");
  const bridge = '<p class="resolution-bridge">' + bridgeText + "</p>";
  const coefficientStep = p.index === 0 && si === 1;
  const stepPanel = dialog.querySelector(".resolution-step-panel");
  stepPanel.classList.add("is-scrollable");
  content.tabIndex = 0;
  content.setAttribute?.("aria-label", "Explicação e contas do passo " + (si + 1));
  const explanation = coefficientStep
    ? '<div class="resolution-step-copy is-explanation">' + current.assembly.split("\n\n").map(paragraph => '<p class="resolution-explanation-paragraph">' + resolutionVariableMarkup(paragraph) + "</p>").join("") + "</div>"
    : '<p class="resolution-step-copy">' + resolutionVariableMarkup(current.assembly) + "</p>";
  const shapeComparison = coefficientStep ? resolutionShapeSketches(values.a) : "";
  content.innerHTML = '<h3 class="resolution-step-title">' + title + '</h3>' + known + '<p class="resolution-guide">' + resolutionVariableMarkup(current.guide) + '</p>' + explanation + shapeComparison + '<div class="resolution-notebook">' + rows + "</div>" + bridge;
  const diagnostic = dialog.querySelector(".resolution-diagnostic");
  diagnostic.hidden = game.resolutionSuccess || game.resolutionPreview || si !== 0;
  dialog.querySelector(".resolution-graph-slot").innerHTML = resolutionGraph(p, values.a, values.b, values.c, si, Boolean(current.isExtra));
  dialog.querySelector(".resolution-construction-slot").innerHTML = resolutionConstruction(p, si, values, Boolean(current.isExtra));
  dialog.querySelector(".resolution-progress-track").innerHTML = steps.map((_, i) => '<span class="resolution-progress-segment' + (i === si ? " is-current" : i < si ? " is-complete" : "") + '"></span>').join("");
  dialog.querySelector(".resolution-step-counter").textContent = current.isExtra ? "Extra" : "Passo " + (si + 1) + " de " + steps.filter(step => !step.isExtra).length;
  $("solution-step-dots").innerHTML = steps.map((_, i) => '<span class="resolution-step-dot' + (i === si ? " is-current" : "") + '"></span>').join("");
  $("solution-back").hidden = si === 0;
  $("solution-continue").textContent = current.isExtra ? (game.resolutionPreview ? "Fechar" : game.phaseIndex < 4 ? "Próxima fase" : "Ver resultado") : si === 5 ? "Ver o extra" : "Próximo passo";
}
function showBossTeamResult(success) {
  const team = game.pendingTeam;
  const outcome = success ? "Missão cumprida!" : "Não foi desta vez";
  const points = success ? "+" + fmt(game.pendingPoints) : "0";
  ui.solutionBody.innerHTML = '<div class="resolution-layout"><aside class="resolution-left"><p class="resolution-phase-label">Fase 5 · Chefão</p><h2 class="resolution-headline ' + (success ? 'is-success' : 'is-error') + '">' + outcome + '</h2></aside><div class="resolution-reward has-team"><div class="resolution-score-row"><strong class="resolution-points">' + points + '</strong><span class="resolution-points-word">pontos</span></div><div class="resolution-team-pill">' + escapeHTML(game.names[team]) + '</div></div></div>';
  $("solution-back").hidden = true;
  $("solution-step-dots").hidden = true;
  $("solution-title").textContent = `Resultado da ${game.names[team]}`;
  $("solution-continue").textContent = `Começar vez da ${game.names[1]}`;
  game.teamBossInterim = true;
  solutionReturnFocus = document.activeElement;
  if (!ui.solutionDialog.open) ui.solutionDialog.showModal();
  $("solution-continue").focus();
}
function endPhase(success, reason) {
  if (!game.phaseScored) { game.pendingPoints = 0; game.pendingTeam = currentTeamIndex(); game.phaseScored = true; }
  const team = game.pendingTeam;
  const existing = game.phaseResults.find(row => row.phase === game.phaseIndex && row.team === team);
  if (!existing) {
    if (success) game.scores[team] += game.pendingPoints;
    game.phaseResults.push({ phase: game.phaseIndex, success, points: success ? game.pendingPoints : 0, team, batteriesSpent: 3 - game.batteries, reason });
  }
  ui.hintButton.disabled = true; ui.hintButton.classList.add("hidden"); renderHud();
  game.resolutionSuccess = success; game.phaseFinished = true; game.resolutionPreview = false; game.resolutionStepIndex = 0; game.resolutionLineIndex = 0;
  game.resolutionPhase = { ...(game.questionSnapshot || game.phase), lastAttempt: game.phase.lastAttempt };
  if (game.mode === "teams" && game.phaseIndex === 4 && team === 0) {
    showBossTeamResult(success);
    return;
  }
  ui.solutionBody.innerHTML = readSolution(game.resolutionPhase, success, false);
  solutionReturnFocus = document.activeElement;
  if (!ui.solutionDialog.open) ui.solutionDialog.showModal();
  renderResolutionStep(); ui.solutionDialog.focus();
}
function continueFromSolution() {
  if (!game) { ui.solutionDialog.close(); return; }
  if (game.teamBossInterim) {
    game.teamBossInterim = false;
    solutionReturnFocus = null;
    ui.solutionDialog.close();
    $("solution-step-dots").hidden = false;
    game.phaseTeamIndex = 1;
    const first = game.questionSnapshot || game.phase;
    game.phase = newPhase(4, [first.xv, first.yv, first.y0, first.landing]);
    game.phaseFinished = false;
    renderPhase();
    return;
  }
  const steps = resolutionStepData(game.resolutionPhase || game.phase), si = game.resolutionStepIndex || 0;
  if (si < steps.length - 1) { game.resolutionStepIndex = si + 1; game.resolutionLineIndex = 0; }
  else {
    solutionReturnFocus = null; ui.solutionDialog.close();
    if (!game.phaseFinished) return;
    if (game.phaseIndex >= 4) { showResults(); return; }
    game.phaseIndex++; game.phase = newPhase(game.phaseIndex); game.phaseFinished = false; renderPhase(); return;
  }
  renderResolutionStep();
}
function moveResolutionStep(direction) {
  if (!ui.solutionDialog.open || !game) return;
  const steps = resolutionStepData(game.resolutionPhase || game.phase), si = game.resolutionStepIndex || 0;
  if (direction > 0) continueFromSolution();
  else if (si > 0) { game.resolutionStepIndex = si - 1; game.resolutionLineIndex = 0; renderResolutionStep(); }
}
ui.solutionDialog.tabIndex = -1;
ui.solutionDialog.removeAttribute("autofocus");
$("solution-continue").removeAttribute("autofocus");
ui.solutionDialog.addEventListener("keydown", event => {
  if (event.key === "Enter" && event.target === ui.solutionDialog) { event.preventDefault(); continueFromSolution(); }
});
function resolutionShapeSketches(a) {
  return '<div class="resolution-shape-pair" role="group" aria-label="Comparação entre as aberturas das parábolas"><div class="resolution-shape-card ' + (a < 0 ? "is-selected" : "") + '"><svg viewBox="0 0 120 76" role="img" aria-label="Parábola com a negativo, aberta para baixo"><path class="shape-axes" d="M10 9V64H112"/><path class="shape-curve" d="M20 17 Q61 91 102 17"/></svg><p><strong>a &lt; 0</strong><span>arco aberto para baixo</span></p></div><div class="resolution-shape-card ' + (a >= 0 ? "is-selected" : "") + '"><svg viewBox="0 0 120 76" role="img" aria-label="Parábola com a positivo, aberta para cima, em forma de U"><path class="shape-axes" d="M10 9V64H112"/><path class="shape-curve" d="M20 55 Q61 -19 102 55"/></svg><p><strong>a &gt; 0</strong><span>curva aberta para cima, em U</span></p></div></div>';
}
function showPhaseSolutionShortcut() {
  if (!game || ui.game.classList.contains("hidden")) return;
  game.resolutionStepIndex = 0;
  game.resolutionLineIndex = 0;
  game.resolutionPreview = !game.phaseFinished;
  game.resolutionPhase = { ...(game.questionSnapshot || game.phase), lastAttempt: game.phase.lastAttempt };
  ui.solutionBody.innerHTML = readSolution(game.resolutionPhase, Boolean(game.resolutionSuccess), game.resolutionPreview);
  solutionReturnFocus = document.activeElement;
  if (!ui.solutionDialog.open) ui.solutionDialog.showModal();
  renderResolutionStep();
  ui.solutionDialog.focus();
}
function resolutionFailureReason(p, f, calculationAttempt) {
  if (!f && calculationAttempt) {
    const picked = calculationAttempt.kind === "sign" ? (calculationAttempt.value < 0 ? "negativo" : "positivo") : resolutionNumber(calculationAttempt.value);
    const correct = calculationAttempt.kind === "sign" ? (calculationAttempt.answer < 0 ? "negativo" : "positivo") : resolutionNumber(calculationAttempt.answer);
    const reasons = [
      "a precisa ser negativo para o drone fazer um arco.",
      "a torre está em x = " + p.T + ", então f(" + p.T + ") precisa dar zero.",
      "o ponto mais alto fica em x = " + p.h + ".",
      "o vértice fica no meio das torres, em x = " + p.xv + ".",
      "a função precisa passar pelo ponto de saída e pelo vértice."
    ];
    return "Na etapa de cálculo você escolheu " + picked + ". A certa era " + correct + ", porque " + reasons[p.index];
  }
  if (!f) return "As três tentativas de cálculo terminaram antes do voo.";
  const a = f.a, b = f.b, c = f.c;
  if (p.index === 0) {
    if (a >= 0) return "O a era positivo, então a parábola abriu para cima e o drone caiu.";
    if (!closeEnough(c, 0)) return "O drone não saiu do chão: o c precisa ser 0.";
    if (b <= 0) return "Com b negativo ou zero, o voo não sobe. O b precisa ser positivo.";
    const landing = -b / a;
    if (landing < p.T - TOLERANCE) return "Quase! O drone pousou em x = " + resolutionNumber(landing) + ", antes da torre, que está em x = " + p.T + ".";
    if (landing > p.T + TOLERANCE) return "Foi longe demais: pousou em x = " + resolutionNumber(landing) + ", depois da torre.";
    return "O voo chegou perto, mas a função precisa pousar na torre em x = " + p.T + ".";
  }
  if (a >= 0) return "O a escolhido foi " + resolutionNumber(a) + ", então a parábola abriu para cima e não fez o arco pedido.";
  if (p.index === 1) {
    const landing = -b / a;
    if (!closeEnough(c, 0)) return "O drone saiu na altura " + resolutionNumber(c) + ". Nesta fase, ele precisa sair do chão, com c = 0.";
    if (landing < p.T - TOLERANCE) return "Quase! A segunda raiz ficou em x = " + resolutionNumber(landing) + ", antes da torre em x = " + p.T + ".";
    if (landing > p.T + TOLERANCE) return "Foi longe demais: a segunda raiz ficou em x = " + resolutionNumber(landing) + ", depois da torre em x = " + p.T + ".";
    return "A raiz da torre precisa ser x = " + p.T + ", mas a função digitada não chegou a zero ali.";
  }
  if (p.index === 2) {
    if (!closeEnough(c, p.c)) return "O drone saiu na altura " + resolutionNumber(c) + " m, mas a saída desta questão pede " + resolutionNumber(p.c) + " m.";
    const xv = -b / (2 * a), yv = a * xv * xv + b * xv + c;
    if (!closeEnough(xv, p.h)) return "O ponto mais alto ficou em x = " + resolutionNumber(xv) + ". A torre está em x = " + p.h + ".";
    return "A altura no topo ficou em " + resolutionNumber(yv) + " m. A torre pede " + p.H + " m.";
  }
  if (p.index === 3) {
    const first = a * p.r1 ** 2 + b * p.r1 + c, second = a * p.r2 ** 2 + b * p.r2 + c;
    if (!closeEnough(first, 0)) return "Na primeira torre, em x = " + p.r1 + ", a altura ficou " + resolutionNumber(first) + " m. Para pousar, precisava ser zero.";
    if (!closeEnough(second, 0)) return "Na segunda torre, em x = " + p.r2 + ", a altura ficou " + resolutionNumber(second) + " m. Para pousar, precisava ser zero.";
    const top = a * p.xv ** 2 + b * p.xv + c;
    return "O ponto mais alto ficou em " + resolutionNumber(top) + " m. A altura esperada era " + p.Hmax + " m.";
  }
  if (!closeEnough(c, p.y0)) return "O drone saiu na altura " + resolutionNumber(c) + " m. Ele deveria sair a " + p.y0 + " m.";
  const xv = -b / (2 * a), yv = a * xv * xv + b * xv + c;
  if (!closeEnough(xv, p.xv)) return "O ponto mais alto ficou em x = " + resolutionNumber(xv) + ". A questão pede x = " + p.xv + ".";
  return "No ponto mais alto, a altura ficou " + resolutionNumber(yv) + " m. A questão pede " + p.yv + " m.";
}
