export function createUI(dispatch) {
  const $ = (id) => document.getElementById(id);
  const scene = $("scene"),
    chart = $("chart");
  let current = {},
    lastPose = null;
  const beadImage = new Image();
  beadImage.src = "../images/nazar.svg";
  beadImage.onload = () => {
    if (lastPose) draw(lastPose);
  };
  const emit = (type, extra = {}) => dispatch({ type, ...extra });
  document
    .querySelectorAll("[data-mode]")
    .forEach((b) => (b.onclick = () => emit("mode", { mode: b.dataset.mode })));
  document.querySelectorAll("button[data-theme]").forEach(
    (b) =>
      (b.onclick = () => {
        document.documentElement.dataset.theme = b.dataset.theme;
        try {
          localStorage.setItem("mode", b.dataset.theme);
        } catch {}
        theme();
        if (lastPose) draw(lastPose);
        drawChart();
      }),
  );
  function theme() {
    document
      .querySelectorAll("button[data-theme]")
      .forEach((b) =>
        b.setAttribute(
          "aria-pressed",
          String(b.dataset.theme === document.documentElement.dataset.theme),
        ),
      );
  }
  theme();
  const system = matchMedia("(prefers-color-scheme: dark)");
  system.addEventListener("change", (e) => {
    try {
      if (localStorage.getItem("mode")) return;
    } catch {}
    document.documentElement.dataset.theme = e.matches ? "dark" : "light";
    theme();
    if (lastPose) draw(lastPose);
    drawChart();
  });
  $("word").addEventListener("input", (e) =>
    emit("word", { word: e.target.value }),
  );
  $("challenge").onchange = (e) =>
    emit("challenge", { challenge: e.target.checked });
  $("source").onchange = (e) => emit("source", { source: e.target.value });
  $("snapshot").onchange = (e) =>
    emit("snapshot", { index: Number(e.target.value) });
  for (const [id, type] of [
    ["toggle", "toggle"],
    ["trainToggle", "toggle"],
    ["replay", "replay"],
    ["evolutionToggle", "toggle"],
    ["evolutionReplay", "replay"],
    ["export", "export"],
  ])
    $(id).onclick = () => emit(type);
  $("reset").onclick = () => {
    if (confirm("Reset the local model?")) emit("reset");
  };
  $("import").onchange = (e) => {
    if (e.target.files[0]) emit("import", { file: e.target.files[0] });
    e.target.value = "";
  };
  function setup(canvas) {
    const dpr = window.devicePixelRatio || 1,
      r = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width * dpr)),
      h = Math.max(1, Math.round(r.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, r.width, r.height);
    return { ctx, w: r.width, h: r.height };
  }
  function draw(pose) {
    if (!pose) return;
    lastPose = pose;
    const { ctx, w, h } = setup(scene);
    const style = getComputedStyle(document.documentElement);
    const ink = style.getPropertyValue("--ink").trim();
    const muted = style.getPropertyValue("--muted").trim();
    const letters = pose.letters || [];
    const feet = pose.feet || [];
    if (!letters.length) return;
    // Keep zoom constant while the bodies move; only the camera center follows them.
    const naturalWidth =
      letters.reduce((sum, l) => sum + l.width, 0) + (letters.length - 1) * 0.1;
    const scale = Math.min(h * 0.43, (w * 0.88) / (naturalWidth + 1.5));
    const left = Math.min(
      ...letters.map(
        (l) =>
          l.x -
          (Math.abs(Math.cos(l.angle)) * l.width +
            Math.abs(Math.sin(l.angle)) * l.height) /
            2,
      ),
    );
    const right = Math.max(
      ...letters.map(
        (l) =>
          l.x +
          (Math.abs(Math.cos(l.angle)) * l.width +
            Math.abs(Math.sin(l.angle)) * l.height) /
            2,
      ),
    );
    const center = (left + right) / 2;
    const ground = h * 0.77;
    const sx = (x) => w / 2 + (x - center) * scale;
    const sy = (y) => ground - y * scale;
    ctx.strokeStyle = muted;
    ctx.fillStyle = muted;
    ctx.lineWidth = 0.7;
    ctx.font = "10px monospace";
    ctx.beginPath();
    ctx.moveTo(0, ground);
    ctx.lineTo(w, ground);
    ctx.stroke();
    const step = Math.max(1, Math.ceil(35 / scale));
    const first = Math.ceil((center - w / 2 / scale) / step) * step;
    for (let x = first; x < center + w / 2 / scale; x += step) {
      const px = sx(x);
      ctx.beginPath();
      ctx.moveTo(px, ground);
      ctx.lineTo(px, ground + (x % (step * 5) === 0 ? 9 : 4));
      ctx.stroke();
      if (x % (step * 5) === 0) ctx.fillText(String(x), px + 3, ground + 20);
    }
    // Fine registration marks and a second, broken track give the ground a scale.
    ctx.globalAlpha = 0.38;
    ctx.setLineDash([2, 6]);
    ctx.beginPath();
    ctx.moveTo(0, ground + 28);
    ctx.lineTo(w, ground + 28);
    ctx.stroke();
    ctx.setLineDash([]);
    for (const x of [8, w - 8]) {
      ctx.beginPath();
      ctx.moveTo(x - 4, 12);
      ctx.lineTo(x + 4, 12);
      ctx.moveTo(x, 8);
      ctx.lineTo(x, 16);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // The physical revolute joint is at the base of each corresponding glyph.
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(1, scale * 0.025);
    feet.forEach((foot, i) => {
      const letter = letters[i];
      if (!letter) return;
      const ax = letter.x + (Math.sin(letter.angle) * letter.height) / 2;
      const ay = letter.y - (Math.cos(letter.angle) * letter.height) / 2;
      const bx =
        foot.x - 0.035 * Math.cos(foot.angle) - 0.08 * Math.sin(foot.angle);
      const by =
        foot.y - 0.035 * Math.sin(foot.angle) + 0.08 * Math.cos(foot.angle);
      ctx.beginPath();
      ctx.moveTo(sx(ax), sy(ay));
      ctx.lineTo(sx(bx), sy(by));
      ctx.stroke();
      for (const [x, y] of [
        [ax, ay],
        [bx, by],
      ]) {
        ctx.beginPath();
        ctx.arc(sx(x), sy(y), Math.max(1.5, scale * 0.035), 0, Math.PI * 2);
        ctx.fillStyle = style.getPropertyValue("--bg").trim();
        ctx.fill();
        ctx.stroke();
      }
    });
    ctx.fillStyle = ink;
    for (const l of letters) {
      ctx.save();
      ctx.translate(sx(l.x), sy(l.y));
      ctx.rotate(-l.angle);
      if (l.polygons?.length) {
        for (const poly of l.polygons) {
          ctx.beginPath();
          poly.forEach(([x, y], i) =>
            i
              ? ctx.lineTo(x * scale, -y * scale)
              : ctx.moveTo(x * scale, -y * scale),
          );
          ctx.closePath();
          ctx.fill();
        }
      } else {
        ctx.font = `bold ${l.height * scale}px Arial`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(l.char, 0, 0, l.width * scale);
      }
      ctx.restore();
    }
    for (const f of feet) {
      ctx.save();
      ctx.translate(sx(f.x), sy(f.y));
      ctx.rotate(-f.angle);
      ctx.fillRect(
        (-f.width * scale) / 2,
        (-f.height * scale) / 2,
        f.width * scale,
        f.height * scale,
      );
      ctx.restore();
    }
    if (pose.bead) {
      const b = pose.bead,
        radius = Math.max(2, b.r * scale);
      if (beadImage.complete && beadImage.naturalWidth)
        ctx.drawImage(
          beadImage,
          sx(b.x) - radius,
          sy(b.y) - radius,
          radius * 2,
          radius * 2,
        );
    }
    $("distance").textContent = `${decimal(pose.distance)} m`;
    $("time").textContent = `${(pose.time || 0).toFixed(1)} s`;
    $("beadStatus").textContent = pose.dropped ? "Nazar dropped" : "";
  }
  function drawChart() {
    const { ctx, w, h } = setup(chart);
    const history =
      current.mode === "evolution"
        ? current.snapshots || []
        : current.history || [];
    const points = history.map((x) => x.score);
    if (!points.length) return;
    const min = Math.min(0, ...points),
      max = Math.max(0, ...points),
      range = max - min || 1;
    ctx.fillStyle = ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue("--ink");
    const first = history[0].generation;
    const span = history.at(-1).generation - first;
    const x = (i) => span ? 4 + (history[i].generation - first) / span * (w - 8) : w / 2;
    const y = (i) => h - 8 - (points[i] - min) / range * (h - 16);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    points.forEach((_, i) => ctx.lineTo(x(i), y(i)));
    ctx.stroke();
    const i = current.mode === "evolution" ? current.index : points.length - 1;
    ctx.beginPath();
    ctx.arc(x(i), y(i), 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  function decimal(n) {
    return Math.abs(n) < 0.005 ? "0.00" : n.toFixed(2);
  }
  function render(v) {
    current = v;
    if (document.activeElement !== $("word")) $("word").value = v.word || "";
    $("challenge").checked = !!v.challenge;
    $("challenge").disabled = !!v.busy || !/[iİ]/.test(v.word || "");
    $("word").disabled =
      $("source").disabled =
      $("snapshot").disabled =
        !!v.busy;
    if (document.activeElement !== $("source"))
      $("source").value = v.source || "pretrained";
    $("source").options[1].disabled = !v.hasLocal;
    document
      .querySelectorAll("[data-mode]")
      .forEach((b) =>
        b.setAttribute("aria-pressed", String(b.dataset.mode === v.mode)),
      );
    for (const mode of ["play", "train", "evolution"])
      $(mode + "Controls").hidden = v.mode !== mode;
    $("sourceRow").hidden = v.mode === "train";
    $("importLabel").hidden = v.mode === "evolution";
    document.querySelector(".data").hidden = v.mode === "play";
    const modelName = v.mode === "train" || v.source === "local" ? "Local" : "Pretrained";
    $("stageMode").textContent = v.invalid || !v.ready ? "" :
      `${modelName} · Gen ${v.generation}`;
    $("stageStatus").textContent = v.busy
      ? "Working"
      : v.ready
        ? v.running
          ? "Running"
          : "Paused"
        : "Loading";
    $("toggle").textContent = $("evolutionToggle").textContent = v.running
      ? "Pause"
      : "Play";
    $("trainToggle").textContent = v.running
      ? "Pause training"
      : v.generation
        ? "Resume training"
        : "Start training";
    $("toggle").disabled =
      $("trainToggle").disabled =
      $("evolutionToggle").disabled =
        !v.ready || v.busy || v.invalid;
    $("replay").disabled = $("evolutionReplay").disabled =
      !v.ready || v.busy || v.invalid;
    $("reset").disabled = !v.hasLocal || v.busy;
    $("export").disabled = !v.hasLocal || v.busy || v.invalid;
    $("import").disabled = !!v.busy;
    $("generation").textContent = v.generation ?? "—";
    const reference = v.mode === "evolution" && v.source === "pretrained";
    const penalized = v.challenge && !reference;
    const meters = (n) => (Number.isFinite(n) ? decimal(n) + (penalized ? "" : " m") : "—");
    $("scoreLabel").textContent = reference ? "Mean distance" : penalized ? "Score" : "Distance";
    $("unit").textContent = penalized ? "" : "m";
    $("score").textContent = meters(v.score);
    $("best").textContent = meters(v.bestScore);
    $("error").textContent = v.error || "";
    $("storage").textContent =
      v.storage === false ? "Local storage unavailable." : "";
    const snapshots = v.snapshots || [],
      select = $("snapshot");
    if (document.activeElement !== select) {
      select.replaceChildren(
        ...snapshots.map((s, i) => {
          const o = document.createElement("option");
          o.value = i;
          o.textContent = `Generation ${s.generation} / ${meters(s.score)}`;
          return o;
        }),
      );
      select.value = String(v.index ?? 0);
    }
    select.hidden = !snapshots.length;
    $("emptySnapshots").hidden = !!snapshots.length;
    $("chartLabel").textContent = reference ? "Training words · 12 s mean" :
      penalized ? "Score · drop penalty" : "Distance · 12 s";
    const series = v.mode === "evolution" ? snapshots : v.history;
    $("chartStart").textContent = series[0]?.generation ?? "0";
    $("chartEnd").textContent = `Generation ${series.at(-1)?.generation ?? "—"}`;
    drawChart();
  }
  window.addEventListener("resize", () => {
    if (lastPose) draw(lastPose);
    drawChart();
  });
  return { render, frame: draw };
}
