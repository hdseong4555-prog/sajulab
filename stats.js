/* 30초 사주 노트(sajulab) 방문·클릭 통계 (v1) — saju30.netlify.app/stats.js와 같은 요청 형식.
   개인정보(이름·생년월일·시간·성별·질문·연락처)는 보내지 않습니다.
   요청: https://saju30.netlify.app/n.txt?e=<event>&p=apply&f=<from>&s=<sid>&t=<epoch초>&v=1&src=sajulab
   → saju30 Netlify 요청 로그에만 남습니다. */
(function () {
  try {
    var q = new URLSearchParams(location.search);
    var it = q.get('internal');
    if (it === '1') localStorage.setItem('s30_internal', '1');
    if (it === '0') localStorage.removeItem('s30_internal');
    var off = localStorage.getItem('s30_internal') === '1' || navigator.webdriver === true || /bot|crawl|spider|headless|lighthouse|preview/i.test(navigator.userAgent || '');
    var ss = window.sessionStorage;
    var sid = ss.getItem('s30_sid');
    if (!sid) { sid = Math.random().toString(36).slice(2, 10); ss.setItem('s30_sid', sid); }
    var clean = function (x) { return String(x || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 20); };
    var from = ss.getItem('s30_from');
    if (!from) {
      from = clean(q.get('from'));
      if (!from) {
        var h = '';
        try { h = document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) {}
        if (!h) from = 'direct';
        else if (h === location.hostname) from = 'site';
        else {
          var m = h.match(/(naver|youtube|youtu|google|daum|kakao|instagram|threads|tiktok|facebook|bing|tistory)/i);
          from = m ? m[1].toLowerCase().replace('youtu', 'youtube') : clean(h.replace(/^www\./, '').split('.')[0]);
        }
      }
      ss.setItem('s30_from', from);
    }
    var BASE = 'https://saju30.netlify.app/n.txt';
    function send(e, w) {
      if (off) return;
      var url = BASE + '?e=' + encodeURIComponent(clean(e)) + '&p=apply&f=' + encodeURIComponent(from) + '&s=' + sid + (w ? '&w=' + encodeURIComponent(clean(w)) : '') + '&t=' + Math.floor(Date.now() / 1000) + '&v=1&src=sajulab';
      try { fetch(url, { method: 'GET', mode: 'no-cors', keepalive: true, cache: 'no-store', credentials: 'omit' }); } catch (x) {}
    }
    window.S30T = function (e, w) { send(e, w); };
    var start = function () {
      if (ss.getItem('s30_pv_apply')) return;
      ss.setItem('s30_pv_apply', '1');
      setTimeout(function () { send('pv'); }, 300);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
    document.addEventListener('click', function (ev) {
      var a = ev.target && ev.target.closest ? ev.target.closest('a,button') : null;
      if (!a) return;
      var href = a.getAttribute('href') || '';
      if (/mkt\.shopping\.naver\.com|smartstore\.naver\.com/.test(href)) send('shop_click', a.getAttribute('data-shop') || 'apply');
      else if (/daangn\.com|karrot/.test(href)) send('daangn_click', a.getAttribute('data-shop') || 'apply');
      else if (/^https:\/\/saju30\.netlify\.app\/?(\?|$)/.test(href)) send('free_click', 'apply');
    }, true);
  } catch (err) {}
})();
