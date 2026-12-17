#!/usr/bin/env node
// Encode a CDP screencast into a video whose pacing follows the run, not the
// frame count. The screencast emits a frame whenever the page repaints, so a
// static screen is also captured as a burst of identical frames; keeping each
// of those for a minimum duration stretches the video by tens of seconds and
// squeezes the cards that matter down to nothing. So: drop repeats, then give
// each remaining frame the real time until the next one, capped.
//
//   node cli/video-encode.mjs [workDir] [outFile]
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";

const WORK = process.argv[2] ?? "/root/video";
const OUT = process.argv[3] ?? path.join(WORK, "settlement-demo.mp4");
const TAIL = 7; // seconds the closing card is held
const CAP = 9; // a static screen may hold at most this long

const captured = JSON.parse(fs.readFileSync(path.join(WORK, "frames.json"), "utf8"));
const kept = [];
for (const frame of captured) {
  const digest = crypto.createHash("sha1").update(fs.readFileSync(frame.file)).digest("hex");
  if (kept.length && kept.at(-1).digest === digest) continue; // same pixels
  kept.push({ ...frame, digest });
}

const lines = ["ffconcat version 1.0"];
for (let i = 0; i < kept.length; i += 1) {
  const next = i + 1 < kept.length ? kept[i + 1].at : kept[i].at + TAIL;
  const duration = Math.min(CAP, Math.max(0.017, next - kept[i].at));
  lines.push(`file '${kept[i].file}'`, `duration ${duration.toFixed(3)}`);
}
lines.push(`file '${kept.at(-1).file}'`, `duration ${TAIL.toFixed(3)}`);
const listFile = path.join(WORK, "frames.ffconcat");
fs.writeFileSync(listFile, `${lines.join("\n")}\n`);

execFileSync("ffmpeg", [
  "-y", "-loglevel", "error",
  "-f", "concat", "-safe", "0", "-i", listFile,
  // A screencast frame can be an odd number of pixels tall, and x264 refuses
  // odd dimensions in yuv420p, so round both sides down to even.
  "-vf", "fps=12,scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p",
  "-c:v", "libx264", "-preset", "medium", "-crf", "23", "-movflags", "+faststart",
  OUT,
], { stdio: "inherit" });

const seconds = execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", OUT]).toString().trim();
const size = fs.statSync(OUT).size;
console.log(`kept ${kept.length} of ${captured.length} frames, ${Number(seconds).toFixed(1)}s, ${(size / 1e6).toFixed(1)} MB -> ${OUT}`);
