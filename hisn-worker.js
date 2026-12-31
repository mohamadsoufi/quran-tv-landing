// Runs HisnLabs Tajweed v2 (see hisn.js): 16 kHz samples in, its phonetic script out. The model and the library
// are pinned by hash, and kept on the device after the first download.
const ORT = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.30.0/dist/';
const LIBRARY = [ORT + 'ort.wasm.bundle.min.mjs', 'PLWz+nHEVHpjwBsO0YVdvQj6n5814Iv8E3b8FG0Rp/uIAtjFMCKOpP66iPzedrIG'];
const MODEL = 'https://huggingface.co/Hisnlabs/tajweed-v2/resolve/b3b0503d32b4d9a8a0447880b4564fd3e9d69c15/onnx/model-int8.onnx';
const MODEL_SHA256 = '79cca1a2fc7ef81e325a3071a5f26cfec69203ef2c63177549065cdc1022c373';
const STORE = 'hisn-model-v1';
const PHONEMES = 'ءبتثجحخدذرزسشصضطظعغفقكلمنهوياۦۥَُِ۪ـٲڇں۾ؙۜ';   // ids 1..42; 0 is the CTC blank
const LEAD = 6400;                        // the training clips start and end with 0.4 s of silence

// Whisper's 80-bin log-mel (slaney scale), at the take's own length
const N = 400, HOP = 160, BINS = N / 2 + 1, MELS = 80;
const window_ = Float64Array.from({length:N}, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / N));
const cos = Float64Array.from({length:N}, (_, i) => Math.cos(2 * Math.PI * i / N));
const sin = Float64Array.from({length:N}, (_, i) => Math.sin(2 * Math.PI * i / N));
const filters = (() => {
  const step = 200 / 3, knee = 1000 / step, log = Math.log(6.4) / 27;
  const hz = Array.from({length:MELS + 2}, (_, i) => {
    const mel = 45.245640471924965 * i / (MELS + 1);
    return mel >= knee ? 1000 * Math.exp(log * (mel - knee)) : step * mel;
  });
  return Array.from({length:MELS}, (_, m) => {
    const row = [];
    for (let k = 0; k < BINS; k++){
      const f = k * 16000 / N;
      const weight = Math.min((f - hz[m]) / (hz[m + 1] - hz[m]), (hz[m + 2] - f) / (hz[m + 2] - hz[m + 1]));
      if (weight > 0) row.push([k, weight * 2 / (hz[m + 2] - hz[m])]);
    }
    return row;
  });
})();

export function logMel(samples){
  const audio = new Float32Array(samples.length + LEAD * 2);
  audio.set(samples, LEAD);
  const length = audio.length, at = i => audio[i < 0 ? -i : i >= length ? 2 * length - 2 - i : i];   // reflected edges
  const frames = Math.min(3000, Math.floor(length / HOP) >> 1 << 1);
  const mel = new Float32Array(MELS * frames), power = new Float64Array(BINS), frame = new Float64Array(N);
  let top = -Infinity;
  for (let t = 0; t < frames; t++){
    for (let i = 0; i < N; i++) frame[i] = at(t * HOP - N / 2 + i) * window_[i];
    for (let k = 0; k < BINS; k++){
      let re = 0, im = 0;
      for (let i = 0, phase = 0; i < N; i++){
        re += frame[i] * cos[phase]; im += frame[i] * sin[phase];
        if ((phase += k) >= N) phase -= N;
      }
      power[k] = re * re + im * im;
    }
    for (let m = 0; m < MELS; m++){
      let sum = 0;
      for (const [k, weight] of filters[m]) sum += weight * power[k];
      const value = Math.log10(Math.max(sum, 1e-10));
      mel[m * frames + t] = value;
      top = Math.max(top, value);
    }
  }
  for (let i = 0; i < mel.length; i++) mel[i] = (Math.max(mel[i], top - 8) + 4) / 4;
  return {mel, frames};
}

/* CTC best path: blank is 0, repeats are one symbol */
export function decode(logits, size){
  let heard = '', previous = 0;
  const probs = [];
  for (let t = 0; t < logits.length / size; t++){
    let best = 0;
    for (let i = 1; i < size; i++) if (logits[t * size + i] > logits[t * size + best]) best = i;
    if (best !== previous && best !== 0){ heard += PHONEMES[best - 1]; probs.push(Math.exp(logits[t * size + best])); }
    previous = best;
  }
  return {heard, probs};
}

const hex = buffer => [...new Uint8Array(buffer)].map(v => v.toString(16).padStart(2, '0')).join('');

async function model(){
  let store = null;
  try { store = await caches.open(STORE); } catch { /* private browsing: downloaded again next time */ }
  const kept = await store?.match(MODEL);
  if (kept) return kept.arrayBuffer();
  const res = await fetch(MODEL);
  if (!res.ok) throw new Error('model ' + res.status);
  const total = +res.headers.get('content-length') || 23173931, reader = res.body.getReader(), parts = [];
  let got = 0, told = -1;
  for (;;){
    const {done, value} = await reader.read();
    if (done) break;
    parts.push(value);
    got += value.length;
    const percent = Math.min(99, Math.floor(got / total * 100));
    if (percent >= told + 10){ told = percent; self.postMessage({progress:percent}); }
  }
  const bytes = await new Blob(parts).arrayBuffer();
  if (hex(await crypto.subtle.digest('SHA-256', bytes)) !== MODEL_SHA256) throw new Error('model changed');
  await store?.put(MODEL, new Response(bytes)).catch(() => {});
  return bytes;
}

let ort, session;
async function load(){
  const res = await fetch(LIBRARY[0], {integrity:'sha384-' + LIBRARY[1]});
  const url = URL.createObjectURL(new Blob([await res.arrayBuffer()], {type:'text/javascript'}));
  ort = await import(url);
  URL.revokeObjectURL(url);
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = ORT;
  session = await ort.InferenceSession.create(await model(), {executionProviders:['wasm']});
}

let queue = Promise.resolve();
if (typeof self !== 'undefined') self.onmessage = ({data}) => {
  queue = queue.then(async () => {
    if (data.load){
      await load();
      return self.postMessage({ready:true});
    }
    const {mel, frames} = logMel(data.samples);
    const out = await session.run({mel:new ort.Tensor('float32', mel, [1, 80, frames]),
      riwaya:new ort.Tensor('int64', BigInt64Array.from([0n]), [1])});       // Hafs
    const {data:logits, dims} = out.logprobs;
    self.postMessage({id:data.id, ...decode(logits, dims.at(-1))});
  }).catch(error => self.postMessage({id:data.id, error:String(error?.message || error)}));
};
