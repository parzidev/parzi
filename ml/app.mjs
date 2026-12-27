import { initPhysics } from "./physics.mjs";
import { validPolicy } from "./learning.mjs";
import { Playback } from "./playback.mjs";
import { createUI } from "./ui.mjs";
import { createStore, downloadModel, readModel, recordProgress, validWord } from "./store.mjs";

const store = createStore();
const ui = createUI(dispatch);
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const view = {
  mode: "play", word: "parzi", source: "pretrained", challenge: false,
  running: false, busy: true, ready: false, invalid: false, index: 0, error: "",
};
let pretrained = [];
let local = null;
let player, policy;
let worker, nextBatch, raf, lastFrame;
let loadId = 0;

function checkpoints() {
  return view.source === "local" && local ? local.snapshots : pretrained;
}

function render() {
  const snapshots = checkpoints();
  const training = view.mode === "train";
  const history = local?.history || [];
  const current = training ? history.at(-1) : snapshots[view.index];
  ui.render({
    ...view, history, snapshots, hasLocal: !!local, storage: store.available,
    generation: current?.generation ?? 0,
    score: current?.score,
    bestScore: training ? local?.checkpoint.bestScore :
      snapshots.length ? Math.max(...snapshots.map(s => s.score)) : undefined,
  });
}

function stop() {
  view.running = false;
  clearTimeout(nextBatch);
  worker?.terminate();
  worker = null;
  cancelAnimationFrame(raf);
}

function animate(now) {
  if (!view.running || document.hidden || !policy) return;
  const pose = player.advance((now - lastFrame) / 1000, policy);
  lastFrame = now;
  ui.frame(pose);
  raf = requestAnimationFrame(animate);
}

function play() {
  cancelAnimationFrame(raf);
  lastFrame = performance.now();
  raf = requestAnimationFrame(animate);
}

function setScene(run) {
  stop();
  player?.dispose();
  player = new Playback(view.word, view.challenge);
  policy = view.mode === "train" ? local?.checkpoint.policy :
    view.mode === "evolution" ? checkpoints()[view.index].policy :
    view.source === "local" ? local.checkpoint.policy : pretrained.at(-1).policy;
  ui.frame(player.pose);
  view.running = run && !!policy;
  render();
  if (view.running) play();
}

function selectModel(source) {
  view.source = source === "local" && local ? "local" : "pretrained";
  view.index = checkpoints().length - 1;
}

// Reading the last word can overlap a new keystroke. Only its own scene
// may receive the result; never let an older save take over another word.
async function changeWord(word, challenge) {
  const id = ++loadId;
  stop();
  local = null;
  // An old local generation index can exceed the pretrained library length.
  selectModel("pretrained");
  view.word = word;
  view.challenge = challenge && /[iİ]/.test(word);
  view.invalid = !validWord(word);
  if (view.invalid) {
    view.error = "Use 1–12 letters (English or Turkish).";
    render();
    return;
  }
  view.ready = false;
  render();
  const saved = await store.load(word, view.challenge);
  if (id !== loadId) return;
  local = saved;
  view.ready = true;
  selectModel(local ? "local" : "pretrained");
  setScene(view.mode !== "train" && !reducedMotion.matches);
}

function trainingError() {
  stop();
  view.error = "Training stopped. Your last completed generation is still available.";
  render();
}

function train() {
  stop();
  view.running = true;
  const task = new Worker(new URL("./train-worker.mjs", import.meta.url), { type: "module" });
  worker = task;
  task.onerror = () => { if (worker === task) trainingError(); };
  task.onmessage = async ({ data }) => {
    if (worker !== task) return;
    if (data.error) return trainingError();
    try {
      const first = !local;
      local = recordProgress(local, data.checkpoint, data.score);
      selectModel("local");
      // No forced resets between generations. The best controller takes
      // over from the current pose as new policies arrive.
      policy = local.checkpoint.policy;
      await store.save(local);
      if (worker !== task) return;
      render();
      if (first && !reducedMotion.matches) play();
      const delay = matchMedia("(pointer: coarse)").matches ? 220 : 50;
      nextBatch = setTimeout(() => {
        if (worker === task && !document.hidden) task.postMessage(null);
      }, delay);
    } catch {
      trainingError();
    }
  };
  task.postMessage({
    word: view.word, challenge: view.challenge, checkpoint: local?.checkpoint,
    seed: crypto.getRandomValues(new Uint32Array(1))[0],
  });
  if (policy && !reducedMotion.matches) play();
  render();
}

function exportFile() {
  const url = URL.createObjectURL(downloadModel(local));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${view.word}${view.challenge ? "-nazar" : ""}-gen${local.checkpoint.generation}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

async function importFile(file) {
  ++loadId;
  stop();
  view.busy = true;
  render();
  try {
    const record = await readModel(file);
    const { word, challenge } = record.checkpoint;
    const existing = await store.load(word, challenge);
    if (existing && !confirm(`Replace the saved model for “${word}”?`)) return;
    await store.save(record);
    local = record;
    Object.assign(view, { word, challenge, invalid: false, ready: true, mode: "play" });
    selectModel("local");
    setScene(!reducedMotion.matches);
  } catch {
    view.error = "Could not load this model. Choose an exported Walking words file.";
  } finally {
    view.busy = false;
    render();
  }
}

async function dispatch(event) {
  if (view.busy) return;
  view.error = "";
  try {
    if (event.type === "word") return await changeWord(event.word.normalize("NFC"), view.challenge);
    if (!view.ready) return;
    if (event.type === "import") return await importFile(event.file);
    if (view.invalid) {
      view.error = "Use 1–12 letters (English or Turkish).";
      render();
      return;
    }
    switch (event.type) {
      case "mode":
        if (event.mode === view.mode) break;
        view.mode = event.mode;
        selectModel(view.source);
        setScene(view.mode !== "train" && !reducedMotion.matches);
        return;
      case "challenge":
        return await changeWord(view.word, event.challenge);
      case "source":
        selectModel(event.source);
        return setScene(!reducedMotion.matches);
      case "snapshot":
        view.index = event.index;
        return setScene(!reducedMotion.matches || view.running);
      case "toggle":
        if (view.running) stop();
        else if (view.mode === "train") return train();
        else { view.running = true; play(); }
        break;
      case "replay":
        return setScene(true);
      case "reset":
        stop();
        local = null;
        selectModel("pretrained");
        view.busy = true;
        setScene(false);
        await store.remove(view.word, view.challenge);
        view.busy = false;
        break;
      case "export":
        if (local) exportFile();
        break;
    }
    render();
  } catch {
    stop();
    view.busy = false;
    view.error = "Could not complete that action. Try again.";
    render();
  }
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    if (worker) { stop(); render(); }
    else cancelAnimationFrame(raf);
  } else if (view.running) play();
});
window.addEventListener("pagehide", () => { if (worker) stop(); });
reducedMotion.addEventListener("change", () => {
  if (reducedMotion.matches) { stop(); render(); }
});

async function start() {
  render();
  const [library, last] = await Promise.all([
    fetch("./pretrained.json").then(response => response.json()),
    store.last(), initPhysics(),
  ]);
  pretrained = library.snapshots;
  if (!pretrained?.length || !pretrained.every(s => validPolicy(s.policy))) {
    throw Error("Invalid model library");
  }
  await changeWord(last?.word ?? "parzi", last?.challenge ?? false);
  view.busy = false;
  render();
}
start().catch(() => {
  view.error = "The experiment could not load. Reload to try again.";
  view.busy = false;
  render();
});
