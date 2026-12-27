'use strict';

/* Lock-screen controls: the surah, ayah and reciter on the lock screen, previous and
   next ayah, and in the Android app a button that says the ayah again. The player
   (recitation.js) reports through qtvLockScreen and obeys qtvPlayerKey. */
(() => {
  const ID = 'lock-screen-controls';
  const KEYS = {play: 'play', pause: 'pause', stop: 'stop', previoustrack: 'prev', nexttrack: 'next'};
  let now = null, claimed = false;

  const native = () => window.QtvPlayerNative;
  const added = () => !!(window.qtvTools && qtvTools.has(ID));

  // browsers, iPhone included, draw the lock screen themselves from the Media Session
  function browser(on){
    const media = navigator.mediaSession;
    if (!media || !window.MediaMetadata || (now && now.mode === 'loading')) return;
    const show = on && !!now && now.mode !== 'idle';
    if (!show && !claimed) return;
    claimed = show;
    for (const action in KEYS){
      try { media.setActionHandler(action, show ? () => window.qtvPlayerKey(KEYS[action]) : null); }
      catch (unknown) { /* this browser has no such button */ }
    }
    media.metadata = show ? new MediaMetadata({title: title(), artist: now.voice,
      artwork: [{src: 'icons/quran-launch.png', sizes: '512x512', type: 'image/png'}]}) : null;
    media.playbackState = show ? now.mode : 'none';
  }
  function title(){
    return now.ayah ? now.surah + ' · ' + ayahLabel(now.ayah) : now.surah;
  }
  window.qtvLockScreen = state => {
    now = state;
    const on = added();
    if (!native()){ browser(on); return on; }
    if (on) native().steps(now.mode, title(), now.voice);
    return on;
  };
  // added or removed while something plays: the lock screen follows at once
  addEventListener('qtv-tools', () => {
    if (!now) return;
    if (!native()) browser(added());
    else if (added()) native().steps(now.mode, title(), now.voice);
    else native().state(now.mode, now.surah, now.voice);
  });

  qtvTool({
    id: ID,
    name: ['أزرار شاشة القفل', 'Lock-screen controls', 'Kilit ekranı düğmeleri'],
    line: ['تنقّل بين الآيات والشاشة مقفلة', 'Move between ayat while the screen is locked', 'Ekran kilitliyken âyetler arasında geçiş'],
    category: 'phone',
    icon: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    launch: '2026-12-27',
    needs: () => !!(native() || navigator.mediaSession),
    strings: [
      ['شغّل التلاوة ثم اقفل الشاشة: ترى السورة والآية والقارئ، وتوقف وتتابع وتنتقل إلى الآية السابقة أو التالية.',
        'Start a recitation, then lock the screen: you see the surah, ayah and reciter, and you can pause, resume and go to the previous or next ayah.',
        'Tilaveti başlatıp ekranı kilitleyin: sûre, âyet ve okuyucu görünür; duraklatabilir, sürdürebilir, önceki veya sonraki âyete geçebilirsiniz.'],
      ['وزر «أعد الآية» يعيدها من أولها.', 'The “Repeat ayah” button says the ayah again from its start.', '“Âyeti tekrarla” düğmesi âyeti baştan okur.'],
      ['شكل الأزرار يختلف من جهاز إلى آخر.', 'How the buttons look differs from one device to another.', 'Düğmelerin görünümü cihazdan cihaza değişir.'],
    ],
    css: '.tool-lock-screen-controls p{margin:0 0 12px;line-height:1.7;color:var(--ink)}',
    open(){
      qtvTools.show(ID, '<p>' + escHTML(t('شغّل التلاوة ثم اقفل الشاشة: ترى السورة والآية والقارئ، وتوقف وتتابع وتنتقل إلى الآية السابقة أو التالية.')) + '</p>' +
        (native() ? '<p>' + escHTML(t('وزر «أعد الآية» يعيدها من أولها.')) + '</p>' : '') +
        '<p>' + escHTML(t('شكل الأزرار يختلف من جهاز إلى آخر.')) + '</p>');
    },
  });
})();
