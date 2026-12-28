// Cuts the trailer: node trailer/edit.mjs <filmdir> <out.mp4>. Shots come from camera.mjs; cuts sit on the beat of the game's own music.
import { execFileSync as run } from 'child_process'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url)), [dir, out] = process.argv.slice(2), FF = '/opt/homebrew/bin/ffmpeg', cam = path.join(here, 'camera.mjs');
// Three movements: [mood asked for, intensity, [[shot, first frame, beats, effects volume], ...]]. The last part has no score.
const { PARTS, TAIL, SHOTFX } = await import('./cut.mjs');
const sound = (cues, sec, f) => { fs.writeFileSync(path.join(dir, 'plan.json'), JSON.stringify({ sec, seed: 4, cues: cues.sort((a, b) => a[0] - b[0]) })); return JSON.parse(run('node', [cam, 'sound', path.join(dir, 'plan.json'), f], { encoding: 'utf8' })); };
const beatsOf = p => p.shots.reduce((a, s) => a + s[2], 0);
// Pass 1: where does the engine really start each movement? A mood hands over on the old one's next beat, so ask just before it.
const cuts = [], music = []; let t = 0, start = [0];
for (let i = 0; i < PARTS.length; i++) { const p = PARTS[i]; music.push([Math.max(0, t - (i ? .1 : 0)), 'setMusic', p.mood, p.level]); for (const [at, v] of p.rise || []) music.push([t + at, 'setMusic', p.mood, v]);
  const r = sound([...music.map(m => [...m])], t + 4, path.join(dir, 'pass.f32')), d = r.decks[i], beat = d[2], t0 = i ? d[1] : 0; if (i) cuts[cuts.length - 1].end = Math.round(t0 * 60);
  let b = 0; for (const s of p.shots) { cuts.push({ shot: s[0], in: s[1], vol: s[3] ?? 1, at: Math.round((t0 + b * beat) * 60), end: Math.round((t0 + (b + s[2]) * beat) * 60) }); b += s[2]; } t = t0 + b * beat; start.push(t); }
const stop = t; for (const [shot, a, sec, vol] of TAIL) { cuts.push({ shot, in: a, vol: vol ?? 1, at: Math.round(t * 60), end: Math.round((t + sec) * 60) }); t += sec; }
const total = cuts.at(-1).end, cues = [...music, [stop, 'ride', 0, .02], ...SHOTFX.map(([rel, ...c]) => [stop + rel, ...c])];
for (const c of cuts) for (const [f, , n, o] of JSON.parse(fs.readFileSync(path.join(dir, c.shot + '.json')))) if (f >= c.in && f < c.in + c.end - c.at) cues.push([(c.at + f - c.in) / 60, 'play', n, { ...o, vol: (o?.vol ?? 1) * c.vol }]);
const r = sound(cues, total / 60, path.join(dir, 'mix.f32')); console.log('decks', JSON.stringify(r.decks), 'peak', r.peak.toFixed(3), JSON.stringify(r.stats));
for (const c of cuts) { console.log((c.at / 60).toFixed(2).padStart(6), ((c.end - c.at) / 60).toFixed(2), c.shot); const len = JSON.parse(run('/opt/homebrew/bin/ffprobe', ['-v', 'error', '-count_packets', '-select_streams', 'v', '-show_entries', 'stream=nb_read_packets', '-of', 'json', path.join(dir, c.shot + '.mkv')], { encoding: 'utf8' })).streams[0].nb_read_packets; if (c.in + c.end - c.at > +len) throw new Error(`${c.shot} is too short: ${len}`); }
const names = [...new Set(cuts.map(c => c.shot))], uses = {}; cuts.forEach((c, i) => (uses[c.shot] ||= []).push(i));
const f = names.map((n, i) => uses[n].length > 1 ? `[${i}:v]split=${uses[n].length}${uses[n].map(k => `[s${k}]`).join('')}` : `[${i}:v]null[s${uses[n][0]}]`).concat(cuts.map((c, i) => `[s${i}]trim=start_frame=${c.in}:end_frame=${c.in + c.end - c.at},setpts=PTS-STARTPTS[v${i}]`), `${cuts.map((_, i) => `[v${i}]`).join('')}concat=n=${cuts.length}:v=1,scale=1920:1080:flags=neighbor,format=yuv420p[v]`).join(';');
const last = (total / 60).toFixed(3), crf = process.env.CRF || '21';
run(FF, ['-y', '-loglevel', 'error', ...names.flatMap(n => ['-i', path.join(dir, n + '.mkv')]), '-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', path.join(dir, 'mix.f32'), '-filter_complex', f, '-map', '[v]', '-map', `${names.length}:a`, '-c:v', 'libx264', '-preset', 'slow', '-tune', 'animation', '-crf', crf, '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '192k', '-af', `volume=4dB,alimiter=limit=0.84:level=0,afade=t=out:st=${(total / 60 - .8).toFixed(2)}:d=0.8`, '-movflags', '+faststart', '-t', last, out], { stdio: 'inherit' });
console.log(out, (fs.statSync(out).size / 1e6).toFixed(1) + ' MB', last + ' s');
