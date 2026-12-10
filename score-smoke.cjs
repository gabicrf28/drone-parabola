const fs = require("fs"), vm = require("vm");
const source = fs.readFileSync("game.js", "utf8");
function extract(name, nextName) {
  const start = source.indexOf(`function ${name}(`);
  const end = source.indexOf(`\nfunction ${nextName}(`, start);
  if (start < 0 || end < 0) throw new Error(`Could not extract ${name}`);
  return source.slice(start, end);
}
function extractLast(name, nextName) {
  const start = source.lastIndexOf(`function ${name}(`);
  const end = source.indexOf(`\nfunction ${nextName}(`, start);
  if (start < 0 || end < 0) throw new Error(`Could not extract final ${name}`);
  return source.slice(start, end);
}
const pointsMatch = source.match(/const PHASE_POINTS = (\[[^\]]+\]);/);
if (!pointsMatch) throw new Error("Could not find phase point values");
const PHASE_POINTS = JSON.parse(pointsMatch[1]);
if (PHASE_POINTS.length !== 5 || PHASE_POINTS.reduce((sum, value) => sum + value, 0) !== 100) throw new Error("Base phase points must add up to 100");
if (!source.includes("São 100 pontos nas cinco fases, mais até 5 pontos no bônus.") || !source.includes("100 pontos + 5 bônus")) throw new Error("Displayed score total does not explain the phase and bonus points");
const bonusAnswer = { value: "6" }, blank = { value: "", textContent: "", className: "", classList: { add() {} } };
const context = {
  Math, Number, String, PHASE_POINTS,
  PHASE_STORY: Array.from({ length: 5 }, () => ({ delivery: "entrega" })),
  window: { innerWidth: 1000 },
  ui: { game: { classList: { remove() {} } }, hintButton: { classList: { add() {} } }, hintCopy: { innerHTML: "", classList: { add() {} } }, bonusFeedback: blank, bonusCard: { classList: { add() {} } }, solutionBody: { innerHTML: "" }, solutionDialog: { open: false, showModal() { this.open = true; }, focus() {} } },
  game: null, lastPhaseResult: null, document: { activeElement: null }, solutionReturnFocus: null,
  lockControls() {}, tocarSomResultado() {}, makeParticles() {}, drawScene() {}, feedback() {}, renderCurrentStage() {}, renderHud() {},
  currentTeamIndex() { return context.game.phaseIndex % (context.game.scores?.length || 1); }, closeEnough(a, b) { return Math.abs(a - b) <= 0.01; }, mathMarkup(text) { return text; },
  spendBattery() { context.game.batteries--; },
  readSolution() { return ""; }, renderResolutionStep() {},
  $(id) { return id === "bonus-answer" ? bonusAnswer : blank; }
};
vm.createContext(context);
vm.runInContext(extract("finishFlight", "hint"), context);
vm.runInContext(extract("skipBonus", "submitBonus"), context);
vm.runInContext(extract("submitBonus", "feedback"), context);
vm.runInContext(extract("showHint", "showResults"), context);
vm.runInContext(extractLast("endPhase", "continueFromSolution"), context);
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const hintPhases = [
  { index: 0, T: 8 }, { index: 1, T: 6 }, { index: 2, h: 4, H: 16 },
  { index: 3, r1: 2, r2: 8, xv: 5, Hmax: 9 }, { index: 4, xv: 2, yv: 16, y0: 12, landing: 6 }
];
const batteryCases = [
  { remaining: 3, multiplier: 1 }, { remaining: 2, multiplier: 0.5 }, { remaining: 1, multiplier: 0.25 }
];
for (let phase = 0; phase < 5; phase++) {
  for (const battery of batteryCases) {
    for (let hints = 0; hints <= 2; hints++) {
      context.game = {
        phaseIndex: phase, phase: hintPhases[phase], batteries: battery.remaining,
        flightAttempts: 3 - battery.remaining + 1, hintStagesUsed: Array.from({ length: hints }, (_, index) => index),
        pendingPoints: 0, pendingTeam: 0, scores: [0, 0], mode: "teams", names: ["A", "B"], phaseResults: [], questionSnapshot: hintPhases[phase],
        resolved: false, phaseFinished: false, phaseScored: false,
        stageIndex: 0, bonusDone: false, answeredBonus: false
      };
      context.lastPhaseResult = null; context.ui.solutionDialog.open = false;
      context.finishFlight({ correct: true });
      const expected = Math.max(0, Number((PHASE_POINTS[phase] * battery.multiplier - PHASE_POINTS[phase] * 0.2 * hints).toFixed(1)));
      assert(context.game.pendingPoints === expected, `phase ${phase + 1}, batteries ${battery.remaining}, hints ${hints}: expected ${expected}, got ${context.game.pendingPoints}`);
      const expectedTeam = phase % 2;
      if (phase < 4) assert(context.game.scores[expectedTeam] === expected && context.game.scores[1 - expectedTeam] === 0, `phase ${phase + 1} did not add ${expected} to the active team`);
    }
  }
}
for (const phase of hintPhases) {
  context.game = { phase, phaseIndex: phase.index, stageIndex: 1, hintStagesUsed: [], hintUsed: false };
  context.currentStage = () => ({ type: "answer" });
  context.showHint(); context.showHint();
  assert(context.game.hintStagesUsed.length === 1, `phase ${phase.index + 1}: repeating a hint charged twice on one stage`);
  context.game.stageIndex = 2; context.showHint();
  assert(context.game.hintStagesUsed.length === 2, `phase ${phase.index + 1}: a hint on a new stage was not counted`);
}
const teamScores = [0, 0];
for (let phase = 0; phase < 5; phase++) {
  context.game = {
    phaseIndex: phase, phase: hintPhases[phase], batteries: 3, flightAttempts: 1, hintStagesUsed: [],
    pendingPoints: 0, pendingTeam: 0, scores: teamScores, mode: "teams", names: ["Equipe Aurora", "Equipe Eclipse"],
    phaseResults: [], questionSnapshot: hintPhases[phase], resolved: false, phaseFinished: false, phaseScored: false,
    stageIndex: 0, bonusDone: false, answeredBonus: false
  };
  context.ui.solutionDialog.open = false;
  context.finishFlight({ correct: true });
  if (phase === 4) { bonusAnswer.value = "6"; context.submitBonus(); }
}
assert(teamScores[0] === 65 && teamScores[1] === 40, `team phase assignment changed unexpectedly: ${teamScores.join(" / ")}`);
context.game = { phaseIndex: 4, phase: { landing: 6 }, batteries: 3, flightAttempts: 1, hintStagesUsed: [], pendingPoints: 0, pendingTeam: 0, scores: [0, 0], mode: "teams", names: ["A", "B"], phaseResults: [], questionSnapshot: { landing: 6 }, resolved: false, phaseFinished: false, phaseScored: false, stageIndex: 0, bonusDone: false, answeredBonus: false };
context.ui.solutionDialog.open = false;
context.finishFlight({ correct: true });
assert(context.game.pendingPoints === 30 && context.game.stageIndex === 1, "phase 5 base score or bonus transition is incorrect");
bonusAnswer.value = "6"; context.submitBonus();
assert(context.game.pendingPoints === 35 && context.game.scores[0] === 35, "correct optional bonus did not add exactly 5 points to the score");
bonusAnswer.value = "5";
context.game.pendingPoints = 30; context.game.bonusDone = false; context.lastPhaseResult = null;
context.submitBonus();
assert(context.game.pendingPoints === 30 && !context.game.bonusDone && context.game.scores[0] === 35, "incorrect bonus changed points");
context.game = { phaseIndex: 4, phase: { landing: 6 }, batteries: 3, pendingPoints: 30, pendingTeam: 0, scores: [0, 0], mode: "teams", names: ["A", "B"], phaseResults: [], questionSnapshot: { landing: 6 }, phaseScored: true, bonusDone: false };
context.skipBonus();
assert(context.game.pendingPoints === 30 && context.game.scores[0] === 30, "skipping the optional bonus changed the phase score");
console.log("Scoring validated: 5 phases × 3 battery states × 3 hint counts, duplicate hints, and phase 5 bonus.");
