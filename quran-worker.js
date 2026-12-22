// Runs a Whisper model trained on Quran recitation (tarteel-ai/whisper-base-ar-quran, Apache-2.0),
// in the browser build published by iqbalaesthetic/Basira. The audio stays on the device.
const LIBRARY = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';
const MODEL = 'iqbalaesthetic/Basira', REVISION = '314f3d74186e1904b02d653868f6dd6870d5d744';
const BYTES = 107e6;                                   // all its files, for the progress shown

const ready = (async () => {
  const {pipeline, env} = await import(LIBRARY);
  env.allowLocalModels = false;
  const loaded = {};
  return pipeline('automatic-speech-recognition', MODEL, {revision:REVISION, dtype:'q8', device:'wasm',
    progress_callback: ({status, file, loaded:bytes}) => {
      if (status !== 'progress') return;
      loaded[file] = bytes;
      const sum = Object.values(loaded).reduce((a, b) => a + b, 0);
      postMessage({progress:Math.min(99, Math.floor(sum / BYTES * 100))});
    }});
})();
ready.then(() => postMessage({ready:true}), error => postMessage({error:String(error)}));
let queue = ready;
onmessage = ({data:{id, audio}}) => {
  queue = queue.then(async () => {
    const {text} = await (await ready)(audio);
    postMessage({id, text:text.trim()});
  }).catch(error => postMessage({error:String(error)}));
};
