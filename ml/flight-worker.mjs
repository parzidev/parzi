import { School, exam, SIZE } from './flight.mjs?v=5';

let school, best, timer = 0, stale = 0;
const mean = map => map.reduce((sum, v) => sum + v, 0) / map.length;

function begin(seed) {
  school = new School({ seed });
  best = { round: 0, flights: 0, brain: school.brain.slice(), map: exam(school.brain) };
  best.reach = mean(best.map);
  stale = 0;
  self.postMessage({ type: 'born', ...best });
}
// The first rounds are slow enough to watch. Later ones have less to show.
function work() {
  const began = performance.now();
  school.train();
  stale++;
  if (school.round % 5 === 0) {
    const map = exam(school.brain), reach = mean(map);
    if (reach > best.reach) {
      best = { round: school.round, flights: school.flights, brain: school.brain.slice(), map, reach };
      stale = 0;
      self.postMessage({ type: 'better', ...best });
    }
    self.postMessage({ type: 'progress', round: school.round, flights: school.flights });
  }
  if (stale > 450 && best.reach > .5 || school.round >= 1800) {
    timer = 0;
    self.postMessage({ type: 'done', round: school.round, flights: school.flights });
    return;
  }
  const pace = school.round < 60 ? 130 : school.round < 200 ? 80 : 40;
  timer = setTimeout(work, Math.max(0, pace - (performance.now() - began)));
}
self.onmessage = ({ data }) => {
  clearTimeout(timer); timer = 0;
  if (data.type === 'born') begin(data.seed);
  if (data.type === 'learn') work();
};
