// Optional mistake notes beside تسميع (trial), from Tilawa running on the device. Off unless the page
// sets QTV_TILAWA (the address of its browser module) and the reader opted in.
const tr = text => window.t ? window.t(text) : text;
const log = (...parts) => console.info('[tilawa]', ...parts);   // why a session did or did not report
// the تسميع mode last picked: 'hifz' (default, no Tilawa), 'tilawa' (open page) or 'both'
export function tasmeeMode(){
  if (window.QTV_NEEDS_KEY && !window.QTV_QURANLAB_KEY) return 'hifz';
  if (!window.QTV_TILAWA) return 'hifz';
  let mode;  try { mode = localStorage.getItem('qtv.tasmeeMode'); } catch { return 'hifz'; }
  return mode === '"tilawa"' ? 'tilawa' : mode === '"both"' ? 'both' : 'hifz';
}

let opened;                                  // one engine per page
const open = onProgress => opened ??= (async () => {
  const {createTilawa} = await import(window.QTV_TILAWA);
  let shown = -1;
  return createTilawa({
    telemetry:false,                         // no usage counts leave the device
    onProgress:({stage, fraction}) => {
      const percent = Math.floor(fraction * 4) * 25;
      if (stage === 'model' && percent > shown){ shown = percent; onProgress?.(percent); }
    }
  });
})().catch(error => { opened = null; throw error; });

/* One engine session while the microphone is on. `passage` is {from:{surah,ayah}, to:{surah,ayah}}; `onWord` hears
   where the reciter is, `onMistake` each confirmed mistake. Returns a stop that resolves once every one is decided. */
const AUDIO = {channelCount:1, echoCancellation:false, noiseSuppression:false, autoGainControl:false};
// pronunciation: Tilawa's own تلاوة notes. onStream: share the microphone, so another model hears the same.
export function listenForTilawa({passage, pronunciation = true, notice, onListening, onProgress, onStream, onWord, onMistake, onFail}){
  let stopped = false, mic = null, session = null, done = null, prepared = null, stream = null, deaf = false;
  let at = null, peak = -120;                  // for the log: how far it followed, how loud the microphone was
  const ready = (async () => {
    log('loading');
    const tilawa = await open(onProgress);
    if (stopped) return;
    session = tilawa.startMemorization(passage, {pronunciation, confirm:{after:'next-word'}});
    window.QTV_TILAWA_SESSION?.(session);      // the local trial's recorder, when it is on
    session.subscribe(event => {
      if (event.type === 'position' && event.state === 'locked' && event.observed[0]) onWord(at = event.observed[0].word);
      if (event.type !== 'checker') return;
      if (event.state === 'confirmed') onMistake(event.location, event.errorClass);      // final: never withdrawn
      log(event.state, event.errorClass, JSON.stringify(event.location), 'expected', event.expected, 'heard', event.observed, 'confidence', event.confidence?.toFixed(2));
    });
    // our own stream, so it can be silenced while a word plays and shared with a second model
    const context = new AudioContext();
    try {
      stream = await navigator.mediaDevices.getUserMedia({audio:AUDIO});
    } catch (error) {
      context.close().catch(() => {});
      throw error;
    }
    prepared = {context, stream:Promise.resolve(stream),
      release(){ stream.getTracks().forEach(track => track.stop()); context.close().catch(() => {}); }};
    if (stopped) return;  // stop owns cleanup once ready settles
    deafen(deaf);
    onStream?.(stream);
    mic = await tilawa.listen(session, {prepared, onLevel:db => { peak = Math.max(peak, db); }});
    if (stopped) return;
    log('listening', JSON.stringify(passage));
    onListening();
  })().catch(error => {
    console.warn('[tilawa]', 'failed', error.name, error.message);
    if (stopped) return;
    stopped = true;
    notice(tr('تعذّر تشغيل ملاحظات التلاوة'));
    mic?.stop();
    prepared?.release();
    session?.dispose();
    onFail(error);
  });
  function deafen(on){
    deaf = on;
    stream?.getAudioTracks().forEach(track => { track.enabled = !on; });
  }
  const stop = () => done ??= (async () => {
    if (stopped) return;
    stopped = true;
    // a download still running is left to finish for next time
    if (!session) return;
    await ready;
    if (mic) await mic.stop(); else { prepared?.release(); session.dispose(); }
    log('ended', JSON.stringify({reached:at, loudest:Math.round(peak)}));
  })().catch(error => console.warn('[tilawa]', 'failed', error.name, error.message));
  stop.deafen = deafen;
  return stop;
}
