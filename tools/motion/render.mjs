#!/usr/bin/env node
// مكتبة تحريك السرداب — تشغيل:
//   node render.mjs episode.json out.mp4            فيديو كامل
//   node render.mjs episode.json out.mp4 --stills   صور فحص (4 لقطات) بدون فيديو
//   --frames=1.6,12,44.5   (مع --stills) لقطات عند ثواني محددة
// ملف الحلقة: {mood, brand, audio, duration?, scenes:[{start,img,kicker,big,cap,final?}]}
// مسارات audio وimg نسبية لملف الحلقة أو روابط https.
import {bundle} from '@remotion/bundler';
import {renderMedia, renderStill, selectComposition} from '@remotion/renderer';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const [, , epPath, outPath = 'out.mp4', ...flags] = process.argv;
if (!epPath) {
  console.error('الاستخدام: node render.mjs episode.json out.mp4 [--stills]');
  process.exit(1);
}
const ep = JSON.parse(fs.readFileSync(epPath, 'utf8'));
const epDir = path.dirname(path.resolve(epPath));

// انسخ الملفات المحلية إلى public/ep_<id>/ عشان Remotion يقدمها
const id = crypto.createHash('md5').update(path.resolve(epPath)).digest('hex').slice(0, 8);
const pubDir = path.join(here, 'public', `ep_${id}`);
fs.rmSync(pubDir, {recursive: true, force: true});
fs.mkdirSync(pubDir, {recursive: true});
const localize = (p, isImg = false) => {
  if (!p || /^https?:\/\//.test(p)) return p;
  const abs = path.resolve(epDir, p);
  if (!fs.existsSync(abs)) throw new Error(`ملف غير موجود: ${abs}`);
  const name = path.basename(abs);
  if (isImg) {
    // نجهز الصورة مسبقاً (قص للمقاس وتلوين السرداب) عشان المتصفح ما يعيد الحساب كل فريم
    const out = name.replace(/\.[^.]+$/, '.jpg');
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', abs, '-vf',
      'scale=1188:2112:force_original_aspect_ratio=increase,crop=1188:2112,eq=brightness=-0.06:saturation=0.8:contrast=1.08',
      '-q:v', '3', path.join(pubDir, out)]);
    return `ep_${id}/${out}`;
  }
  fs.copyFileSync(abs, path.join(pubDir, name));
  return `ep_${id}/${name}`;
};
const audioAbs = ep.audio && !/^https?:/.test(ep.audio) ? path.resolve(epDir, ep.audio) : null;
let duration = ep.duration;
if (!duration && audioAbs) {
  duration = parseFloat(
    execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', audioAbs]).toString(),
  );
}
if (!duration) throw new Error('حدد duration أو audio محلي');

const props = {
  fps: ep.fps || 30,
  duration,
  audio: localize(ep.audio),
  mood: ep.mood || 'mystery',
  brand: ep.brand || 'السرداب',
  sfx: ep.sfx !== false,
  scenes: ep.scenes.map((s) => ({...s, img: localize(s.img, true)})),
};

const browserExecutable = process.env.CHROME || (fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : null);
const t0 = Date.now();
const serveUrl = await bundle({entryPoint: path.join(here, 'src/index.ts'), publicDir: path.join(here, 'public')});
const composition = await selectComposition({serveUrl, id: 'Sirdab', inputProps: props, browserExecutable});

if (flags.includes('--stills')) {
  const base = outPath.replace(/\.mp4$/, '');
  const total = composition.durationInFrames;
  const fArg = flags.find((f) => f.startsWith('--frames='));
  const marks = fArg
    ? fArg.slice(9).split(',').map((x) => Math.min(total - 1, Math.round(Number(x) * 30)))
    : [0.04, 0.33, 0.66, 0.97].map((f) => Math.min(total - 1, Math.round(total * f)));
  for (const [i, frame] of marks.entries()) {
    await renderStill({composition, serveUrl, frame, inputProps: props, output: `${base}_still${i + 1}.png`, browserExecutable});
    console.log(`لقطة ${i + 1}: الفريم ${frame}`);
  }
} else {
  await renderMedia({
    composition,
    serveUrl,
    codec: 'h264',
    crf: 20,
    pixelFormat: 'yuv420p',
    audioCodec: 'aac',
    outputLocation: outPath,
    inputProps: props,
    browserExecutable,
    concurrency: process.env.CONCURRENCY ? Number(process.env.CONCURRENCY) : null,
    // --range=FROM,TO (فريمات) لريندر جزء من الحلقة، عشان الحلقات الطويلة تنقسم على أكثر من تشغيل
    ...(flags.find((f) => f.startsWith('--range='))
      ? {frameRange: flags.find((f) => f.startsWith('--range=')).slice(8).split(',').map(Number)}
      : {}),
    onProgress: ({progress}) => {
      const p = Math.round(progress * 100);
      if (p % 10 === 0) process.stdout.write(`\r${p}%`);
    },
  });
  console.log(`\nتم: ${outPath} خلال ${Math.round((Date.now() - t0) / 1000)} ثانية`);
}
fs.rmSync(pubDir, {recursive: true, force: true});
