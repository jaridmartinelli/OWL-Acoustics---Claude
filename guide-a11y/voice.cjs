// The stand-in recording: one MP3 per line, named by a fingerprint of its words. A changed line gets a new name, so an old recording can never play over new text.
const fs = require('fs'), { execFileSync } = require('child_process'), { TOPICS } = require('./topics.js'), { say } = require('./say.js');
const key = t => { let h = 2166136261; for (const c of say(t)) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0; return h.toString(36); }; module.exports = { key };
if (require.main === module) {
  fs.mkdirSync('voice', { recursive: true }); const lines = [...new Set(TOPICS.flatMap(t => [...t.s.map(s => s[0]), ...(t.more.length ? [t.more.join(' ')] : [])]))], keep = new Set(); let made = 0, sec = 0, chars = 0;
  for (const l of lines) { const f = `voice/${key(l)}.mp3`; keep.add(key(l) + '.mp3'); chars += say(l).length; if (!fs.existsSync(f)) { fs.writeFileSync('/tmp/line.txt', say(l)); execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'flite=textfile=/tmp/line.txt:voice=slt', '-af', 'loudnorm=I=-18', '-ar', '22050', '-ac', '1', '-b:a', '40k', f]); made++; } sec += +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString(); }
  for (const f of fs.readdirSync('voice')) if (!keep.has(f)) fs.unlinkSync('voice/' + f);
  console.log(lines.length, 'lines,', made, 'made,', Math.round(sec), 's,', chars, 'letters,', Math.round(fs.readdirSync('voice').reduce((a, f) => a + fs.statSync('voice/' + f).size, 0) / 1024), 'KB');
}
