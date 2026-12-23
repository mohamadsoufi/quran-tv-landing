/* Page counter for the site's own pages. Europe is asked first; the answer is shared with the reader. */
(function(){
  var KEY = 'qtv.consent', src = document.currentScript.src;
  var local = /^(localhost|127\.|\[::1\])/.test(location.hostname);
  function count(){
    var beacon = document.createElement('script');
    beacon.src = 'https://static.cloudflareinsights.com/beacon.min.js';
    beacon.setAttribute('data-cf-beacon', '{"token":"4bd926f1348244c99c99ca079d851b28"}'); // gitleaks:allow
    document.head.appendChild(beacon);
    pageview();
  }
  // the same anonymous page view the reader sends, so PostHog sees the whole site
  function pageview(){
    try { if (localStorage.getItem('qtv.stats.v2') === '0' && answer !== '1') return; } catch (e){}
    var visit = 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2), from = '$direct';
    try { if (document.referrer) from = new URL(document.referrer).hostname; } catch (e){}
    try {
      fetch('https://eu.i.posthog.com/i/v0/e/', {
        method: 'POST', keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ api_key: 'phc_kW9992Xv2BJNp8FfmkvVKd99uYmYdV4NmTZeeMLwrrHn', // gitleaks:allow
          event: '$pageview', distinct_id: visit, properties: {
            $process_person_profile: false, $lib: 'web', $referring_domain: from, $host: location.host,
            $pathname: location.pathname, $current_url: location.origin + location.pathname } })
      }).catch(function(){});
    } catch (e){}
  }
  if (navigator.doNotTrack === '1' || (local && !window.QTV_STATS_FORCE)) return;
  var zone = '';
  try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e){}
  var answer = null;
  try { answer = localStorage.getItem(KEY); } catch (e){}
  if (answer === '0') return;
  if (answer === '1' || (zone && !/^(Europe|Arctic)\/|^Atlantic\/(Azores|Canary|Faroe|Madeira|Reykjavik)|^Africa\/Ceuta|^Asia\/(Nicosia|Famagusta)/.test(zone))) return count();

  var ar = document.documentElement.lang !== 'en';
  var words = ar ? ['هل نحصي زيارتك بلا تعريف بك، لتحسين الموقع؟', 'سياسة الخصوصية', 'موافق', 'لا، شكرًا']
                 : ['May we count your visit anonymously, to improve the site?', 'Privacy policy', 'OK', 'No thanks'];
  var box = document.createElement('div');
  box.id = 'consent';
  box.setAttribute('role', 'region');
  box.setAttribute('aria-label', words[1]);
  box.style.cssText = 'position:fixed;z-index:2147483647;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));' +
    'max-width:520px;margin:0 auto;display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;padding:12px;' +
    'border-radius:14px;background:#14161f;color:#f4efe2;border:1px solid #c9a227;font:15px/1.5 system-ui,sans-serif;text-align:center';
  var text = document.createElement('span'), link = document.createElement('a');
  text.style.flexBasis = '100%';
  text.textContent = words[0] + ' ';
  link.href = new URL('privacy.html', src).href;
  link.style.color = '#e6c65c';
  link.textContent = words[1];
  text.appendChild(link);
  box.appendChild(text);
  ['1', '0'].forEach(function (choice, i){
    var button = document.createElement('button');
    button.type = 'button';
    button.textContent = words[2 + i];
    button.style.cssText = 'min-height:44px;padding:0 18px;border-radius:10px;border:1px solid #c9a227;font:inherit;' +
      (choice === '1' ? 'background:#c9a227;color:#14161f;font-weight:700;flex:1' : 'background:none;color:inherit');
    button.onclick = function (){
      answer = choice;
      try {
        localStorage.setItem(KEY, choice);
        if (choice === '1') localStorage.setItem('qtv.stats.v2', '1');
      } catch (e){}
      box.remove();
      if (choice === '1') count();
    };
    box.appendChild(button);
  });
  document.body.appendChild(box);
})();
