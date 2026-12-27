// One generation per request. The caller acknowledges a durable checkpoint
// before starting another, so training never outruns local storage or the UI.
import "./vendor/tf.min.js";
import { initPhysics } from "./physics.mjs";
import { Trainer, initLearning, validCheckpoint } from "./learning.mjs";

let trainer;
self.onmessage = async ({ data }) => {
  try {
    if (!trainer) {
      await Promise.all([initPhysics(), initLearning()]);
      trainer = new Trainer(data.word, {
        seed: data.seed,
        challenge: data.challenge,
        checkpoint: data.checkpoint,
      });
    }
    const { score } = await trainer.train();
    const checkpoint = await trainer.save();
    if (!Number.isFinite(score) || !validCheckpoint(checkpoint)) {
      throw Error("Training returned an invalid generation");
    }
    self.postMessage({ score, checkpoint });
  } catch (error) {
    self.postMessage({ error: error.message || "Training failed" });
  }
};
