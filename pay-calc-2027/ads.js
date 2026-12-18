/* ================================================================
 * 2027 급여·퇴직금·주휴수당 계산기 — 광고 슬롯 로더
 * ----------------------------------------------------------------
 * 광고를 켜려면 아래 AD_CONFIG의 빈 문자열("")만 채우면 됩니다.
 *   ① 구글 애드센스 — adsenseClient에 게시자 ID(ca-pub-...)를 넣으면
 *      상단·하단 슬롯이 자동으로 생성됩니다. (광고 단위 ID를 따로 쓰려면
 *      adsenseSlotTop / adsenseSlotBottom에 숫자 광고단위 ID를 넣으세요.
 *      광고 단위 ID를 비워 두면 게시자 ID만으로 애드센스 자동 광고가 로드됩니다.)
 *   ② 카카오 애드핏 — adfitUnitTop / adfitUnitBottom에 광고 단위 ID(DAN-...)를 넣습니다.
 * 우선순위는 애드센스 → 애드핏입니다. 둘 다 비어 있으면 외부 스크립트를
 * 전혀 불러오지 않고 광고 영역은 hidden 상태라 빈 여백이 생기지 않습니다.
 * 가짜·임시 ID는 넣지 마세요. 실제 발급받은 ID만 사용합니다.
 * ================================================================ */
window.AD_CONFIG = {
  adsenseClient: "",       // 예: "ca-pub-1234567890123456"
  adsenseSlotTop: "",      // 예: "1234567890" (비우면 자동 광고만)
  adsenseSlotBottom: "",   // 예: "9876543210"
  adfitUnitTop: "",        // 예: "DAN-xxxxxxxxxxxx"
  adfitUnitBottom: "",     // 예: "DAN-yyyyyyyyyyyy"
  adfitWidth: 320,
  adfitHeight: 100
};

(function () {
  'use strict';

  var cfg = window.AD_CONFIG || {};
  function str(v) { return (typeof v === 'string') ? v.trim() : ''; }

  var adsenseClient = str(cfg.adsenseClient);
  var adsenseSlotTop = str(cfg.adsenseSlotTop);
  var adsenseSlotBottom = str(cfg.adsenseSlotBottom);
  var adfitUnitTop = str(cfg.adfitUnitTop);
  var adfitUnitBottom = str(cfg.adfitUnitBottom);

  var loaded = { adsense: false, adfit: false };

  function addScript(src, id, crossOrigin) {
    if (document.getElementById(id)) return;
    var s = document.createElement('script');
    s.id = id;
    s.async = true;
    s.src = src;
    if (crossOrigin) s.crossOrigin = 'anonymous';
    document.head.appendChild(s);
  }

  function ensureAdsenseScript() {
    if (loaded.adsense || !adsenseClient) return;
    window.adsbygoogle = window.adsbygoogle || [];
    addScript(
      'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(adsenseClient),
      'pc-adsense-js',
      true
    );
    loaded.adsense = true;
  }

  function ensureAdfitScript() {
    if (loaded.adfit) return;
    addScript('https://t1.daumcdn.net/kas/static/ba.min.js', 'pc-adfit-js', false);
    loaded.adfit = true;
  }

  function mountAdsense(slot, slotId) {
    var ins = document.createElement('ins');
    ins.className = 'adsbygoogle';
    ins.style.display = 'block';
    ins.setAttribute('data-ad-client', adsenseClient);
    ins.setAttribute('data-ad-slot', slotId);
    ins.setAttribute('data-ad-format', 'auto');
    ins.setAttribute('data-full-width-responsive', 'true');
    slot.appendChild(ins);
    ensureAdsenseScript();
    (window.adsbygoogle = window.adsbygoogle || []).push({});
  }

  function mountAdfit(slot, unitId) {
    var ins = document.createElement('ins');
    ins.className = 'kakao_ad_area';
    ins.style.display = 'none';
    ins.setAttribute('data-ad-unit', unitId);
    ins.setAttribute('data-ad-width', String(cfg.adfitWidth || 320));
    ins.setAttribute('data-ad-height', String(cfg.adfitHeight || 100));
    slot.appendChild(ins);
    ensureAdfitScript();
  }

  function init() {
    var slots = document.querySelectorAll('[data-ad-slot]');
    if (!slots.length) return;

    var anySlotUnit = adsenseSlotTop || adsenseSlotBottom || adfitUnitTop || adfitUnitBottom;

    Array.prototype.forEach.call(slots, function (slot) {
      // 광고 코드를 직접 붙여넣은 경우: 자동 생성을 건너뛰고 그대로 보여 줍니다.
      if (slot.children.length > 0) {
        slot.hidden = false;
        return;
      }

      var name = slot.getAttribute('data-ad-slot'); // "top" | "bottom"
      var adsenseSlotId = name === 'top' ? adsenseSlotTop : adsenseSlotBottom;
      var adfitUnitId = name === 'top' ? adfitUnitTop : adfitUnitBottom;

      try {
        if (adsenseClient && adsenseSlotId) {
          mountAdsense(slot, adsenseSlotId);
          slot.hidden = false;
        } else if (adfitUnitId) {
          mountAdfit(slot, adfitUnitId);
          slot.hidden = false;
        }
        // 설정이 없으면 hidden 그대로 → 빈 여백 없음
      } catch (e) {
        slot.hidden = true;
      }
    });

    // 광고 단위 없이 게시자 ID만 설정한 경우: 애드센스 자동 광고 스크립트만 로드
    if (adsenseClient && !anySlotUnit) ensureAdsenseScript();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
