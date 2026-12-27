/* Page counter for the site's own pages. Europe is asked first; the answer is shared with the reader. */
(function(){
  var KEY = 'qtv.consent', src = document.currentScript.src;
  var local = /^(localhost|127\.|\[::1\])/.test(location.hostname);
  // Cloudflare cannot count a press, so the links that open the reader or get the app go to PostHog
  var counting = false;
  function presses(){
    var visit = 's' + Date.now().toString(36) + Math.random().toString(36).slice(2);
    addEventListener('click', function (e){
      var link = e.target && e.target.closest && e.target.closest('a[href]');
      var href = link ? link.getAttribute('href') : '';
      var target = /^(app[/]|[/]$)/.test(href) ? 'reader' : /play[.]google[.]com/.test(href) ? 'play' : '';
      var off = false;
      try { off = localStorage.getItem('qtv.stats.v2') === '0'; } catch (x){}
      if (!target || off) return;
      fetch('https://eu.i.posthog.com/i/v0/e/', {
        method: 'POST', keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({api_key: 'phc_kW9992Xv2BJNp8FfmkvVKd99uYmYdV4NmTZeeMLwrrHn', // gitleaks:allow
          event: 'site_click', distinct_id: visit, properties: {t: target, $host: location.host,
            $pathname: location.pathname, $process_person_profile: false}})
      }).catch(function(){});
    }, true);
  }
  function count(){
    if (counting) return;
    counting = true;
    presses();
    var beacon = document.createElement('script');
    beacon.src = 'https://static.cloudflareinsights.com/beacon.min.js';
    beacon.setAttribute('data-cf-beacon', '{"token":"4bd926f1348244c99c99ca079d851b28"}'); // gitleaks:allow
    document.head.appendChild(beacon);
  }
  if (navigator.doNotTrack === '1' || (local && !window.QTV_STATS_FORCE)) return;
  var zone = '';
  try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e){}
  var answer = null;
  try { answer = localStorage.getItem(KEY); } catch (e){}
  if (answer === '0') return;
  // as in the reader: every clock asks first except a US one
  if (answer === '1' || /^(US[/]|Pacific[/]Honolulu$|America[/](New_York|Detroit|Chicago|Denver|Phoenix|Los_Angeles|Anchorage|Juneau|Sitka|Yakutat|Nome|Adak|Metlakatla|Boise|Menominee|Indianapolis|Louisville|Indiana[/]|Kentucky[/]|North_Dakota[/]))/.test(zone)) return count();

  var lang = document.documentElement.lang;
  var words = lang === 'tr' ? ['Siteyi geliştirmek için ziyaretinizi ve bastığınız açma/indirme bağlantılarını anonim olarak sayabilir miyiz?', 'Gizlilik politikası', 'Kabul', 'Reddet']
    : lang !== 'en' ? ['هل نحصي زيارتك وضغطك على روابط الفتح والتنزيل بلا تعريف بك، لتحسين الموقع؟', 'سياسة الخصوصية', 'قبول', 'رفض']
                 : ['May we count your visit and the open and download links you press, anonymously, to improve the site?', 'Privacy policy', 'Accept', 'Reject'];
  // Europe: neither answer may stand out, so both buttons look the same there
  var same = !zone || /^(Europe|Arctic)[/]|^Atlantic[/](Azores|Canary|Faroe|Madeira|Reykjavik)|^Africa[/]Ceuta|^Asia[/](Nicosia|Famagusta)/.test(zone);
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
      (choice === '1' || same ? 'background:#c9a227;color:#14161f;font-weight:700;flex:1' : 'background:none;color:inherit');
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
