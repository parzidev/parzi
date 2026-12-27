import { Simulation } from "./physics.mjs";
import { act, EPISODE_SECONDS } from "./learning.mjs";

// Decisions are made at 10 Hz, just as in training. Display the 60 Hz
// physics poses in between, including contacts and the free-moving bead.
export class Playback {
  constructor(word, challenge) {
    this.sim = new Simulation(word, { challenge });
    this.reset();
  }

  reset() {
    this.obs = this.sim.reset();
    this.pose = this.sim.frame();
    this.frames = [];
    this.finished = false;
    this.elapsed = 0;
    this.rest = 0;
  }

  advance(seconds, policy) {
    if (this.finished && !this.frames.length) {
      this.rest += seconds;
      if (this.rest > (this.pose.dropped ? 1.1 : 0.65)) this.reset();
      return this.pose;
    }
    this.elapsed += Math.min(0.1, seconds);
    while (this.elapsed >= 1 / 60) {
      this.elapsed -= 1 / 60;
      if (!this.frames.length) {
        if (this.finished) break;
        const result = this.sim.step(act(policy, this.obs), () => {
          const pose = this.sim.frame();
          pose.time += (this.frames.length + 1) / 60;
          this.frames.push(pose);
        });
        this.obs = result.obs;
        const last = this.sim.frame();
        this.frames.push(last);
        this.finished = result.done || last.time + 1e-6 >= EPISODE_SECONDS;
        const first = this.pose.distance;
        this.frames.forEach((pose, i, frames) => {
          pose.distance = first + (last.distance - first) * (i + 1) / frames.length;
        });
      }
      this.pose = this.frames.shift();
    }
    return this.pose;
  }

  dispose() {
    this.sim.dispose();
  }
}
