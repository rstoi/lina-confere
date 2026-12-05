// Junta as falas (s00..s14.wav) ao vídeo, cada uma no início da sua cena, e grava um WebM com áudio Opus.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const dir = 'C:/Users/Administrator/.claude/jobs/ed92d64a/tmp/narr';
const ff = 'C:/Users/Administrator/claude/auditoria-kmvi/tools/ffmpeg/ffmpeg-9.1-essentials_build/bin/ffmpeg.exe';
const [video, out] = process.argv.slice(2);
const args = ['-y', '-i', video];
const parts = [];
for (let i = 0; i < 15; i++) {
  const n = String(i).padStart(2, '0');
  args.push('-i', `${dir}/s${n}.wav`);
  const ms = Math.round((parseFloat(readFileSync(`${dir}/s${n}.start`, 'utf8')) + 0.3) * 1000);
  parts.push(`[${i + 1}:a]aresample=48000,adelay=${ms}|${ms}[a${i}]`);
}
const mix = parts.join(';') + ';' + Array.from({ length: 15 }, (_, i) => `[a${i}]`).join('') + 'amix=inputs=15:normalize=0:duration=longest,volume=1.15,apad[aout]';
args.push('-filter_complex', mix, '-map', '0:v', '-map', '[aout]', '-c:v', 'copy', '-c:a', 'libopus', '-b:a', '96k', '-shortest', out);
execFileSync(ff, args, { stdio: ['ignore', 'ignore', 'inherit'] });
console.log('ok', out);
