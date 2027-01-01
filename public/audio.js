import { isDrinkProduct } from "./campus.js";

const CLIPS = {
  hit: "./audio/racket-hit.wav",
  win: "./audio/nice-shot.wav",
  miss: "./audio/try-again.wav",
  cheer: "./audio/crowd-cheer.wav",
  eat: "./audio/eating-crunch.mp3",
  drink: "./audio/drinking-slurp.mp3",
  squish: "./audio/squish.mp3",
  vending: "./audio/vending-machine.mp3",
  engine: "./audio/engine-start.mp3",
  slimeStretch: "./audio/slime-asmr.mp3",
  slimeCrackle: "./audio/slime-crackle.mp3",
};

const preferences = () => {
  try {
    return (
      JSON.parse(localStorage.getItem("shuttle.audio")) || {
        effects: true,
        music: true,
      }
    );
  } catch {
    return { effects: true, music: true };
  }
};

export function prepareSlimeClip(context, buffer) {
  const maximumLength = Math.min(buffer.length, Math.round(buffer.sampleRate * 1.1));
  const probeLength = Math.min(maximumLength, Math.round(buffer.sampleRate * 0.6));
  const block = Math.max(1, Math.round(buffer.sampleRate * 0.05));
  const energies = new Float64Array(Math.ceil(buffer.length / block));
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel);
    for (let i = 0; i < samples.length; i += 8) energies[Math.floor(i / block)] += samples[i] * samples[i];
  }
  const window = Math.max(1, Math.ceil(probeLength / block));
  let energy = 0, bestEnergy = -1, bestBlock = 0;
  for (let i = 0; i < energies.length; i++) {
    energy += energies[i];
    if (i >= window) energy -= energies[i - window];
    if (i >= window - 1 && energy > bestEnergy) {
      bestEnergy = energy;
      bestBlock = i - window + 1;
    }
  }
  const start = Math.min(bestBlock * block, buffer.length - probeLength);
  const length = Math.min(maximumLength, buffer.length - start);
  const result = context.createBuffer(buffer.numberOfChannels, length, buffer.sampleRate);
  let peak = 0;
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const input = buffer.getChannelData(channel).subarray(start, start + length);
    result.getChannelData(channel).set(input);
    for (const sample of input) peak = Math.max(peak, Math.abs(sample));
  }
  const boost = peak > 0 ? Math.min(16, 0.91 / peak) : 1;
  for (let channel = 0; channel < result.numberOfChannels; channel++) {
    const samples = result.getChannelData(channel);
    for (let i = 0; i < samples.length; i++) samples[i] *= boost;
  }
  return result;
}

export function createGameAudio(effectsButton, musicButton) {
  const settings = preferences();
  const music = new Audio("./audio/campus-loop.wav");
  music.loop = true;
  music.preload = "auto";
  music.volume = 0.34;
  let context, master, loading;
  const buffers = new Map();
  let matchId,
    lastEvent = 0,
    lastVoice = -Infinity;
  const activeVoices = new Set();
  let activeCheer;
  let activeSlime, slimeRequest = 0;

  function reflectSettings() {
    effectsButton.textContent = settings.effects ? "🔊" : "🔇";
    musicButton.textContent = settings.music ? "♪" : "♫̸";
    for (const [button, enabled, label] of [
      [effectsButton, settings.effects, "Sound effects"],
      [musicButton, settings.music, "Music"],
    ]) {
      button.setAttribute("aria-pressed", String(enabled));
      button.setAttribute("aria-label", `${label} ${enabled ? "on" : "off"}`);
      button.title = `${label} ${enabled ? "on" : "off"}`;
    }
    try {
      localStorage.setItem("shuttle.audio", JSON.stringify(settings));
    } catch {}
  }

  async function unlock() {
    if (document.hidden) return;
    if (settings.music && music.paused) music.play().catch(() => {});
    if (!context) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = settings.effects ? 0.8 : 0;
      master.connect(context.destination);
      loading = Promise.allSettled(
        Object.entries(CLIPS).map(async ([name, url]) => {
          const response = await fetch(url);
          if (!response.ok) throw new Error("Audio clip unavailable");
          const buffer = await context.decodeAudioData(
            await response.arrayBuffer(),
          );
          buffers.set(name, name === "slimeStretch" || name === "slimeCrackle" ? prepareSlimeClip(context, buffer) : buffer);
        }),
      );
    }
    if (context.state !== "running") await context.resume().catch(() => {});
    await loading;
  }

  function play(name, maxDuration = Infinity) {
    if (
      !settings.effects ||
      document.hidden ||
      context?.state !== "running" ||
      !buffers.has(name)
    )
      return;
    const voice = name === "win" || name === "miss";
    if (voice) {
      if (performance.now() - lastVoice < 1150) return;
      lastVoice = performance.now();
      for (const source of activeVoices) {
        try {
          source.stop();
        } catch {}
      }
      activeVoices.clear();
    }
    const source = context.createBufferSource();
    source.buffer = buffers.get(name);
    const gain = context.createGain();
    gain.gain.value = name === "cheer" ? 0.42 : name === "hit" ? 0.72 : 0.78;
    if (name === "hit") source.playbackRate.value = 0.96 + Math.random() * 0.08;
    source.connect(gain);
    gain.connect(master);
    if (voice) activeVoices.add(source);
    if (name === "cheer") {
      if (activeCheer)
        try {
          activeCheer.stop();
        } catch {}
      activeCheer = source;
    }
    source.onended = () => {
      activeVoices.delete(source);
      if (activeCheer === source) activeCheer = null;
      source.disconnect();
      gain.disconnect();
    };
    if (Number.isFinite(maxDuration)) {
      const duration = Math.min(source.buffer.duration, maxDuration);
      if (duration <= 0) return;
      const start = context.currentTime;
      const fade = Math.min(.12, duration / 2);
      const volume = name === "slimeCrackle" ? 1.34 : name === "slimeStretch" ? 1.28 : 0.65;
      gain.gain.setValueAtTime(volume, start);
      gain.gain.setValueAtTime(volume, start + duration - fade);
      gain.gain.linearRampToValueAtTime(0, start + duration);
      source.start(start, 0, duration);
    } else source.start();
    return source;
  }

  function stopSlime() {
    slimeRequest++;
    if (activeSlime) {
      try { activeSlime.stop(); } catch {}
      activeSlime = null;
    }
  }

  effectsButton.addEventListener("click", () => {
    settings.effects = !settings.effects;
    reflectSettings();
    if (master)
      master.gain.setTargetAtTime(
        settings.effects ? 0.8 : 0,
        context.currentTime,
        0.025,
      );
    if (settings.effects) unlock();
    else stopSlime();
  });
  musicButton.addEventListener("click", () => {
    settings.music = !settings.music;
    reflectSettings();
    if (settings.music) unlock();
    else music.pause();
  });
  document.addEventListener("pointerdown", unlock, { passive: true });
  document.addEventListener("keydown", unlock, { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) music.pause();
  });
  reflectSettings();
  return {
    async engine() {
      if (!settings.effects) return;
      await unlock();
      play("engine");
    },
    async vending() {
      if (!settings.effects) return;
      await unlock();
      play("vending");
    },
    async squish() {
      if (!settings.effects) return;
      await unlock();
      play("squish");
    },
    async slime(kind, duration) {
      stopSlime();
      const request = slimeRequest;
      if (!settings.effects) return;
      await unlock();
      if (request === slimeRequest) activeSlime = play(kind === "crackle" ? "slimeCrackle" : "slimeStretch", duration);
    },
    stopSlime,
    async consume(product, until) {
      if (!settings.effects) return;
      await unlock();
      const remaining = (until - Date.now()) / 1000;
      if (remaining > 0) play(isDrinkProduct(product) ? "drink" : "eat", remaining);
    },
    observe(match, team, playerId) {
      if (!match) {
        matchId = null;
        lastEvent = 0;
        return;
      }
      if (match.id !== matchId) {
        matchId = match.id;
        lastEvent = 0;
        lastVoice = -Infinity;
      }
      for (const event of match.audioEvents || []) {
        if (event.id <= lastEvent) continue;
        lastEvent = event.id;
        if (event.type === "hit") play("hit");
        else if (event.type === "point")
          play(event.team === team ? "win" : "miss");
        else if (event.type === "cheer" && event.team === team) play("cheer");
        else if (event.type === "miss" && event.playerId === playerId)
          play("miss");
      }
    },
  };
}
