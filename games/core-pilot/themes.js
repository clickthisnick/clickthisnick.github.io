/**
 * Core Pilot theme art. Space stays in index.html as the visual baseline.
 * Every other theme draws its own world, craft, hazard, and collectible.
 */

export const PILOT_THEMES = [
  ["space", "Space"],
  ["pirate", "Pirate"],
  ["diver", "Deep Sea"],
  ["dino", "Dinosaur"],
  ["neon", "Cyberpunk Neon"],
  ["samurai", "Moonlit Samurai"],
  ["synth", "Synthwave Highway"],
  ["aurora", "Arctic Aurora"],
  ["caldera", "Volcanic Caldera"],
  ["alpine", "Alpine Downhill"],
  ["dunes", "Desert Dunes"],
  ["biplane", "Sky Ace Biplane"],
  ["manta", "Coral Reef Manta"],
  ["airship", "Steampunk Airship"],
  ["egypt", "Ancient Egypt"],
  ["viking", "Viking Fjord"],
  ["koi", "Zen Koi Pond"],
  ["firefly", "Firefly Meadow"],
  ["crystal", "Crystal Cavern"],
  ["abyss", "Bioluminescent Abyss"],
  ["bamboo", "Bamboo Mist"],
  ["storm", "Storm Chaser"],
  ["observatory", "Astral Observatory"],
  ["deco", "Art Deco Midnight"],
  ["canopy", "Rainforest Canopy"],
  ["solar", "Solar Flare"],
  ["manor", "Haunted Manor"],
  ["paper", "Paper Glider"],
  ["savanna", "Savanna Dusk"],
  ["express", "Midnight Express"]
];

const IDS = PILOT_THEMES.map(function (row) { return row[0]; });

export function isPilotTheme(id) {
  return IDS.indexOf(id) !== -1;
}

function rgba(hex, a) {
  const n = parseInt(String(hex).replace("#", ""), 16);
  return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
}

function sky(ctx, view, stops) {
  const g = ctx.createLinearGradient(0, 0, 0, Math.max(1, view.h));
  for (let i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, view.w, view.h);
}

function glow(ctx, x, y, r, color, a) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, a));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function ridge(ctx, view, y, color, amp, seed) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, view.h);
  ctx.lineTo(0, y);
  for (let x = 0; x <= view.w; x += 22) {
    ctx.lineTo(x, y + Math.sin(x * 0.012 + seed) * amp);
  }
  ctx.lineTo(view.w, view.h);
  ctx.closePath();
  ctx.fill();
}

function motes(ctx, view, age, color, n, rise) {
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const x = ((i * 97 + age * (rise ? 8 : 18)) % (view.w + 16)) - 8;
    const y = rise
      ? view.h - ((i * 71 + age * 26) % (view.h + 16))
      : ((i * 67 + age * 14) % (view.h + 16)) - 8;
    ctx.globalAlpha = 0.28 + (i % 4) * 0.14;
    ctx.beginPath();
    ctx.arc(x, y, 1.2 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function stars(ctx, view, n, color) {
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const x = (i * 89) % view.w;
    const y = (i * 53) % Math.max(1, view.h * 0.72);
    ctx.globalAlpha = 0.35 + (i % 5) * 0.12;
    ctx.fillRect(x, y, 1 + (i % 2), 1 + (i % 2));
  }
  ctx.globalAlpha = 1;
}

function rays(ctx, view, x, y, color, n) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < n; i++) {
    const ang = -1.05 + i * (2.1 / Math.max(1, n - 1));
    ctx.fillStyle = rgba(color, 0.06);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * view.w, y + Math.sin(ang) * view.h * 1.3);
    ctx.lineTo(x + Math.cos(ang + 0.07) * view.w, y + Math.sin(ang + 0.07) * view.h * 1.3);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function waves(ctx, view, age, color, rows) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  for (let row = 0; row < rows; row++) {
    const yBase = ((age * 16 + row * 72) % (view.h + 40)) - 12;
    ctx.beginPath();
    for (let x = 0; x <= view.w; x += 14) {
      const y = yBase + Math.sin(x * 0.03 + age * 1.4 + row) * 6;
      if (x) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
  }
}

function foamWaves(ctx, view, age, rows) {
  for (let row = 0; row < rows; row++) {
    const yBase = ((age * 18 + row * 70) % (view.h + 48)) - 16;
    const amp = 7 + (row % 3);
    ctx.beginPath();
    ctx.moveTo(0, yBase + 16);
    for (let x = 0; x <= view.w; x += 10) {
      ctx.lineTo(x, yBase + Math.sin(x * 0.028 + age * 1.5 + row) * amp);
    }
    ctx.lineTo(view.w, yBase + 18);
    ctx.closePath();
    ctx.fillStyle = row % 2 ? "rgba(6, 36, 56, 0.22)" : "rgba(18, 86, 118, 0.16)";
    ctx.fill();
    ctx.beginPath();
    for (let x = 0; x <= view.w; x += 10) {
      const y = yBase + Math.sin(x * 0.028 + age * 1.5 + row) * amp;
      if (x) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.strokeStyle = row % 2 ? "rgba(236, 252, 255, 0.55)" : "rgba(170, 230, 245, 0.38)";
    ctx.lineWidth = row % 2 ? 2.2 : 1.5;
    ctx.stroke();
  }
}

function rim(ctx, color) {
  ctx.strokeStyle = color || "rgba(255,255,255,0.92)";
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

function spec(ctx, x, y, rx, ry) {
  ctx.fillStyle = "rgba(255,255,255,0.42)";
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, -0.6, 0, Math.PI * 2);
  ctx.fill();
}

function landmark(ctx, view, id, age) {
  const t = age || 0;
  if (id === "pirate") {
    ctx.strokeStyle = "rgba(8, 28, 36, 0.72)";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(view.w * 0.14 + i * 8, view.h * 0.8);
      ctx.quadraticCurveTo(view.w * 0.08 + i * 12, view.h * 0.66, view.w * 0.18 + i * 10, view.h * 0.56 + Math.sin(t + i) * 5);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(8, 22, 28, 0.7)";
    ctx.beginPath();
    ctx.ellipse(view.w * 0.16, view.h * 0.8, 28, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(180, 230, 240, 0.28)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(view.w * 0.84, view.h * 0.7, 18 + i * 10, 8 + i * 4, 0.2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = "#163028";
    ctx.beginPath();
    ctx.moveTo(view.w * 0.62, view.h * 0.86);
    ctx.lineTo(view.w * 0.66, view.h * 0.74);
    ctx.lineTo(view.w * 0.7, view.h * 0.84);
    ctx.lineTo(view.w * 0.74, view.h * 0.7);
    ctx.lineTo(view.w * 0.8, view.h * 0.86);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(8, 18, 24, 0.62)";
    ctx.beginPath();
    ctx.moveTo(view.w * 0.4, view.h * 0.24);
    ctx.lineTo(view.w * 0.46, view.h * 0.2);
    ctx.lineTo(view.w * 0.56, view.h * 0.2);
    ctx.lineTo(view.w * 0.58, view.h * 0.24);
    ctx.lineTo(view.w * 0.4, view.h * 0.24);
    ctx.fill();
    ctx.fillRect(view.w * 0.455, view.h * 0.12, 3, view.h * 0.08);
    ctx.fillRect(view.w * 0.515, view.h * 0.13, 3, view.h * 0.07);
    ctx.beginPath();
    ctx.moveTo(view.w * 0.46, view.h * 0.125);
    ctx.lineTo(view.w * 0.5, view.h * 0.16);
    ctx.lineTo(view.w * 0.46, view.h * 0.195);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(view.w * 0.52, view.h * 0.135);
    ctx.lineTo(view.w * 0.555, view.h * 0.165);
    ctx.lineTo(view.w * 0.52, view.h * 0.195);
    ctx.fill();
  } else if (id === "egypt") {
    ctx.fillStyle = "rgba(74, 40, 20, 0.9)";
    ctx.beginPath();
    ctx.moveTo(view.w * 0.06, view.h * 0.78);
    ctx.lineTo(view.w * 0.22, view.h * 0.5);
    ctx.lineTo(view.w * 0.38, view.h * 0.78);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(120, 72, 32, 0.55)";
    ctx.beginPath();
    ctx.moveTo(view.w * 0.22, view.h * 0.5);
    ctx.lineTo(view.w * 0.38, view.h * 0.78);
    ctx.lineTo(view.w * 0.3, view.h * 0.78);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(74, 40, 20, 0.88)";
    ctx.beginPath();
    ctx.moveTo(view.w * 0.28, view.h * 0.78);
    ctx.lineTo(view.w * 0.4, view.h * 0.56);
    ctx.lineTo(view.w * 0.52, view.h * 0.78);
    ctx.closePath();
    ctx.fill();
  } else if (id === "manor") {
    ctx.fillStyle = "#07090e";
    ctx.fillRect(view.w * 0.62, view.h * 0.56, view.w * 0.22, view.h * 0.22);
    ctx.beginPath();
    ctx.moveTo(view.w * 0.6, view.h * 0.56);
    ctx.lineTo(view.w * 0.73, view.h * 0.42);
    ctx.lineTo(view.w * 0.86, view.h * 0.56);
    ctx.fill();
    ctx.fillRect(view.w * 0.8, view.h * 0.44, 10, 22);
    ctx.fillStyle = "#ffe7a0";
    ctx.fillRect(view.w * 0.68, view.h * 0.62, 8, 12);
    ctx.fillRect(view.w * 0.76, view.h * 0.62, 8, 12);
    glow(ctx, view.w * 0.7, view.h * 0.66, 28, "#ffe7a0", 0.35);
  } else if (id === "observatory") {
    ctx.fillStyle = "#1a2040";
    ctx.beginPath();
    ctx.arc(view.w * 0.18, view.h * 0.78, view.w * 0.11, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = "#2a3460";
    ctx.fillRect(view.w * 0.1, view.h * 0.78, view.w * 0.16, view.h * 0.08);
    ctx.strokeStyle = "rgba(180, 200, 255, 0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(view.w * 0.5, view.h * 0.42, Math.min(view.w, view.h) * 0.22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(view.w * 0.5, view.h * 0.42, Math.min(view.w, view.h) * 0.14, 0, Math.PI * 2);
    ctx.stroke();
  } else if (id === "express") {
    ctx.strokeStyle = "rgba(255, 220, 150, 0.42)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(view.w * 0.38, 0);
    ctx.lineTo(view.w * 0.32, view.h);
    ctx.moveTo(view.w * 0.62, 0);
    ctx.lineTo(view.w * 0.68, view.h);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255, 220, 150, 0.18)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const y = ((t * 40 + i * 48) % (view.h + 20)) - 10;
      ctx.beginPath();
      ctx.moveTo(view.w * 0.36, y);
      ctx.lineTo(view.w * 0.64, y);
      ctx.stroke();
    }
  } else if (id === "storm") {
    ctx.fillStyle = "rgba(12, 16, 24, 0.42)";
    ctx.beginPath();
    ctx.ellipse(view.w * 0.25, view.h * 0.18, view.w * 0.28, 46, 0, 0, Math.PI * 2);
    ctx.ellipse(view.w * 0.7, view.h * 0.28, view.w * 0.32, 52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(220, 236, 255, 0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(view.w * 0.62, view.h * 0.12);
    ctx.lineTo(view.w * 0.58, view.h * 0.22);
    ctx.lineTo(view.w * 0.64, view.h * 0.22);
    ctx.lineTo(view.w * 0.57, view.h * 0.36);
    ctx.stroke();
  } else if (id === "samurai") {
    glow(ctx, view.w * 0.72, view.h * 0.16, 86, "#fff8e0", 0.5);
    ctx.fillStyle = "#f4f0d8";
    ctx.beginPath();
    ctx.arc(view.w * 0.72, view.h * 0.16, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(12, 16, 28, 0.55)";
    ctx.fillRect(view.w * 0.18, view.h * 0.58, 8, view.h * 0.2);
    ctx.fillRect(view.w * 0.3, view.h * 0.58, 8, view.h * 0.2);
    ctx.fillRect(view.w * 0.14, view.h * 0.56, view.w * 0.2, 8);
  } else if (id === "dino") {
    ctx.fillStyle = "#3a1c12";
    ctx.beginPath();
    ctx.moveTo(view.w * 0.7, view.h * 0.62);
    ctx.lineTo(view.w * 0.8, view.h * 0.38);
    ctx.lineTo(view.w * 0.9, view.h * 0.62);
    ctx.closePath();
    ctx.fill();
    glow(ctx, view.w * 0.8, view.h * 0.4, 36, "#ff6a22", 0.45);
  } else if (id === "savanna") {
    ctx.fillStyle = "#3a2014";
    ctx.fillRect(view.w * 0.18, view.h * 0.58, 8, view.h * 0.16);
    ctx.beginPath();
    ctx.ellipse(view.w * 0.19, view.h * 0.56, 36, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === "bamboo") {
    ctx.fillStyle = "rgba(28, 70, 42, 0.55)";
    for (let i = 0; i < 9; i++) {
      const x = 18 + i * (view.w / 8);
      ctx.fillRect(x, 0, 10, view.h);
      ctx.fillStyle = "rgba(180, 220, 180, 0.25)";
      for (let y = 24; y < view.h; y += 46) ctx.fillRect(x - 2, y, 14, 4);
      ctx.fillStyle = "rgba(28, 70, 42, 0.55)";
    }
  } else if (id === "canopy") {
    ctx.fillStyle = "rgba(12, 48, 24, 0.55)";
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(40 + i * (view.w / 5), 28, 50, 22, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (id === "crystal") {
    ctx.fillStyle = "rgba(180, 160, 255, 0.28)";
    for (let i = 0; i < 5; i++) {
      const x = 40 + i * (view.w / 5);
      ctx.beginPath();
      ctx.moveTo(x, view.h * 0.82);
      ctx.lineTo(x + 10, view.h * 0.58);
      ctx.lineTo(x + 22, view.h * 0.82);
      ctx.closePath();
      ctx.fill();
    }
  } else if (id === "neon") {
    ctx.fillStyle = "rgba(8, 4, 18, 0.7)";
    for (let i = 0; i < 8; i++) {
      const h = 40 + (i % 4) * 28;
      ctx.fillRect(i * (view.w / 8), view.h - h, view.w / 10, h);
    }
    ctx.fillStyle = "rgba(46, 240, 255, 0.35)";
    for (let i = 0; i < 12; i++) ctx.fillRect(12 + i * 70, view.h - 70, 4, 8);
  } else if (id === "synth") {
    ctx.fillStyle = "#ffd27a";
    ctx.beginPath();
    ctx.arc(view.w * 0.5, view.h * 0.58, 46, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = "rgba(20, 6, 30, 0.55)";
    ctx.fillRect(view.w * 0.12, view.h * 0.5, 6, 40);
    ctx.beginPath();
    ctx.ellipse(view.w * 0.13, view.h * 0.48, 18, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === "koi") {
    ctx.fillStyle = "rgba(40, 90, 60, 0.45)";
    ctx.beginPath();
    ctx.ellipse(view.w * 0.22, view.h * 0.3, 28, 12, 0.2, 0, Math.PI * 2);
    ctx.ellipse(view.w * 0.78, view.h * 0.62, 34, 14, -0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === "firefly") {
    ctx.fillStyle = "rgba(20, 48, 28, 0.55)";
    ctx.fillRect(0, view.h * 0.82, view.w, view.h * 0.18);
  } else if (id === "abyss") {
    glow(ctx, view.w * 0.2, view.h * 0.7, 50, "#3dffe0", 0.18);
    glow(ctx, view.w * 0.8, view.h * 0.4, 40, "#7d8cff", 0.16);
  } else if (id === "alpine") {
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.beginPath();
    ctx.moveTo(view.w * 0.18, view.h * 0.5);
    ctx.lineTo(view.w * 0.28, view.h * 0.34);
    ctx.lineTo(view.w * 0.38, view.h * 0.5);
    ctx.fill();
  } else if (id === "caldera") {
    ctx.fillStyle = "#1a0a08";
    ctx.beginPath();
    ctx.moveTo(view.w * 0.62, view.h * 0.7);
    ctx.lineTo(view.w * 0.74, view.h * 0.42);
    ctx.lineTo(view.w * 0.86, view.h * 0.7);
    ctx.fill();
    glow(ctx, view.w * 0.74, view.h * 0.46, 40, "#ff6a22", 0.5);
  } else if (id === "viking") {
    ctx.fillStyle = "#1a3040";
    ctx.beginPath();
    ctx.moveTo(0, view.h * 0.5);
    ctx.lineTo(view.w * 0.18, view.h * 0.28);
    ctx.lineTo(view.w * 0.32, view.h * 0.52);
    ctx.lineTo(0, view.h * 0.62);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(view.w, view.h * 0.48);
    ctx.lineTo(view.w * 0.78, view.h * 0.26);
    ctx.lineTo(view.w * 0.66, view.h * 0.54);
    ctx.lineTo(view.w, view.h * 0.64);
    ctx.fill();
  } else if (id === "dunes") {
    glow(ctx, view.w * 0.78, view.h * 0.16, 70, "#fff1c8", 0.55);
    ctx.fillStyle = "#fff6d8";
    ctx.beginPath();
    ctx.arc(view.w * 0.78, view.h * 0.16, 22, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === "solar") {
    glow(ctx, view.w * 0.5, view.h * 0.16, view.w * 0.28, "#ffb040", 0.55);
    ctx.fillStyle = "#ffe08a";
    ctx.beginPath();
    ctx.arc(view.w * 0.5, view.h * 0.16, 34, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === "paper") {
    ctx.fillStyle = "rgba(180, 140, 90, 0.12)";
    ctx.fillRect(18, 18, view.w - 36, view.h - 36);
  } else if (id === "deco") {
    glow(ctx, view.w * 0.5, view.h * 0.18, 90, "#f0d090", 0.22);
  } else if (id === "manta" || id === "diver") {
    rays(ctx, view, view.w * 0.5, 0, "#b8f4ff", 6);
  } else if (id === "airship") {
    ctx.fillStyle = "rgba(90, 70, 50, 0.28)";
    ctx.fillRect(0, view.h * 0.78, view.w, view.h * 0.22);
  } else if (id === "aurora") {
    stars(ctx, view, 28, "#e8fbff");
    ridge(ctx, view, view.h * 0.78, "#0a2430", 16, 0.6);
  } else if (id === "biplane") {
    glow(ctx, view.w * 0.78, view.h * 0.14, 64, "#fff6d0", 0.55);
    ctx.fillStyle = "#fff8dc";
    ctx.beginPath();
    ctx.arc(view.w * 0.78, view.h * 0.14, 20, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawThemeWorld(ctx, view, id, age, reduced) {
  const t = reduced ? 0 : age;
  if (id === "pirate") {
    sky(ctx, view, [[0, "#2a9ec4"], [0.22, "#1478a0"], [0.5, "#0b4d73"], [0.78, "#08344f"], [1, "#03141f"]]);
    glow(ctx, view.w * 0.78, view.h * 0.1, view.w * 0.32, "#ffe7a8", 0.38);
    rays(ctx, view, view.w * 0.78, view.h * 0.08, "#ffe7a8", 6);
    foamWaves(ctx, view, t, 10);
    motes(ctx, view, t, "#d8f6ff", 18, true);
    landmark(ctx, view, id, t);
    return;
  }
  if (id === "diver") {
    sky(ctx, view, [[0, "#1a7a98"], [0.28, "#0a4a68"], [0.62, "#063044"], [1, "#01080e"]]);
    glow(ctx, view.w * 0.5, 0, view.h * 0.5, "#7ad7ef", 0.22);
    waves(ctx, view, t * 0.6, "rgba(140, 220, 235, 0.18)", 7);
    motes(ctx, view, t, "#c8f6ff", 22, true);
    landmark(ctx, view, id, t);
    return;
  }
  if (id === "dino") {
    sky(ctx, view, [[0, "#f0b15a"], [0.28, "#e08a3a"], [0.58, "#c46a32"], [0.82, "#6a3420"], [1, "#2a1810"]]);
    glow(ctx, view.w * 0.8, view.h * 0.16, view.w * 0.24, "#ffe2a0", 0.5);
    ridge(ctx, view, view.h * 0.62, "#3a2216", 28, 0.4);
    ridge(ctx, view, view.h * 0.74, "#24140e", 18, 1.7);
    motes(ctx, view, t, "#ffd7a0", 12, false);
    landmark(ctx, view, id, t);
    return;
  }
  if (id === "neon") {
    sky(ctx, view, [[0, "#1a0830"], [0.4, "#12061f"], [0.75, "#1a0a33"], [1, "#070312"]]);
    ctx.strokeStyle = "rgba(255, 46, 196, 0.22)";
    ctx.lineWidth = 1;
    for (let x = 0; x < view.w; x += 36) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, view.h); ctx.stroke();
    }
    for (let y = 0; y < view.h; y += 36) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(view.w, y); ctx.stroke();
    }
    glow(ctx, view.w * 0.2, view.h * 0.2, 180, "#ff2ec4", 0.28);
    glow(ctx, view.w * 0.8, view.h * 0.7, 200, "#2ef0ff", 0.22);
    motes(ctx, view, t, "#ff7ae0", 18, false);
    landmark(ctx, view, id, t);
    return;
  }
  if (id === "samurai") {
    sky(ctx, view, [[0, "#0c1428"], [0.4, "#152038"], [0.75, "#101828"], [1, "#080c16"]]);
    stars(ctx, view, 24, "#f4f0d8");
    ridge(ctx, view, view.h * 0.7, "#0b1220", 22, 0.2);
    motes(ctx, view, t, "#f7d7e4", 16, false);
    landmark(ctx, view, id, t);
    return;
  }
  if (id === "synth") {
    sky(ctx, view, [[0, "#2a1050"], [0.32, "#6a1d6e"], [0.58, "#f07848"], [0.78, "#c44a38"], [1, "#1a0830"]]);
    glow(ctx, view.w * 0.5, view.h * 0.62, view.w * 0.32, "#ffd27a", 0.55);
    ctx.strokeStyle = "rgba(255, 90, 200, 0.4)";
    for (let i = 0; i < 12; i++) {
      const y = view.h * 0.62 + i * 16;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(view.w, y); ctx.stroke();
    }
    landmark(ctx, view, id, t);
    return;
  }
  if (id === "aurora") {
    sky(ctx, view, [[0, "#04101c"], [0.4, "#072033"], [0.75, "#051820"], [1, "#031018"]]);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 4; i++) {
      ctx.strokeStyle = i % 2 ? "rgba(120, 255, 210, 0.34)" : "rgba(120, 170, 255, 0.26)";
      ctx.lineWidth = 20;
      ctx.beginPath();
      for (let x = 0; x <= view.w; x += 12) {
        const y = view.h * (0.18 + i * 0.07) + Math.sin(x * 0.01 + t * 0.6 + i) * 24;
        if (x) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
    motes(ctx, view, t, "#e8fbff", 22, false);
    landmark(ctx, view, id, t);
    return;
  }
  if (id === "caldera") {
    sky(ctx, view, [[0, "#3a1010"], [0.35, "#5a180e"], [0.7, "#2a0c0c"], [1, "#140806"]]);
    glow(ctx, view.w * 0.5, view.h * 0.82, view.w * 0.45, "#ff6a22", 0.42);
    ridge(ctx, view, view.h * 0.68, "#1a0a08", 26, 0.8);
    motes(ctx, view, t, "#ffb060", 18, true);
    landmark(ctx, view, id, t);
    return;
  }
  if (id === "alpine") {
    sky(ctx, view, [[0, "#6eb4e4"], [0.28, "#8ec8f0"], [0.55, "#d7eefc"], [1, "#f4fbff"]]);
    ridge(ctx, view, view.h * 0.48, "#d9e7f2", 40, 0.3);
    ridge(ctx, view, view.h * 0.62, "#b7c9d8", 28, 1.4);
    ridge(ctx, view, view.h * 0.78, "#8aa0b4", 16, 2.2);
    motes(ctx, view, t, "#ffffff", 16, false);
    landmark(ctx, view, id, t);
    return;
  }
  if (id === "dunes") {
    sky(ctx, view, [[0, "#f6d08a"], [0.28, "#f2c27a"], [0.58, "#e39a52"], [1, "#b86a32"]]);
    ridge(ctx, view, view.h * 0.58, "#d48945", 22, 0.5);
    ridge(ctx, view, view.h * 0.74, "#b86a32", 16, 1.8);
    motes(ctx, view, t, "#ffe7b0", 10, false);
    landmark(ctx, view, id, t);
    return;
  }
  if (id === "biplane") {
    sky(ctx, view, [[0, "#3a90d4"], [0.4, "#4aa0e0"], [0.7, "#b9def8"], [1, "#eef7ff"]]);
    for (let i = 0; i < 6; i++) {
      const x = ((i * 180 + t * 12) % (view.w + 120)) - 60;
      glow(ctx, x, 70 + i * 36, 52, "#ffffff", 0.4);
    }
    landmark(ctx, view, id, t);
    return;
  }
  if (id === "manta") {
    sky(ctx, view, [[0, "#2ec0d4"], [0.3, "#1aa0b8"], [0.65, "#0d6f86"], [1, "#043844"]]);
    glow(ctx, view.w * 0.3, view.h * 0.2, 160, "#9ff6ff", 0.24);
    waves(ctx, view, t, "rgba(200, 255, 250, 0.22)", 7);
    motes(ctx, view, t, "#e7fffb", 16, true);
    landmark(ctx, view, id, t);
    return;
  }
  if (id === "airship") {
    sky(ctx, view, [[0, "#7a8eaa"], [0.35, "#c4b49a"], [0.7, "#a89078"], [1, "#6a5644"]]);
    glow(ctx, view.w * 0.7, view.h * 0.18, 90, "#ffe2b0", 0.4);
    for (let i = 0; i < 5; i++) glow(ctx, ((i * 200 + t * 10) % (view.w + 80)) - 40, 90 + i * 40, 56, "#f4efe6", 0.32);
    landmark(ctx, view, id, t);
    return;
  }
  if (id === "egypt") {
    sky(ctx, view, [[0, "#120e28"], [0.28, "#1a1430"], [0.55, "#3a2450"], [0.78, "#c47a3a"], [1, "#6a3a1c"]]);
    glow(ctx, view.w * 0.78, view.h * 0.18, 80, "#ffe7a0", 0.55);
    stars(ctx, view, 20, "#ffe7a0");
    ridge(ctx, view, view.h * 0.72, "#4a2814", 10, 0.1);
    landmark(ctx, view, id, t);
    return;
  }
  if (id === "viking") {
    sky(ctx, view, [[0, "#9ab4c8"], [0.3, "#8aa4b8"], [0.6, "#4d6d82"], [1, "#1c3344"]]);
    waves(ctx, view, t, "rgba(210, 230, 240, 0.28)", 7);
    landmark(ctx, view, id, t);
    return;
  }
  if (id === "koi") {
    sky(ctx, view, [[0, "#1e4a3a"], [0.4, "#16382c"], [0.75, "#1e4a3a"], [1, "#0e2820"]]);
    waves(ctx, view, t * 0.5, "rgba(180, 230, 200, 0.2)", 8);
    glow(ctx, view.w * 0.5, view.h * 0.4, 180, "#d8ffe8", 0.12);
    landmark(ctx, view, id, t);
    return;
  }
  if (id === "firefly") {
    sky(ctx, view, [[0, "#102018"], [0.4, "#0c1a14"], [0.75, "#143024"], [1, "#08140e"]]);
    glow(ctx, view.w * 0.5, view.h * 0.7, 200, "#d8ff8a", 0.12);
    motes(ctx, view, t, "#f4ff9a", 28, false);
    landmark(ctx, view, id, t);
    return;
  }
  if (id === "crystal") {
    sky(ctx, view, [[0, "#221440"], [0.4, "#1a1030"], [0.75, "#241848"], [1, "#0c0818"]]);
    glow(ctx, view.w * 0.3, view.h * 0.3, 160, "#b48cff", 0.26);
    glow(ctx, view.w * 0.75, view.h * 0.65, 180, "#7af0ff", 0.2);
    motes(ctx, view, t, "#efe6ff", 18, false);
    landmark(ctx, view, id, t);
    return;
  }
  if (id === "abyss") {
    sky(ctx, view, [[0, "#041018"], [0.4, "#02060c"], [0.75, "#041018"], [1, "#010308"]]);
    glow(ctx, view.w * 0.4, view.h * 0.5, 180, "#3dffe0", 0.14);
    motes(ctx, view, t, "#7dffe8", 28, true);
    landmark(ctx, view, id, t);
    return;
  }
  if (id === "bamboo") {
    sky(ctx, view, [[0, "#e4f0e6"], [0.4, "#d5e4d8"], [0.75, "#b7cbb8"], [1, "#8aa090"]]);
    glow(ctx, view.w * 0.5, view.h * 0.3, 160, "#ffffff", 0.18);
    motes(ctx, view, t, "#f4fff6", 12, false);
    landmark(ctx, view, id, t);
    return;
  }
  if (id === "storm") {
    sky(ctx, view, [[0, "#141c28"], [0.4, "#1a2230"], [0.75, "#2c3848"], [1, "#121820"]]);
    glow(ctx, view.w * 0.6, view.h * 0.25, 140, "#dce8ff", 0.16);
    motes(ctx, view, t * 2, "rgba(220,230,245,0.75)", 32, false);
    landmark(ctx, view, id, t);
    return;
  }
  if (id === "observatory") {
    sky(ctx, view, [[0, "#0a0c1c"], [0.4, "#070814"], [0.75, "#101428"], [1, "#06070e"]]);
    stars(ctx, view, 40, "#ffffff");
    glow(ctx, view.w * 0.5, view.h * 0.35, view.w * 0.42, "#8aa0ff", 0.16);
    motes(ctx, view, t, "#ffffff", 24, false);
    landmark(ctx, view, id, t);
    return;
  }
  if (id === "deco") {
    sky(ctx, view, [[0, "#1a140e"], [0.4, "#120e0a"], [0.75, "#1c1610"], [1, "#0a0806"]]);
    ctx.strokeStyle = "rgba(232, 196, 120, 0.28)";
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 8; i++) {
      ctx.strokeRect(20 + i * 8, 20 + i * 8, view.w - 40 - i * 16, view.h - 40 - i * 16);
    }
    landmark(ctx, view, id, t);
    return;
  }
  if (id === "canopy") {
    sky(ctx, view, [[0, "#2a6a38"], [0.35, "#1c4a28"], [0.7, "#143820"], [1, "#0c2414"]]);
    glow(ctx, view.w * 0.5, 0, view.h * 0.45, "#d8ffb0", 0.16);
    ridge(ctx, view, view.h * 0.2, "rgba(20, 70, 36, 0.55)", 20, 0.4);
    motes(ctx, view, t, "#e8ffd0", 14, false);
    landmark(ctx, view, id, t);
    return;
  }
  if (id === "solar") {
    sky(ctx, view, [[0, "#5a140c"], [0.3, "#3a0c08"], [0.65, "#8a220c"], [1, "#2a0806"]]);
    rays(ctx, view, view.w * 0.5, view.h * 0.16, "#ffb040", 8);
    motes(ctx, view, t, "#ffe0a0", 18, true);
    landmark(ctx, view, id, t);
    return;
  }
  if (id === "manor") {
    sky(ctx, view, [[0, "#121824"], [0.4, "#0c1018"], [0.75, "#161c28"], [1, "#080a10"]]);
    glow(ctx, view.w * 0.7, view.h * 0.16, 80, "#d8e4ff", 0.34);
    ctx.fillStyle = "#e8eefc";
    ctx.beginPath();
    ctx.arc(view.w * 0.7, view.h * 0.16, 18, 0, Math.PI * 2);
    ctx.fill();
    ridge(ctx, view, view.h * 0.72, "#0a0c12", 8, 0.2);
    motes(ctx, view, t, "#c8d4f0", 12, false);
    landmark(ctx, view, id, t);
    return;
  }
  if (id === "paper") {
    sky(ctx, view, [[0, "#fbf6ec"], [0.4, "#f7f1e4"], [0.75, "#efe4d0"], [1, "#e2d3b8"]]);
    ctx.strokeStyle = "rgba(120, 90, 60, 0.14)";
    for (let y = 28; y < view.h; y += 28) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(view.w, y); ctx.stroke();
    }
    landmark(ctx, view, id, t);
    return;
  }
  if (id === "savanna") {
    sky(ctx, view, [[0, "#f4b45a"], [0.28, "#f0a050"], [0.55, "#d47838"], [0.8, "#8a3e22"], [1, "#3a2014"]]);
    glow(ctx, view.w * 0.78, view.h * 0.2, 90, "#ffe0a0", 0.5);
    ridge(ctx, view, view.h * 0.7, "#5a3018", 14, 0.3);
    landmark(ctx, view, id, t);
    return;
  }
  sky(ctx, view, [[0, "#10182c"], [0.4, "#0a1020"], [0.75, "#141c30"], [1, "#080c16"]]);
  stars(ctx, view, 26, "#ffe7b0");
  ctx.fillStyle = "rgba(255, 210, 120, 0.1)";
  ctx.fillRect(0, view.h * 0.62, view.w, 10);
  motes(ctx, view, t, "#ffe7b0", 14, false);
  landmark(ctx, view, id, t);
}

function craftBase(ctx, ship, invuln) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.bank);
  if (invuln > 0 && Math.floor(invuln * 14) % 2 === 0) ctx.globalAlpha = 0.35;
}

export function drawThemeCraft(ctx, ship, id, invuln, age, reduced) {
  const s = ship.size * 1.38;
  craftBase(ctx, ship, invuln);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  if (id === "pirate") {
    ctx.fillStyle = "rgba(210, 245, 255, 0.4)";
    ctx.beginPath();
    ctx.ellipse(0, s * 1.22, s * 1.05, s * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-s * 0.7, s * 1.05);
    ctx.quadraticCurveTo(0, s * 1.35, s * 0.7, s * 1.05);
    ctx.stroke();
    const hull = ctx.createLinearGradient(0, -s, 0, s);
    hull.addColorStop(0, "#f0c888");
    hull.addColorStop(0.45, "#c4843a");
    hull.addColorStop(1, "#5a2c14");
    ctx.fillStyle = hull;
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.48);
    ctx.lineTo(s * 0.38, -s * 0.95);
    ctx.lineTo(s * 0.62, s * 0.35);
    ctx.lineTo(s * 0.34, s * 1.08);
    ctx.lineTo(-s * 0.34, s * 1.08);
    ctx.lineTo(-s * 0.62, s * 0.35);
    ctx.lineTo(-s * 0.38, -s * 0.95);
    ctx.closePath();
    ctx.fill();
    rim(ctx, "#ffe7b0");
    ctx.fillStyle = "#8a4520";
    ctx.fillRect(-s * 0.34, -s * 0.15, s * 0.68, s * 0.72);
    ctx.strokeStyle = "rgba(255, 220, 160, 0.45)";
    ctx.lineWidth = 1;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(-s * 0.3, -s * 0.05 + i * s * 0.16);
      ctx.lineTo(s * 0.3, -s * 0.05 + i * s * 0.16);
      ctx.stroke();
    }
    ctx.strokeStyle = "#3a2414";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.15);
    ctx.lineTo(0, s * 0.35);
    ctx.stroke();
    const billow = reduced ? 0.05 : Math.sin(age * 5) * 0.08;
    ctx.fillStyle = "#fff8ec";
    ctx.beginPath();
    ctx.moveTo(s * 0.04, -s * 1.12);
    ctx.quadraticCurveTo(s * (0.95 + billow), -s * 0.55, s * 0.82, s * 0.05);
    ctx.lineTo(s * 0.06, s * 0.18);
    ctx.closePath();
    ctx.fill();
    rim(ctx, "#d8c49a");
    ctx.fillStyle = "#f4efe4";
    ctx.beginPath();
    ctx.moveTo(-s * 0.04, -s * 0.82);
    ctx.quadraticCurveTo(-s * 0.78, -s * 0.35, -s * 0.62, s * 0.12);
    ctx.lineTo(-s * 0.04, s * 0.2);
    ctx.closePath();
    ctx.fill();
    glow(ctx, s * 0.34, s * 0.22, s * 0.62, "#ffcc66", 0.8);
    ctx.fillStyle = "#ffd27a";
    ctx.beginPath();
    ctx.arc(s * 0.34, s * 0.2, s * 0.11, 0, Math.PI * 2);
    ctx.fill();
    spec(ctx, s * 0.3, s * 0.16, s * 0.04, s * 0.025);
    ctx.fillStyle = "#c0392b";
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.32);
    ctx.lineTo(s * 0.42, -s * 1.12);
    ctx.lineTo(0, -s * 0.96);
    ctx.fill();
  } else if (id === "diver") {
    glow(ctx, 0, s * 0.2, s * 1.2, "#9aeeff", 0.28);
    ctx.fillStyle = "#0e3a58";
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.12, s * 0.4, s * 0.82, 0, 0, Math.PI * 2);
    ctx.fill();
    rim(ctx, "#9fe8ff");
    ctx.fillStyle = "#1a6288";
    ctx.fillRect(-s * 0.18, -s * 0.7, s * 0.36, s * 0.28);
    ctx.fillStyle = "#f6d7ae";
    ctx.beginPath();
    ctx.arc(0, s * 0.64, s * 0.36, 0, Math.PI * 2);
    ctx.fill();
    rim(ctx, "#ffffff");
    ctx.fillStyle = "#071820";
    ctx.fillRect(-s * 0.24, s * 0.54, s * 0.48, s * 0.18);
    spec(ctx, -s * 0.08, s * 0.58, s * 0.08, s * 0.04);
    ctx.fillStyle = "#1a6288";
    ctx.beginPath();
    ctx.moveTo(-s * 0.1, s * 0.94);
    ctx.quadraticCurveTo(-s * 0.75, s * 1.22, -s * 0.22, s * 1.48);
    ctx.quadraticCurveTo(0, s * 1.12, -s * 0.1, s * 0.94);
    ctx.moveTo(s * 0.1, s * 0.94);
    ctx.quadraticCurveTo(s * 0.75, s * 1.22, s * 0.22, s * 1.48);
    ctx.quadraticCurveTo(0, s * 1.12, s * 0.1, s * 0.94);
    ctx.fill();
    rim(ctx, "#d8f6ff");
  } else if (id === "dino") {
    ctx.fillStyle = "#1f5a28";
    ctx.beginPath();
    ctx.moveTo(-s * 0.05, s * 0.15);
    ctx.quadraticCurveTo(-s * 1.55, 0, -s * 1.28, s * 0.78);
    ctx.quadraticCurveTo(-s * 0.5, s * 0.42, -s * 0.05, s * 0.32);
    ctx.fill();
    ctx.fillStyle = "#3f9a3c";
    ctx.beginPath();
    ctx.ellipse(0, s * 0.05, s * 0.42, s * 0.62, 0.1, 0, Math.PI * 2);
    ctx.fill();
    rim(ctx, "#d8ffb0");
    ctx.fillStyle = "#f0e2b0";
    ctx.beginPath();
    ctx.ellipse(s * 0.05, s * 0.14, s * 0.16, s * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#3f9a3c";
    ctx.beginPath();
    ctx.moveTo(-s * 0.02, -s * 0.3);
    ctx.quadraticCurveTo(s * 0.2, -s * 0.9, s * 0.82, -s * 1.0);
    ctx.quadraticCurveTo(s * 1.0, -s * 0.64, s * 0.52, -s * 0.4);
    ctx.quadraticCurveTo(s * 0.12, -s * 0.22, -s * 0.02, -s * 0.3);
    ctx.fill();
    rim(ctx, "#d8ffb0");
    ctx.fillStyle = "#fff8e8";
    ctx.fillRect(s * 0.5, -s * 0.72, s * 0.08, s * 0.14);
    ctx.fillRect(s * 0.64, -s * 0.68, s * 0.08, s * 0.12);
    ctx.fillStyle = "#111";
    ctx.beginPath();
    ctx.arc(s * 0.34, -s * 0.72, s * 0.07, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#2a702c";
    ctx.fillRect(-s * 0.18, s * 0.48, s * 0.16, s * 0.52);
    ctx.fillRect(s * 0.06, s * 0.5, s * 0.16, s * 0.5);
    ctx.fillRect(s * 0.2, -s * 0.02, s * 0.26, s * 0.1);
  } else if (id === "manta") {
    ctx.fillStyle = "#0e6d84";
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.9);
    ctx.quadraticCurveTo(s * 1.55, -s * 0.05, s * 1.28, s * 0.38);
    ctx.quadraticCurveTo(s * 0.35, s * 0.16, 0, s * 0.48);
    ctx.quadraticCurveTo(-s * 0.35, s * 0.16, -s * 1.28, s * 0.38);
    ctx.quadraticCurveTo(-s * 1.55, -s * 0.05, 0, -s * 0.9);
    ctx.fill();
    rim(ctx, "#d8fbff");
    ctx.fillStyle = "#7ef0ff";
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.15, s * 0.24, s * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#083848";
    ctx.beginPath();
    ctx.arc(-s * 0.35, -s * 0.05, s * 0.08, 0, Math.PI * 2);
    ctx.arc(s * 0.35, -s * 0.05, s * 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#d8fbff";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.42);
    ctx.quadraticCurveTo(s * 0.1, s * 1.0, 0, s * 1.32);
    ctx.stroke();
  } else if (id === "koi") {
    ctx.fillStyle = "#fff8ee";
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.05, s * 0.34, s * 0.82, 0, 0, Math.PI * 2);
    ctx.fill();
    rim(ctx, "#ffffff");
    ctx.fillStyle = "#e24b3a";
    ctx.beginPath();
    ctx.ellipse(-s * 0.08, -s * 0.25, s * 0.18, s * 0.24, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f0c14a";
    ctx.beginPath();
    ctx.ellipse(s * 0.1, s * 0.05, s * 0.13, s * 0.17, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff8ee";
    ctx.beginPath();
    ctx.moveTo(0, s * 0.62);
    ctx.quadraticCurveTo(s * 0.5, s * 1.1, s * 0.1, s * 1.28);
    ctx.quadraticCurveTo(0, s * 0.95, -s * 0.1, s * 1.28);
    ctx.quadraticCurveTo(-s * 0.5, s * 1.1, 0, s * 0.62);
    ctx.fill();
    rim(ctx, "#ffffff");
    ctx.fillStyle = "#111";
    ctx.beginPath();
    ctx.arc(s * 0.1, -s * 0.58, s * 0.055, 0, Math.PI * 2);
    ctx.fill();
    spec(ctx, -s * 0.08, -s * 0.35, s * 0.08, s * 0.04);
  } else if (id === "firefly") {
    glow(ctx, 0, s * 0.38, s * 1.05, "#f4ff9a", 0.65);
    ctx.fillStyle = "rgba(244, 255, 176, 0.88)";
    ctx.beginPath();
    ctx.ellipse(-s * 0.5, -s * 0.05, s * 0.48, s * 0.24, -0.5, 0, Math.PI * 2);
    ctx.ellipse(s * 0.5, -s * 0.05, s * 0.48, s * 0.24, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.7)";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = "#d8ff7a";
    ctx.beginPath();
    ctx.ellipse(0, s * 0.15, s * 0.24, s * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
    rim(ctx, "#ffffff");
    ctx.fillStyle = "#1a2410";
    ctx.beginPath();
    ctx.arc(0, -s * 0.42, s * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f4ff9a";
    ctx.beginPath();
    ctx.ellipse(0, s * 0.42, s * 0.12, s * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === "bamboo") {
    ctx.fillStyle = "#2f6a3a";
    ctx.beginPath();
    ctx.moveTo(-s * 0.08, 0);
    ctx.quadraticCurveTo(-s * 1.45, -s * 0.45, -s * 1.25, s * 0.2);
    ctx.quadraticCurveTo(-s * 0.4, s * 0.02, -s * 0.08, s * 0.12);
    ctx.moveTo(s * 0.08, 0);
    ctx.quadraticCurveTo(s * 1.45, -s * 0.45, s * 1.25, s * 0.2);
    ctx.quadraticCurveTo(s * 0.4, s * 0.02, s * 0.08, s * 0.12);
    ctx.fill();
    rim(ctx, "#ffffff");
    ctx.fillStyle = "#f7fff8";
    ctx.beginPath();
    ctx.ellipse(0, s * 0.08, s * 0.2, s * 0.58, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.55, s * 0.14, s * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    rim(ctx, "#d8ffe8");
    ctx.fillStyle = "#d8a040";
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.7);
    ctx.lineTo(s * 0.38, -s * 0.62);
    ctx.lineTo(0, -s * 0.5);
    ctx.fill();
    ctx.fillStyle = "#111";
    ctx.beginPath();
    ctx.arc(s * 0.05, -s * 0.62, s * 0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#2f6a3a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-s * 0.08, s * 0.55);
    ctx.lineTo(-s * 0.12, s * 1.15);
    ctx.moveTo(s * 0.08, s * 0.55);
    ctx.lineTo(s * 0.12, s * 1.15);
    ctx.stroke();
  } else if (id === "canopy") {
    ctx.fillStyle = "#c45a28";
    ctx.beginPath();
    ctx.moveTo(-s * 0.1, 0);
    ctx.quadraticCurveTo(-s * 1.35, -s * 0.3, -s * 1.15, s * 0.28);
    ctx.quadraticCurveTo(-s * 0.4, s * 0.08, -s * 0.1, s * 0.16);
    ctx.moveTo(s * 0.1, 0);
    ctx.quadraticCurveTo(s * 1.35, -s * 0.3, s * 1.15, s * 0.28);
    ctx.quadraticCurveTo(s * 0.4, s * 0.08, s * 0.1, s * 0.16);
    ctx.fill();
    rim(ctx, "#ffe7b0");
    ctx.fillStyle = "#f0c14a";
    ctx.beginPath();
    ctx.ellipse(0, s * 0.05, s * 0.24, s * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
    rim(ctx, "#ffffff");
    ctx.fillStyle = "#1a3a18";
    ctx.beginPath();
    ctx.arc(0, -s * 0.58, s * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e24b3a";
    ctx.beginPath();
    ctx.moveTo(s * 0.08, -s * 0.62);
    ctx.lineTo(s * 0.85, -s * 0.5);
    ctx.lineTo(s * 0.1, -s * 0.38);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#f0c14a";
    ctx.beginPath();
    ctx.arc(s * 0.06, -s * 0.62, s * 0.045, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === "savanna") {
    ctx.fillStyle = "#8a4a22";
    ctx.beginPath();
    ctx.moveTo(-s * 0.12, -s * 0.05);
    ctx.quadraticCurveTo(-s * 1.5, -s * 0.55, -s * 1.2, s * 0.15);
    ctx.lineTo(-s * 0.12, s * 0.18);
    ctx.moveTo(s * 0.12, -s * 0.05);
    ctx.quadraticCurveTo(s * 1.5, -s * 0.55, s * 1.2, s * 0.15);
    ctx.lineTo(s * 0.12, s * 0.18);
    ctx.fill();
    rim(ctx, "#ffe7b0");
    ctx.fillStyle = "#f2d2a0";
    ctx.beginPath();
    ctx.ellipse(0, s * 0.08, s * 0.26, s * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    rim(ctx, "#ffffff");
    ctx.fillStyle = "#f2d2a0";
    ctx.beginPath();
    ctx.arc(0, -s * 0.55, s * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#d8a040";
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.55);
    ctx.lineTo(s * 0.36, -s * 0.48);
    ctx.lineTo(0, -s * 0.38);
    ctx.fill();
    ctx.fillStyle = "#111";
    ctx.beginPath();
    ctx.arc(s * 0.07, -s * 0.6, s * 0.045, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#8a4a22";
    ctx.beginPath();
    ctx.moveTo(0, s * 0.5);
    ctx.lineTo(s * 0.28, s * 1.1);
    ctx.lineTo(-s * 0.28, s * 1.1);
    ctx.closePath();
    ctx.fill();
  } else if (id === "paper") {
    ctx.fillStyle = "#fffdf8";
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.2);
    ctx.lineTo(s * 1.0, s * 0.62);
    ctx.lineTo(0, s * 0.14);
    ctx.lineTo(-s * 1.0, s * 0.62);
    ctx.closePath();
    ctx.fill();
    rim(ctx, "#5a4636");
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.2);
    ctx.lineTo(0, s * 0.14);
    ctx.stroke();
    ctx.fillStyle = "rgba(90, 70, 54, 0.2)";
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.2);
    ctx.lineTo(s * 1.0, s * 0.62);
    ctx.lineTo(0, s * 0.14);
    ctx.fill();
    ctx.strokeStyle = "rgba(90, 70, 54, 0.45)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-s * 0.55, s * 0.28);
    ctx.lineTo(0, -s * 0.35);
    ctx.lineTo(s * 0.55, s * 0.28);
    ctx.stroke();
  } else if (id === "biplane") {
    ctx.fillStyle = "#c0392b";
    ctx.fillRect(-s * 1.25, -s * 0.22, s * 2.5, s * 0.16);
    ctx.fillRect(-s * 1.15, s * 0.14, s * 2.3, s * 0.14);
    ctx.fillStyle = "#f4efe2";
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.3, s * 1.0, 0, 0, Math.PI * 2);
    ctx.fill();
    rim(ctx, "#ffffff");
    ctx.fillStyle = "#1a1a1a";
    ctx.beginPath();
    ctx.arc(0, -s * 0.58, s * 0.13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#d8d0c0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-s * 0.28, -s * 0.95);
    ctx.lineTo(s * 0.28, -s * 0.95);
    ctx.stroke();
    glow(ctx, 0, s * 0.9, s * 0.55, "#ffe08a", 0.5);
  } else if (id === "storm") {
    ctx.fillStyle = "#8eb4e8";
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.2);
    ctx.lineTo(s * 1.15, s * 0.15);
    ctx.lineTo(s * 0.35, s * 0.35);
    ctx.lineTo(s * 0.55, s * 0.85);
    ctx.lineTo(-s * 0.55, s * 0.85);
    ctx.lineTo(-s * 0.35, s * 0.35);
    ctx.lineTo(-s * 1.15, s * 0.15);
    ctx.closePath();
    ctx.fill();
    rim(ctx, "#ffffff");
    ctx.fillStyle = "#dce8ff";
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.15, s * 0.22, s * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1a2430";
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.45, s * 0.12, s * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
    glow(ctx, 0, s * 0.95, s * 0.5, "#9ec8ff", 0.5);
  } else if (id === "airship") {
    ctx.fillStyle = "#e8d3a8";
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.2, s * 0.62, s * 1.05, 0, 0, Math.PI * 2);
    ctx.fill();
    rim(ctx, "#ffffff");
    ctx.fillStyle = "#c4a070";
    ctx.beginPath();
    ctx.moveTo(-s * 0.55, s * 0.55);
    ctx.lineTo(-s * 0.95, s * 0.85);
    ctx.lineTo(-s * 0.35, s * 0.7);
    ctx.moveTo(s * 0.55, s * 0.55);
    ctx.lineTo(s * 0.95, s * 0.85);
    ctx.lineTo(s * 0.35, s * 0.7);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-s * 0.18, -s * 1.15);
    ctx.lineTo(0, -s * 1.4);
    ctx.lineTo(s * 0.18, -s * 1.15);
    ctx.fill();
    ctx.fillStyle = "#6a4a28";
    ctx.fillRect(-s * 0.24, s * 0.2, s * 0.48, s * 0.46);
    rim(ctx, "#ffe7b0");
    ctx.fillStyle = "#ffe08a";
    ctx.fillRect(-s * 0.14, s * 0.28, s * 0.1, s * 0.12);
    ctx.fillRect(s * 0.04, s * 0.28, s * 0.1, s * 0.12);
    glow(ctx, 0, -s * 0.75, s * 0.5, "#ffe7b0", 0.4);
  } else if (id === "abyss") {
    glow(ctx, 0, 0, s * 1.3, "#7dffe8", 0.28);
    ctx.fillStyle = "#0c3a42";
    ctx.beginPath();
    ctx.ellipse(0, s * 0.05, s * 0.42, s * 0.95, 0, 0, Math.PI * 2);
    ctx.fill();
    rim(ctx, "#7dffe8");
    ctx.fillStyle = "#145860";
    ctx.fillRect(-s * 0.16, -s * 0.85, s * 0.32, s * 0.28);
    ctx.fillStyle = "#7dffe8";
    ctx.beginPath();
    ctx.arc(0, -s * 0.15, s * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffe08a";
    ctx.beginPath();
    ctx.arc(-s * 0.18, s * 0.35, s * 0.07, 0, Math.PI * 2);
    ctx.arc(s * 0.18, s * 0.35, s * 0.07, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#7dffe8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.85);
    ctx.lineTo(0, -s * 1.2);
    ctx.stroke();
  } else if (id === "express") {
    ctx.fillStyle = "#d8c48a";
    ctx.fillRect(-s * 0.46, -s * 0.7, s * 0.92, s * 1.5);
    rim(ctx, "#fff6d0");
    ctx.fillStyle = "#8a1e1e";
    ctx.fillRect(-s * 0.46, -s * 0.7, s * 0.92, s * 0.3);
    ctx.fillStyle = "#f0e2b0";
    ctx.fillRect(-s * 0.3, -s * 1.18, s * 0.6, s * 0.5);
    rim(ctx, "#fff6d0");
    ctx.fillStyle = "#1a140c";
    ctx.fillRect(-s * 0.16, -s * 0.95, s * 0.12, s * 0.16);
    ctx.fillRect(s * 0.04, -s * 0.95, s * 0.12, s * 0.16);
    ctx.fillStyle = "#111";
    ctx.beginPath();
    ctx.arc(-s * 0.28, s * 0.55, s * 0.16, 0, Math.PI * 2);
    ctx.arc(s * 0.28, s * 0.55, s * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#c8b48a";
    ctx.beginPath();
    ctx.arc(-s * 0.28, s * 0.55, s * 0.07, 0, Math.PI * 2);
    ctx.arc(s * 0.28, s * 0.55, s * 0.07, 0, Math.PI * 2);
    ctx.fill();
    glow(ctx, 0, -s * 1.2, s * 0.45, "#ffe7b0", 0.5);
    ctx.fillStyle = "rgba(220,220,230,0.45)";
    ctx.beginPath();
    ctx.arc(s * 0.1, -s * 1.35, s * 0.16, 0, Math.PI * 2);
    ctx.arc(s * 0.22, -s * 1.5, s * 0.12, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === "synth" || id === "neon") {
    ctx.fillStyle = id === "neon" ? "#142038" : "#2a1050";
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.12);
    ctx.lineTo(s * 0.58, -s * 0.22);
    ctx.lineTo(s * 0.74, s * 0.74);
    ctx.lineTo(-s * 0.74, s * 0.74);
    ctx.lineTo(-s * 0.58, -s * 0.22);
    ctx.closePath();
    ctx.fill();
    rim(ctx, id === "neon" ? "#2ef0ff" : "#ff4fd8");
    ctx.fillStyle = id === "neon" ? "#ff2ec4" : "#ffe08a";
    ctx.fillRect(-s * 0.3, -s * 0.18, s * 0.6, s * 0.24);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-s * 0.46, s * 0.44, s * 0.18, s * 0.1);
    ctx.fillRect(s * 0.28, s * 0.44, s * 0.18, s * 0.1);
    ctx.fillStyle = "#111";
    ctx.beginPath();
    ctx.arc(-s * 0.42, s * 0.72, s * 0.12, 0, Math.PI * 2);
    ctx.arc(s * 0.42, s * 0.72, s * 0.12, 0, Math.PI * 2);
    ctx.fill();
    glow(ctx, 0, s * 0.85, s * 0.65, id === "neon" ? "#2ef0ff" : "#ff4fd8", 0.45);
  } else if (id === "samurai") {
    ctx.fillStyle = "#1a2238";
    ctx.beginPath();
    ctx.ellipse(0, s * 0.18, s * 0.34, s * 0.58, 0, 0, Math.PI * 2);
    ctx.fill();
    rim(ctx, "#f4f0d8");
    ctx.fillStyle = "#d8dde8";
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.12);
    ctx.lineTo(s * 0.75, -s * 0.12);
    ctx.lineTo(-s * 0.75, -s * 0.12);
    ctx.closePath();
    ctx.fill();
    rim(ctx, "#f4f0d8");
    ctx.fillStyle = "#f0d2b0";
    ctx.beginPath();
    ctx.arc(0, -s * 0.22, s * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#f4f0d8";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(s * 0.15, -s * 0.05);
    ctx.lineTo(s * 0.9, s * 0.9);
    ctx.stroke();
    ctx.fillStyle = "#8b1e2d";
    ctx.fillRect(-s * 0.3, s * 0.08, s * 0.6, s * 0.12);
  } else if (id === "alpine") {
    ctx.strokeStyle = "#f4fbff";
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-s * 0.28, s * 0.95);
    ctx.lineTo(-s * 0.08, s * 0.55);
    ctx.moveTo(s * 0.28, s * 0.95);
    ctx.lineTo(s * 0.08, s * 0.55);
    ctx.stroke();
    ctx.fillStyle = "#1d3f66";
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.3, s * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    rim(ctx, "#ffffff");
    ctx.strokeStyle = "#f4fbff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-s * 0.58, s * 0.55);
    ctx.lineTo(s * 0.12, -s * 0.15);
    ctx.moveTo(s * 0.58, s * 0.55);
    ctx.lineTo(-s * 0.12, -s * 0.15);
    ctx.stroke();
    ctx.fillStyle = "#e24b3a";
    ctx.beginPath();
    ctx.arc(0, -s * 0.58, s * 0.2, 0, Math.PI * 2);
    ctx.fill();
    rim(ctx, "#ffffff");
  } else if (id === "viking") {
    ctx.fillStyle = "#5a3a22";
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.48);
    ctx.lineTo(s * 0.4, -s * 0.9);
    ctx.lineTo(s * 0.58, s * 0.4);
    ctx.lineTo(s * 0.32, s * 1.05);
    ctx.lineTo(-s * 0.32, s * 1.05);
    ctx.lineTo(-s * 0.58, s * 0.4);
    ctx.lineTo(-s * 0.4, -s * 0.9);
    ctx.closePath();
    ctx.fill();
    rim(ctx, "#ffe7b0");
    ctx.fillStyle = "#c0392b";
    ctx.fillRect(-s * 0.3, -s * 0.15, s * 0.6, s * 0.2);
    ctx.fillStyle = "#f7f1e4";
    ctx.fillRect(-s * 0.3, s * 0.05, s * 0.6, s * 0.2);
    ctx.fillStyle = "#d8c4a0";
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.48);
    ctx.quadraticCurveTo(s * 0.32, -s * 1.72, s * 0.08, -s * 1.22);
    ctx.fill();
    ctx.fillStyle = "#f7f1e4";
    ctx.beginPath();
    ctx.moveTo(s * 0.04, -s * 0.95);
    ctx.lineTo(s * 0.7, -s * 0.15);
    ctx.lineTo(s * 0.04, s * 0.2);
    ctx.closePath();
    ctx.fill();
    rim(ctx, "#fff6d8");
  } else if (id === "egypt") {
    ctx.fillStyle = "#1c6f86";
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.42);
    ctx.lineTo(s * 0.38, -s * 0.85);
    ctx.lineTo(s * 0.55, s * 0.4);
    ctx.lineTo(s * 0.3, s * 1.02);
    ctx.lineTo(-s * 0.3, s * 1.02);
    ctx.lineTo(-s * 0.55, s * 0.4);
    ctx.lineTo(-s * 0.38, -s * 0.85);
    ctx.closePath();
    ctx.fill();
    rim(ctx, "#ffe7b0");
    ctx.fillStyle = "#f0d090";
    ctx.beginPath();
    ctx.moveTo(s * 0.04, -s * 1.05);
    ctx.lineTo(s * 0.78, -s * 0.05);
    ctx.lineTo(s * 0.04, s * 0.28);
    ctx.closePath();
    ctx.fill();
    rim(ctx, "#fff6d8");
    ctx.fillStyle = "#c4a050";
    ctx.fillRect(-s * 0.04, -s * 1.15, s * 0.07, s * 1.05);
  } else if (id === "dunes") {
    ctx.fillStyle = "#6a3418";
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.38);
    ctx.lineTo(s * 0.36, -s * 0.82);
    ctx.lineTo(s * 0.52, s * 0.38);
    ctx.lineTo(s * 0.28, s * 0.98);
    ctx.lineTo(-s * 0.28, s * 0.98);
    ctx.lineTo(-s * 0.52, s * 0.38);
    ctx.lineTo(-s * 0.36, -s * 0.82);
    ctx.closePath();
    ctx.fill();
    rim(ctx, "#ffe7b0");
    ctx.fillStyle = "#f7f1e4";
    ctx.beginPath();
    ctx.moveTo(s * 0.04, -s * 0.95);
    ctx.lineTo(s * 0.72, -s * 0.05);
    ctx.lineTo(s * 0.04, s * 0.22);
    ctx.closePath();
    ctx.fill();
    glow(ctx, 0, s * 0.2, s * 0.5, "#ffe7b0", 0.25);
  } else if (id === "crystal") {
    glow(ctx, 0, 0, s * 1.15, "#d8c8ff", 0.4);
    ctx.fillStyle = "#c8b6ff";
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.28);
    ctx.lineTo(s * 0.42, -s * 0.15);
    ctx.lineTo(s * 0.24, s * 0.9);
    ctx.lineTo(-s * 0.24, s * 0.9);
    ctx.lineTo(-s * 0.42, -s * 0.15);
    ctx.closePath();
    ctx.fill();
    rim(ctx, "#ffffff");
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.28);
    ctx.lineTo(s * 0.14, -s * 0.1);
    ctx.lineTo(-s * 0.08, s * 0.42);
    ctx.closePath();
    ctx.fill();
  } else if (id === "aurora") {
    ctx.fillStyle = "#e8fbff";
    ctx.beginPath();
    ctx.moveTo(-s * 0.42, -s * 0.85);
    ctx.lineTo(s * 0.42, -s * 0.85);
    ctx.lineTo(s * 0.62, s * 0.15);
    ctx.lineTo(s * 0.48, s * 0.62);
    ctx.lineTo(-s * 0.48, s * 0.62);
    ctx.lineTo(-s * 0.62, s * 0.15);
    ctx.closePath();
    ctx.fill();
    rim(ctx, "#ffffff");
    ctx.fillStyle = "#9ad8ea";
    ctx.beginPath();
    ctx.arc(0, -s * 0.55, s * 0.28, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = "#7ad0e8";
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(-s * 0.78, s * 0.82);
    ctx.lineTo(-s * 0.42, s * 0.5);
    ctx.lineTo(-s * 0.55, s * 0.95);
    ctx.moveTo(s * 0.78, s * 0.82);
    ctx.lineTo(s * 0.42, s * 0.5);
    ctx.lineTo(s * 0.55, s * 0.95);
    ctx.stroke();
    ctx.fillStyle = "#2a7aa0";
    ctx.fillRect(-s * 0.22, -s * 0.28, s * 0.44, s * 0.28);
    glow(ctx, 0, 0, s * 0.9, "#9aeeff", 0.32);
  } else if (id === "caldera") {
    ctx.fillStyle = "#ff8a3a";
    ctx.beginPath();
    ctx.moveTo(-s * 0.15, -s * 0.1);
    ctx.lineTo(-s * 1.35, s * 0.05);
    ctx.lineTo(-s * 0.9, s * 0.62);
    ctx.lineTo(-s * 0.2, s * 0.28);
    ctx.lineTo(s * 0.2, s * 0.28);
    ctx.lineTo(s * 0.9, s * 0.62);
    ctx.lineTo(s * 1.35, s * 0.05);
    ctx.lineTo(s * 0.15, -s * 0.1);
    ctx.closePath();
    ctx.fill();
    rim(ctx, "#ffe0a0");
    ctx.fillStyle = "#3a140c";
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.15);
    ctx.lineTo(s * 0.38, s * 0.15);
    ctx.lineTo(s * 0.22, s * 0.85);
    ctx.lineTo(-s * 0.22, s * 0.85);
    ctx.lineTo(-s * 0.38, s * 0.15);
    ctx.closePath();
    ctx.fill();
    rim(ctx, "#ffb060");
    ctx.strokeStyle = "#ff6a22";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-s * 0.12, -s * 0.45);
    ctx.lineTo(s * 0.06, s * 0.05);
    ctx.lineTo(-s * 0.06, s * 0.42);
    ctx.stroke();
    glow(ctx, 0, s * 0.7, s * 0.8, "#ff6a22", 0.65);
    ctx.fillStyle = "#ffe0a0";
    ctx.beginPath();
    ctx.arc(0, -s * 0.42, s * 0.13, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === "deco") {
    ctx.fillStyle = "#f0d090";
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.22);
    ctx.lineTo(s * 0.3, -s * 0.58);
    ctx.lineTo(s * 0.58, -s * 0.58);
    ctx.lineTo(s * 0.42, s * 0.16);
    ctx.lineTo(s * 0.66, s * 0.58);
    ctx.lineTo(-s * 0.66, s * 0.58);
    ctx.lineTo(-s * 0.42, s * 0.16);
    ctx.lineTo(-s * 0.58, -s * 0.58);
    ctx.lineTo(-s * 0.3, -s * 0.58);
    ctx.closePath();
    ctx.fill();
    rim(ctx, "#fff6d8");
    ctx.fillStyle = "#1a140e";
    ctx.fillRect(-s * 0.12, -s * 0.28, s * 0.24, s * 0.3);
    glow(ctx, 0, 0, s * 0.9, "#f0d090", 0.28);
  } else if (id === "solar") {
    ctx.fillStyle = "rgba(255, 210, 120, 0.55)";
    ctx.beginPath();
    ctx.moveTo(-s * 0.12, -s * 0.05);
    ctx.lineTo(-s * 1.35, -s * 0.35);
    ctx.lineTo(-s * 1.15, s * 0.45);
    ctx.lineTo(-s * 0.18, s * 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(s * 0.12, -s * 0.05);
    ctx.lineTo(s * 1.35, -s * 0.35);
    ctx.lineTo(s * 1.15, s * 0.45);
    ctx.lineTo(s * 0.18, s * 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#ffe08a";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#3a180c";
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.05);
    ctx.lineTo(s * 0.32, s * 0.15);
    ctx.lineTo(s * 0.18, s * 0.75);
    ctx.lineTo(-s * 0.18, s * 0.75);
    ctx.lineTo(-s * 0.32, s * 0.15);
    ctx.closePath();
    ctx.fill();
    rim(ctx, "#ffe08a");
    ctx.fillStyle = "#ffe08a";
    ctx.beginPath();
    ctx.arc(0, -s * 0.28, s * 0.16, 0, Math.PI * 2);
    ctx.fill();
    glow(ctx, 0, 0, s * 0.95, "#ffb040", 0.5);
  } else if (id === "manor") {
    ctx.strokeStyle = "#e8eefc";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, -s * 0.58, s * 0.24, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = "#f4e2b0";
    ctx.fillRect(-s * 0.3, -s * 0.42, s * 0.6, s * 0.9);
    rim(ctx, "#ffffff");
    ctx.strokeStyle = "rgba(80, 60, 30, 0.45)";
    ctx.lineWidth = 1.4;
    ctx.strokeRect(-s * 0.3, -s * 0.42, s * 0.6, s * 0.9);
    glow(ctx, 0, 0, s * 0.9, "#ffe7a0", 0.6);
    ctx.fillStyle = "#fff6d0";
    ctx.fillRect(-s * 0.1, -s * 0.16, s * 0.2, s * 0.3);
  } else if (id === "observatory") {
    ctx.fillStyle = "#d0d8ff";
    ctx.beginPath();
    ctx.ellipse(0, s * 0.12, s * 0.3, s * 0.74, 0, 0, Math.PI * 2);
    ctx.fill();
    rim(ctx, "#ffffff");
    ctx.strokeStyle = "#f0d090";
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, -s * 0.58, s * 0.42, Math.PI * 0.12, Math.PI * 0.88);
    ctx.stroke();
    ctx.fillStyle = "#3a4270";
    ctx.beginPath();
    ctx.arc(0, -s * 0.15, s * 0.13, 0, Math.PI * 2);
    ctx.fill();
    glow(ctx, 0, 0, s * 0.9, "#c8d4ff", 0.3);
  } else {
    ctx.fillStyle = "#9dffff";
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.6, s * 0.6);
    ctx.lineTo(-s * 0.6, s * 0.6);
    ctx.closePath();
    ctx.fill();
    rim(ctx, "#ffffff");
  }
  ctx.restore();
}

function dangerRim(ctx, color) {
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#14080a";
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.strokeStyle = color || "#ff5a4a";
  ctx.lineWidth = 1.7;
  ctx.stroke();
}

function eyes(ctx, s, y) {
  ctx.fillStyle = "#ff3b4e";
  ctx.beginPath();
  ctx.arc(-s * 0.16, y, s * 0.08, 0, Math.PI * 2);
  ctx.arc(s * 0.16, y, s * 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff6d0";
  ctx.beginPath();
  ctx.arc(-s * 0.14, y - s * 0.02, s * 0.03, 0, Math.PI * 2);
  ctx.arc(s * 0.18, y - s * 0.02, s * 0.03, 0, Math.PI * 2);
  ctx.fill();
}

function spikedMine(ctx, s) {
  glow(ctx, 0, 0, s * 1.45, "#ff5a4a", 0.28);
  ctx.fillStyle = "#1a242c";
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a - 0.18) * s * 0.52, Math.sin(a - 0.18) * s * 0.52);
    ctx.lineTo(Math.cos(a) * s * 1.22, Math.sin(a) * s * 1.22);
    ctx.lineTo(Math.cos(a + 0.18) * s * 0.52, Math.sin(a + 0.18) * s * 0.52);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#ff8a6a";
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.7, 0, Math.PI * 2);
  ctx.fillStyle = "#243038";
  ctx.fill();
  dangerRim(ctx, "#ff6a4a");
  ctx.fillStyle = "#ff3b4e";
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.18, 0, Math.PI * 2);
  ctx.fill();
}

function jelly(ctx, s) {
  glow(ctx, 0, 0, s * 1.7, "#ff6a8a", 0.22);
  ctx.fillStyle = "#7ef0e4";
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.16, s * 0.98, s * 0.64, 0, Math.PI, 0);
  ctx.fill();
  dangerRim(ctx, "#ff6a8a");
  eyes(ctx, s, -s * 0.22);
  ctx.strokeStyle = "#d8fff8";
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * s * 0.2, s * 0.08);
    ctx.quadraticCurveTo(i * s * 0.32, s * 0.78, i * s * 0.08, s * 1.28);
    ctx.stroke();
  }
}

function shark(ctx, s) {
  ctx.fillStyle = "#1a3040";
  ctx.beginPath();
  ctx.moveTo(s * 1.2, 0);
  ctx.quadraticCurveTo(s * 0.2, -s * 0.55, -s * 0.9, -s * 0.12);
  ctx.lineTo(-s * 1.25, -s * 0.42);
  ctx.lineTo(-s * 0.85, 0);
  ctx.lineTo(-s * 1.25, s * 0.38);
  ctx.lineTo(-s * 0.85, s * 0.12);
  ctx.quadraticCurveTo(s * 0.15, s * 0.5, s * 1.2, 0);
  ctx.fill();
  dangerRim(ctx, "#ff6a4a");
  ctx.fillStyle = "#2a5060";
  ctx.beginPath();
  ctx.moveTo(-s * 0.05, -s * 0.08);
  ctx.lineTo(s * 0.12, -s * 0.72);
  ctx.lineTo(s * 0.28, -s * 0.05);
  ctx.fill();
  eyes(ctx, s * 0.7, -s * 0.08);
}

function tentacle(ctx, s) {
  ctx.fillStyle = "#123028";
  ctx.beginPath();
  ctx.ellipse(0, s * 0.1, s * 0.58, s * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  dangerRim(ctx, "#ff6a4a");
  eyes(ctx, s, 0);
  ctx.strokeStyle = "#3ec8a0";
  ctx.lineWidth = 3.2;
  for (let i = 0; i < 5; i++) {
    const a = -0.95 + i * 0.48;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * s * 0.28, Math.sin(a) * s * 0.18);
    ctx.quadraticCurveTo(Math.cos(a) * s * 0.95, Math.sin(a) * s * 0.95, Math.cos(a) * s * 1.2, Math.sin(a) * s * 1.25);
    ctx.stroke();
  }
}

function magma(ctx, s) {
  glow(ctx, 0, 0, s * 1.55, "#ff6a2a", 0.34);
  ctx.beginPath();
  ctx.moveTo(0, -s * 1.05);
  ctx.lineTo(s * 0.82, -s * 0.28);
  ctx.lineTo(s * 0.7, s * 0.72);
  ctx.lineTo(-s * 0.62, s * 0.88);
  ctx.lineTo(-s * 0.95, s * 0.05);
  ctx.closePath();
  ctx.fillStyle = "#4a180c";
  ctx.fill();
  dangerRim(ctx, "#ffb060");
  ctx.strokeStyle = "#ffcf6a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-s * 0.2, -s * 0.4);
  ctx.lineTo(s * 0.1, 0);
  ctx.lineTo(-s * 0.15, s * 0.42);
  ctx.stroke();
}

function ice(ctx, s) {
  glow(ctx, 0, 0, s * 1.4, "#9ad8ff", 0.22);
  ctx.fillStyle = "#d8f2ff";
  ctx.beginPath();
  ctx.moveTo(0, -s * 1.2);
  ctx.lineTo(s * 0.7, -s * 0.1);
  ctx.lineTo(s * 0.38, s * 0.95);
  ctx.lineTo(-s * 0.55, s * 0.7);
  ctx.lineTo(-s * 0.78, -s * 0.2);
  ctx.closePath();
  ctx.fill();
  dangerRim(ctx, "#ff6a4a");
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.beginPath();
  ctx.moveTo(-s * 0.1, -s * 0.7);
  ctx.lineTo(s * 0.18, -s * 0.15);
  ctx.lineTo(-s * 0.2, s * 0.1);
  ctx.fill();
}

function drone(ctx, s, edge) {
  glow(ctx, 0, 0, s * 1.45, edge, 0.3);
  ctx.fillStyle = "#140c18";
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.85);
  ctx.lineTo(s * 0.95, 0);
  ctx.lineTo(0, s * 0.85);
  ctx.lineTo(-s * 0.95, 0);
  ctx.closePath();
  ctx.fill();
  dangerRim(ctx, edge);
  ctx.fillStyle = edge;
  ctx.fillRect(-s * 1.15, -s * 0.08, s * 0.28, s * 0.16);
  ctx.fillRect(s * 0.87, -s * 0.08, s * 0.28, s * 0.16);
  eyes(ctx, s * 0.8, 0);
}

function briar(ctx, s) {
  ctx.strokeStyle = "#1a3a18";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-s * 0.9, s * 0.7);
  ctx.quadraticCurveTo(-s * 0.2, -s * 0.2, s * 0.15, -s * 0.95);
  ctx.moveTo(s * 0.85, s * 0.65);
  ctx.quadraticCurveTo(s * 0.1, 0, -s * 0.2, -s * 0.8);
  ctx.stroke();
  ctx.fillStyle = "#ff5a4a";
  for (let i = 0; i < 5; i++) {
    const a = -1.1 + i * 0.5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * s * 0.2, Math.sin(a) * s * 0.2);
    ctx.lineTo(Math.cos(a) * s * 1.05, Math.sin(a) * s * 1.05);
    ctx.lineTo(Math.cos(a + 0.25) * s * 0.25, Math.sin(a + 0.25) * s * 0.25);
    ctx.fill();
  }
}

function mush(ctx, s) {
  ctx.fillStyle = "#f4efe2";
  ctx.fillRect(-s * 0.16, s * 0.05, s * 0.32, s * 0.7);
  ctx.fillStyle = "#d62828";
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.05, s * 0.95, s * 0.55, 0, Math.PI, 0);
  ctx.fill();
  dangerRim(ctx, "#ffb060");
  ctx.fillStyle = "#fff6d0";
  ctx.beginPath();
  ctx.arc(-s * 0.28, -s * 0.18, s * 0.12, 0, Math.PI * 2);
  ctx.arc(s * 0.22, -s * 0.28, s * 0.1, 0, Math.PI * 2);
  ctx.fill();
}

function dinoBody(ctx, s) {
  ctx.fillStyle = "#5a3018";
  ctx.beginPath();
  ctx.ellipse(-s * 0.08, s * 0.08, s * 1.12, s * 0.46, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-s * 1.05, s * 0.08);
  ctx.quadraticCurveTo(-s * 1.7, -s * 0.08, -s * 1.42, s * 0.38);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(s * 0.55, -s * 0.02);
  ctx.quadraticCurveTo(s * 0.72, -s * 1.05, s * 1.28, -s * 1.08);
  ctx.quadraticCurveTo(s * 1.5, -s * 0.72, s * 1.05, -s * 0.55);
  ctx.fill();
  dangerRim(ctx, "#ffb060");
  ctx.fillStyle = "#2a1810";
  ctx.fillRect(-s * 0.72, s * 0.36, s * 0.18, s * 0.62);
  ctx.fillRect(-s * 0.32, s * 0.38, s * 0.18, s * 0.6);
  ctx.fillRect(s * 0.12, s * 0.38, s * 0.18, s * 0.6);
  ctx.fillStyle = "#ff3b4e";
  ctx.beginPath();
  ctx.arc(s * 1.18, -s * 0.92, s * 0.08, 0, Math.PI * 2);
  ctx.fill();
}

export function drawThemeHazard(ctx, rock, id) {
  const s = rock.size;
  const seed = rock.seed || rock.size;
  ctx.save();
  ctx.translate(rock.x, rock.y);
  ctx.rotate(id === "dino" || id === "savanna" || id === "manta" || id === "abyss" ? 0 : rock.rot * 0.2);
  ctx.lineJoin = "round";
  glow(ctx, 0, 0, s * 1.55, "#ff5a4a", 0.16);
  if (id === "pirate") {
    if (Math.floor(seed) % 2 === 0) spikedMine(ctx, s);
    else tentacle(ctx, s);
  } else if (id === "viking" || id === "airship" || id === "deco") spikedMine(ctx, s);
  else if (id === "diver") jelly(ctx, s);
  else if (id === "manta" || id === "abyss") shark(ctx, s);
  else if (id === "dino") dinoBody(ctx, s);
  else if (id === "caldera" || id === "solar") magma(ctx, s);
  else if (id === "aurora" || id === "alpine" || id === "crystal") ice(ctx, s);
  else if (id === "neon" || id === "synth" || id === "storm" || id === "observatory" || id === "express") {
    drone(ctx, s, id === "neon" ? "#ff2ec4" : id === "synth" ? "#ff4fd8" : "#ff6a4a");
  } else if (id === "canopy" || id === "bamboo") briar(ctx, s);
  else if (id === "firefly") mush(ctx, s);
  else if (id === "koi") {
    ctx.fillStyle = "#163024";
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.95, s * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-s * 0.85, 0);
    ctx.lineTo(-s * 1.25, -s * 0.32);
    ctx.lineTo(-s * 1.25, s * 0.32);
    ctx.fill();
    dangerRim(ctx, "#ff6a4a");
    eyes(ctx, s, -s * 0.08);
  } else if (id === "samurai") {
    ctx.fillStyle = "#1a1018";
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      ctx.lineTo(Math.cos(a) * s * 1.15, Math.sin(a) * s * 1.15);
      ctx.lineTo(Math.cos(a + 0.4) * s * 0.38, Math.sin(a + 0.4) * s * 0.38);
    }
    ctx.closePath();
    ctx.fill();
    dangerRim(ctx, "#ff6a4a");
  } else if (id === "dunes") {
    ctx.fillStyle = "#3a2410";
    ctx.beginPath();
    ctx.ellipse(0, s * 0.1, s * 0.7, s * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    dangerRim(ctx, "#ffb060");
    ctx.strokeStyle = "#ff6a4a";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(s * 0.2, -s * 0.1);
    ctx.quadraticCurveTo(s * 0.7, -s * 0.9, s * 0.15, -s * 1.15);
    ctx.stroke();
    eyes(ctx, s * 0.8, 0);
  } else if (id === "biplane") {
    ctx.fillStyle = "#3a2018";
    ctx.beginPath();
    ctx.moveTo(s * 1.15, 0);
    ctx.lineTo(-s * 0.7, -s * 0.28);
    ctx.lineTo(-s * 1.05, 0);
    ctx.lineTo(-s * 0.7, s * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-s * 0.15, -s * 0.85, s * 0.22, s * 1.7);
    dangerRim(ctx, "#ff6a4a");
  } else if (id === "egypt") {
    ctx.fillStyle = "#2a1c10";
    ctx.beginPath();
    ctx.ellipse(0, s * 0.08, s * 0.7, s * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    dangerRim(ctx, "#ffb060");
    ctx.fillStyle = "#c9a24a";
    ctx.beginPath();
    ctx.arc(0, -s * 0.42, s * 0.28, 0, Math.PI * 2);
    ctx.fill();
    eyes(ctx, s * 0.7, s * 0.05);
  } else if (id === "manor") {
    ctx.fillStyle = "#1a1018";
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.42, s * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-s * 0.2, 0);
    ctx.quadraticCurveTo(-s * 1.15, -s * 0.55, -s * 0.85, s * 0.15);
    ctx.moveTo(s * 0.2, 0);
    ctx.quadraticCurveTo(s * 1.15, -s * 0.55, s * 0.85, s * 0.15);
    ctx.fill();
    dangerRim(ctx, "#ff6a4a");
    eyes(ctx, s * 0.7, -s * 0.04);
  } else if (id === "paper") {
    ctx.fillStyle = "#2a211c";
    ctx.beginPath();
    ctx.moveTo(-s * 0.9, -s * 0.2);
    ctx.lineTo(-s * 0.2, -s * 0.95);
    ctx.lineTo(s * 0.85, -s * 0.35);
    ctx.lineTo(s * 0.55, s * 0.8);
    ctx.lineTo(-s * 0.7, s * 0.65);
    ctx.closePath();
    ctx.fill();
    dangerRim(ctx, "#ff6a4a");
    eyes(ctx, s, 0);
  } else if (id === "savanna") {
    ctx.fillStyle = "#2a160c";
    ctx.beginPath();
    ctx.ellipse(0, s * 0.15, s * 0.95, s * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-s * 0.7, s * 0.2, s * 0.16, s * 0.7);
    ctx.fillRect(s * 0.4, s * 0.2, s * 0.16, s * 0.7);
    dangerRim(ctx, "#ffb060");
    eyes(ctx, s, -s * 0.05);
  } else magma(ctx, s);
  ctx.restore();
}

export function drawThemeOrb(ctx, orb, id, age, reduced) {
  const r = orb.size * (orb.gold ? 1.12 : 1);
  const gold = !!orb.gold;
  let color = "#9af0ff";
  if (id === "pirate" || id === "egypt" || id === "deco" || id === "savanna") color = gold ? "#ffe08a" : "#f0c14a";
  else if (id === "dino" || id === "caldera" || id === "solar") color = gold ? "#ffe2a0" : "#e0a14a";
  else if (id === "neon" || id === "synth") color = gold ? "#ff7ae0" : "#2ef0ff";
  else if (id === "paper") color = "#c45a3a";
  else if (id === "firefly") color = gold ? "#f4ff9a" : "#d8ff7a";
  glow(ctx, orb.x, orb.y, r * 3.1, color, 0.5);
  ctx.save();
  ctx.translate(orb.x, orb.y);
  if (id === "pirate") {
    const spin = Math.max(0.72, Math.abs(Math.cos((orb.pulse || age) * 0.7)));
    ctx.scale(spin, 1);
    const coin = ctx.createRadialGradient(-r * 0.25, -r * 0.28, r * 0.1, 0, 0, r);
    coin.addColorStop(0, "#fff6d0");
    coin.addColorStop(0.45, color);
    coin.addColorStop(1, "#b8860b");
    ctx.fillStyle = coin;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fff6d0";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = "rgba(120, 70, 10, 0.55)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#8a5a10";
    ctx.font = Math.max(8, r * 0.9) + "px serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("$", 0, 1);
  } else {
    const gem = ctx.createRadialGradient(-r * 0.25, -r * 0.28, r * 0.1, 0, 0, r);
    gem.addColorStop(0, "#ffffff");
    gem.addColorStop(0.4, color);
    gem.addColorStop(1, rgba(color, 0.75));
    ctx.fillStyle = gem;
    ctx.beginPath();
    if (id === "crystal" || id === "aurora") {
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.78, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.78, 0);
      ctx.closePath();
    } else if (id === "dino" && !gold) {
      ctx.ellipse(0, 0, r * 0.75, r, 0, 0, Math.PI * 2);
    } else {
      ctx.arc(0, 0, r, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.88)";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    spec(ctx, -r * 0.22, -r * 0.26, r * 0.18, r * 0.08);
  }
  ctx.restore();
}

export function themeTrail(id) {
  if (id === "pirate" || id === "diver" || id === "manta" || id === "viking" || id === "koi") return "#d8f6ff";
  if (id === "dino" || id === "caldera" || id === "solar" || id === "savanna") return "#ffb060";
  if (id === "neon" || id === "synth") return "#ff7ae0";
  if (id === "paper") return "#8a7058";
  if (id === "firefly") return "#f4ff9a";
  return "#d8f6ff";
}
