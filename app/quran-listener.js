// تسميع's second opinion: the Quran model hears the same recitation as the browser's voice typing.
// The model is downloaded only when a reader who chose it starts تسميع; the browser keeps it after.
const BLOCK = 2048;                                    // 128 ms of 16 kHz sound
let worker, ready, ids = 0, report = () => {};
const waiting = new Map();

function load(){
  return ready ||= new Promise((done, failed) => {
    worker = new Worker(new URL('./quran-worker.js?v=4a21529dcaa024a7', import.meta.url), {type:'module'});
    const fail = error => {
      worker.terminate();
      ready = null;
      waiting.forEach(answer => answer(null));
      waiting.clear();
      failed(error);
    };
    worker.onerror = () => fail(Error('worker'));
    worker.onmessage = ({data}) => {
      if (data.progress !== undefined) report(data.progress);
      else if (data.ready) done();
      else if (data.error) fail(Error(data.error));
      else { waiting.get(data.id)?.(data.text); waiting.delete(data.id); }
    };
  });
}

// Call from a tap: the audio context may not start later. Returns a function that stops listening.
export function listenToQuran({onText, onProgress, onReady, onFail}){
  let stopped = false, context, stream, node;
  const stop = () => {
    stopped = true;
    if (node) node.onaudioprocess = null;
    stream?.getTracks().forEach(track => track.stop());
    context?.close().catch(() => {});
  };
  const fail = error => {
    if (stopped) return;
    stop();
    console.warn('[prayer] Quran model stopped:', error?.message);
    onFail();
  };
  (async () => {
    context = new AudioContext({sampleRate:16000});
    context.resume().catch(() => {});
    report = onProgress;
    await load();
    if (stopped) return;
    stream = await navigator.mediaDevices.getUserMedia({audio:true});     // only once it can listen
    if (stopped) return stream.getTracks().forEach(track => track.stop());
    let blocks = [], peak = .02;
    // a finished phrase goes to the model; `again` keeps its end for the next one, when it was cut
    const send = (count, again = 0) => {
      const part = blocks.slice(0, count);
      blocks.splice(0, count - again);
      if (Math.max(...part.map(block => block.level)) < .006) return;      // silence
      const audio = new Float32Array(part.length * BLOCK), id = ++ids;
      part.forEach((block, i) => audio.set(block.data, i * BLOCK));
      waiting.set(id, text => {
        if (text === null) return fail(Error('model'));
        if (!stopped && text) onText(text);
      });
      worker.postMessage({id, audio}, [audio.buffer]);
    };
    // shortcut: ScriptProcessor is deprecated; move to an AudioWorklet if a browser drops it
    node = context.createScriptProcessor(BLOCK, 1, 1);
    const silent = context.createGain();
    silent.gain.value = 0;
    context.createMediaStreamSource(stream).connect(node);
    node.connect(silent).connect(context.destination);
    node.onaudioprocess = ({inputBuffer}) => {
      const data = inputBuffer.getChannelData(0).slice(), level = Math.hypot(...data) / Math.sqrt(data.length);
      blocks.push({data, level});
      peak = Math.max(level, peak * .995);
      const quiet = block => block.level < Math.max(.004, peak * .12);
      if (blocks.length >= 20 && blocks.slice(-3).every(quiet)) send(blocks.length);       // a pause
      else if (blocks.length >= 156){                                       // 20 s with none
        let cut = 93;
        for (let i = 94; i < 156; i++) if (blocks[i].level < blocks[cut].level) cut = i;
        send(cut + 1, 16);
      }
    };
    onReady();
  })().catch(fail);
  return stop;
}
