/**
 * Gera o vídeo animado de demonstração (MP4) para computador e celular.
 * Desenha num <canvas> dentro de um Chrome invisível e grava com o MediaRecorder:
 * não grava a tela, não precisa de ffmpeg, servidor nem banco.
 *
 * Uso: node scripts/make-demo-animation.cjs   (saída em public/videos/)
 */
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright-core");

const OUT = path.resolve(__dirname, "..", "public", "videos");
const FORMATS = [
  { name: "ofkar-demo", width: 1280, height: 720, bitrate: 2_500_000 },
  { name: "ofkar-demo-mobile", width: 1080, height: 1920, bitrate: 4_000_000 },
];

const PAGE = `<!doctype html><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@700&family=Inter:wght@400;600;700&display=block" rel="stylesheet">
<canvas id="c"></canvas>`;

// Roda dentro do navegador.
async function render({ width, height, bitrate }) {
  await Promise.all(
    ["700 40px 'Barlow Condensed'", "400 20px Inter", "600 20px Inter", "700 20px Inter"].map((f) =>
      document.fonts.load(f, "Orçamento R$"),
    ),
  );
  const canvas = document.getElementById("c");
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext("2d");
  const k = Math.min(width, height) / 720; // o conteúdo é desenhado numa área de 720x720

  const GREEN = "#09b960";
  const YELLOW = "#facc15";
  const INK = "#18181b";

  const clamp = (v) => Math.min(1, Math.max(0, v));
  const ease = (v) => 1 - (1 - clamp(v)) ** 3;
  // entrada de um elemento que começa em "at" segundos
  const enter = (t, at, draw) => {
    const p = ease((t - at) / 0.5);
    if (!p) return;
    g.save();
    g.globalAlpha *= p;
    g.translate(0, (1 - p) * 28);
    draw();
    g.restore();
  };
  const text = (value, x, y, size, { color = "#fff", weight = 400, align = "center", title = false } = {}) => {
    g.font = title ? "700 " + size + "px 'Barlow Condensed'" : weight + " " + size + "px Inter";
    g.fillStyle = color;
    g.textAlign = align;
    g.textBaseline = "middle";
    g.fillText(value, x, y);
  };
  const box = (x, y, w, h, color, r = 16) => {
    g.fillStyle = color;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  };
  const nut = (cx, cy, s) => {
    g.save();
    g.translate(cx - s / 2, cy - s / 2);
    g.scale(s / 100, s / 100);
    g.fillStyle = GREEN;
    g.fill(new Path2D("M50 3 L91 26.5 V73.5 L50 97 L9 73.5 V26.5 Z M50 28 a22 22 0 1 0 0.01 0 Z"), "evenodd");
    g.restore();
  };
  const head = (t, n, title) => {
    enter(t, 0, () => text("PASSO " + n + " DE 4", 360, 120, 22, { color: YELLOW, weight: 700 }));
    enter(t, 0.15, () => text(title.toUpperCase(), 360, 180, 62, { title: true }));
  };
  const card = (t, h, draw) =>
    enter(t, 0.35, () => {
      box(90, 250, 540, h, "#fff");
      draw();
    });
  const row = (label, value, y, bold) => {
    const weight = bold ? 700 : 400;
    text(label, 122, y, 24, { color: INK, weight, align: "left" });
    text(value, 598, y, 24, { color: INK, weight, align: "right" });
  };

  const SCENES = [
    {
      dur: 2.4,
      draw(t) {
        enter(t, 0.1, () => nut(360, 270, 150));
        enter(t, 0.35, () => {
          g.font = "700 150px 'Barlow Condensed'";
          const x = 360 - g.measureText("OFKAR").width / 2;
          text("OF", x, 450, 150, { title: true, align: "left" });
          g.font = "700 150px 'Barlow Condensed'";
          text("KAR", x + g.measureText("OF").width, 450, 150, { title: true, align: "left", color: GREEN });
        });
        enter(t, 0.7, () => text("Gestão para oficinas mecânicas", 360, 550, 28, { color: "#a1a1aa" }));
      },
    },
    {
      dur: 3.8,
      draw(t) {
        head(t, 1, "Monte o orçamento");
        card(t, 280, () => {
          text("Chevrolet Onix", 122, 298, 28, { color: INK, weight: 700, align: "left" });
          box(466, 272, 132, 48, "#e4e4e7", 8);
          box(469, 281, 126, 36, "#fff", 4);
          box(466, 272, 132, 12, "#1e40af", 4);
          text("KDF5M78", 532, 300, 22, { color: INK, weight: 700 });
          enter(t, 0.8, () => row("Vela de ignição NGK (4x)", "R$ 131,60", 368));
          enter(t, 1.2, () => row("Mão de obra: troca de velas", "R$ 90,00", 416));
          enter(t, 1.7, () => {
            g.fillStyle = "#e4e4e7";
            g.fillRect(122, 450, 476, 2);
            row("Total", "R$ 221,60", 490, true);
          });
        });
      },
    },
    {
      dur: 3.8,
      draw(t) {
        head(t, 2, "Envie pelo WhatsApp");
        card(t, 240, () => {
          enter(t, 0.8, () => {
            box(122, 282, 476, 116, "#d1fae5");
            text("Olá, Luciana! Seu orçamento está pronto.", 146, 320, 22, { color: INK, align: "left" });
            text("Confira e assine pelo link.", 146, 358, 22, { color: INK, align: "left" });
          });
          enter(t, 1.8, () => text("Enviado ✓✓", 598, 445, 24, { color: "#065f46", weight: 700, align: "right" }));
        });
      },
    },
    {
      dur: 3.8,
      draw(t) {
        head(t, 3, "Cliente assina no celular");
        card(t, 280, () => {
          text("Assinatura do cliente", 122, 292, 22, { color: "#52525b", align: "left" });
          const p = clamp((t - 0.9) / 1.5);
          if (p) {
            g.save();
            g.translate(122, 310);
            g.scale(1.98, 2);
            g.strokeStyle = "#1e40af";
            g.lineWidth = 2.5;
            g.lineCap = "round";
            g.setLineDash([600 * p, 1200]);
            g.stroke(new Path2D("M10 40 C30 5 45 5 45 35 S70 55 85 25 S110 10 115 38 S140 50 160 28 S195 25 230 32"));
            g.restore();
          }
          g.fillStyle = "#e4e4e7";
          g.fillRect(122, 450, 476, 2);
          enter(t, 2.5, () => text("✓ Orçamento aprovado", 122, 490, 26, { color: "#065f46", weight: 700, align: "left" }));
        });
      },
    },
    {
      dur: 3.8,
      draw(t) {
        head(t, 4, "Entregue e receba");
        card(t, 200, () => {
          const item = (label, y) => {
            box(122, y - 20, 40, 40, GREEN, 20);
            text("✓", 142, y + 1, 24, { weight: 700 });
            text(label, 182, y, 24, { color: INK, align: "left" });
          };
          enter(t, 0.8, () => item("Ordem de serviço concluída", 312));
          enter(t, 1.5, () => item("R$ 221,60 lançados no financeiro", 388));
        });
      },
    },
    {
      dur: 3.6,
      last: true,
      draw(t) {
        enter(t, 0.1, () => text("TESTE GRÁTIS", 360, 310, 112, { title: true }));
        enter(t, 0.35, () => text("POR 30 DIAS", 360, 420, 112, { title: true, color: GREEN }));
      },
    },
  ];
  const total = SCENES.reduce((s, c) => s + c.dur, 0);

  const hazard = (y, h) => {
    g.save();
    g.beginPath();
    g.rect(0, y, width, h);
    g.clip();
    g.fillStyle = INK;
    g.fillRect(0, y, width, h);
    g.fillStyle = YELLOW;
    for (let x = -h; x < width + h; x += h * 2) {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + h, y);
      g.lineTo(x + h * 2, y + h);
      g.lineTo(x + h, y + h);
      g.fill();
    }
    g.restore();
  };

  const frame = (time) => {
    g.globalAlpha = 1;
    g.fillStyle = "#0e1013";
    g.fillRect(0, 0, width, height);
    hazard(0, 18 * k);
    hazard(height - 18 * k, 18 * k);

    let t = Math.min(time, total - 0.001);
    let scene = SCENES[0];
    for (const s of SCENES) {
      scene = s;
      if (t < s.dur) break;
      t -= s.dur;
    }
    g.save();
    g.translate((width - 720 * k) / 2, (height - 720 * k) / 2);
    g.scale(k, k);
    if (!scene.last) g.globalAlpha = clamp((scene.dur - t) / 0.3);
    scene.draw(t);
    g.restore();
    g.fillStyle = GREEN;
    g.fillRect(0, height - 24 * k, width * (time / total), 6 * k);
  };

  // pôster: o primeiro passo já completo
  frame(SCENES[0].dur + 3);
  const poster = canvas.toDataURL("image/jpeg", 0.9);

  const mimeType = "video/mp4;codecs=avc1.640028";
  if (!MediaRecorder.isTypeSupported(mimeType)) throw new Error("Este Chrome não grava MP4.");
  frame(0);
  const recorder = new MediaRecorder(canvas.captureStream(30), { mimeType, videoBitsPerSecond: bitrate });
  const chunks = [];
  recorder.ondataavailable = (e) => chunks.push(e.data);
  const stopped = new Promise((r) => (recorder.onstop = r));
  recorder.start();
  const start = performance.now();
  await new Promise((resolve) => {
    const timer = setInterval(() => {
      const time = (performance.now() - start) / 1000;
      frame(time);
      if (time >= total) {
        clearInterval(timer);
        resolve();
      }
    }, 1000 / 30);
  });
  recorder.stop();
  await stopped;
  const video = await new Promise((r) => {
    const reader = new FileReader();
    reader.onload = () => r(reader.result);
    reader.readAsDataURL(new Blob(chunks, { type: "video/mp4" }));
  });
  return { video, poster, total };
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    for (const format of FORMATS) {
      const page = await browser.newPage();
      await page.setContent(PAGE, { waitUntil: "networkidle" });
      const { video, poster, total } = await page.evaluate(render, format);
      const save = (file, dataUrl) => {
        const data = Buffer.from(dataUrl.slice(dataUrl.indexOf("base64,") + 7), "base64");
        fs.writeFileSync(path.join(OUT, file), data);
        console.log(file, (data.length / 1048576).toFixed(2), "MB");
      };
      save(format.name + ".mp4", video);
      save(format.name + "-poster.jpg", poster);
      console.log("duração prevista:", total.toFixed(1), "s");
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
