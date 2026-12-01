// usage: node scripts/render.mjs <out.mp4> <from> <to> [scale] [concurrency]
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import path from "node:path";
const [out, from, to, scaleArg = "1", conc = "2"] = process.argv.slice(2);
const scale = scaleArg.includes("/") ? Number(scaleArg.split("/")[0]) / Number(scaleArg.split("/")[1]) : Number(scaleArg);
const browserExecutable = "/opt/pw-browsers/chromium_headless_shell";
const chromiumOptions = { gl: "swangle" };
const serveUrl = process.env.SERVE || await bundle({ entryPoint: path.resolve("src/index.ts"), publicDir: path.resolve("public") });
const composition = await selectComposition({ serveUrl, id: "PearlShort", browserExecutable, chromiumOptions });
const t0 = Date.now();
let last = 0;
await renderMedia({ composition, serveUrl, codec: "h264", crf: 16, outputLocation: out, frameRange: [Number(from), Number(to)], scale,
  inputProps: process.env.DPR ? { post: { dpr: Number(eval(process.env.DPR)) } } : {}, concurrency: Number(conc), browserExecutable, chromiumOptions, timeoutInMilliseconds: 600000, muted: true, imageFormat: "jpeg", jpegQuality: 95,
  onProgress: ({ renderedFrames }) => { if (renderedFrames - last >= 10) { last = renderedFrames; console.log("frames", renderedFrames, ((Date.now() - t0) / 1000).toFixed(0) + "s"); } } });
console.log("done", ((Date.now() - t0) / 1000).toFixed(1) + "s");
