/* 2027 급여·퇴직금·주휴수당 계산기 — 화면 조립 */
(function () {
  'use strict';

  var C = window.PayCalc;
  var state = { basis: 'monthly', tab: 'salary' };

  function $(id) { return document.getElementById(id); }

  function readNum(el) {
    if (!el) return 0;
    var v = String(el.value).replace(/[^\d]/g, '');
    return v ? parseInt(v, 10) : 0;
  }

  function comma(n) {
    return Math.round(n || 0).toLocaleString('ko-KR');
  }

  function won(n) {
    var v = Math.round(n || 0);
    return (v < 0 ? '-' : '') + Math.abs(v).toLocaleString('ko-KR') + '원';
  }

  function pct(v) {
    return (v * 100).toFixed(1) + '%';
  }

  function row(label, value, cls) {
    return '<li' + (cls ? ' class="' + cls + '"' : '') + '><span>' + label + '</span><b>' + value + '</b></li>';
  }

  /* ---------- 금액 입력 콤마 처리 ---------- */
  function bindMoney(el, onChange) {
    if (!el) return;
    el.addEventListener('input', function () {
      var raw = el.value;
      var caret = el.selectionStart == null ? raw.length : el.selectionStart;
      var digitsBefore = raw.slice(0, caret).replace(/[^\d]/g, '').length;
      var digits = raw.replace(/[^\d]/g, '').slice(0, 12);
      var formatted = digits ? parseInt(digits, 10).toLocaleString('ko-KR') : '';
      el.value = formatted;
      if (document.activeElement === el) {
        var pos = 0, seen = 0;
        while (pos < formatted.length && seen < digitsBefore) {
          if (/\d/.test(formatted.charAt(pos))) seen++;
          pos++;
        }
        el.setSelectionRange(pos, pos);
      }
      onChange();
    });
    el.addEventListener('blur', function () { onChange(); });
  }

  /* ---------- 탭 ---------- */
  function setTab(name, push) {
    state.tab = name;
    ['salary', 'severance', 'weekly'].forEach(function (t) {
      var btn = $('tab-btn-' + t);
      var panel = $('panel-' + t);
      var on = t === name;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
      panel.hidden = !on;
    });
    if (push && history.replaceState) history.replaceState(null, '', '#' + name);
    if (name === 'salary') calcSalary();
    if (name === 'severance') calcSeverance();
    if (name === 'weekly') calcWeekly();
  }

  /* ---------- 테마 ---------- */
  function initTheme() {
    var saved = null;
    try { saved = localStorage.getItem('paycalc-theme'); } catch (e) {}
    if (saved) document.documentElement.setAttribute('data-theme', saved);
    var btn = $('themeToggle');
    btn.addEventListener('click', function () {
      var root = document.documentElement;
      var current = root.getAttribute('data-theme');
      if (!current) {
        current = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      }
      var next = current === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('paycalc-theme', next); } catch (e) {}
      btn.setAttribute('aria-label', next === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환');
    });
  }

  /* ---------- 탭 1 : 월급 실수령액 ---------- */
  function calcSalary() {
    var amount = readNum($('payAmount'));
    var monthly = state.basis === 'annual' ? Math.round(amount / 12) : amount;
    var r = C.netPay({
      monthly: monthly,
      meal: readNum($('meal')),
      family: parseInt($('family').value, 10),
      children: parseInt($('children').value, 10),
      ratio: parseFloat($('ratio').value),
      employTotal: parseFloat($('employRate').value)
    });

    $('netMonthly').textContent = won(r.net);
    $('netSummary').textContent = state.basis === 'annual'
      ? '연봉 ' + won(r.annualGross) + ' 기준 · 월 세전 ' + won(r.gross)
      : '연봉 ' + won(r.annualGross) + ' 기준';
    $('netAnnual').textContent = won(r.annualNet);
    $('totalDeduction').textContent = won(r.deductions);
    $('deductionRate').textContent = r.gross > 0 ? pct(r.deductionRate) : '–';

    var html = '';
    html += row('세전 월급', won(r.gross));
    html += row('비과세 식대' + (r.mealCapped ? ' (20만원 한도 적용)' : ''), '−' + won(r.meal));
    html += row('과세 급여', won(r.taxable), 'is-total');
    html += row('국민연금 (5%)', '−' + won(r.pension));
    html += row('건강보험 (3.595%)', '−' + won(r.health));
    html += row('장기요양보험 (13.90%)', '−' + won(r.ltc));
    html += row('고용보험 (실업급여)', '−' + won(r.employ));
    html += row('소득세 (간이세액표)', '−' + won(r.incomeTax));
    html += row('지방소득세 (10%)', '−' + won(r.localTax));
    html += row('공제 합계', '−' + won(r.deductions), 'is-total');
    $('salaryRows').innerHTML = html;

    var warns = [];
    if (r.mealCapped) {
      warns.push('식대는 월 20만원까지만 비과세입니다. 초과분 ' + won(r.mealAsked - r.meal) + '은 과세 급여에 포함했습니다.');
    }
    if (r.gross > 0 && r.gross < C.RATES.minWage.monthly) {
      warns.push('2027년 최저임금 월 환산액 ' + won(C.RATES.minWage.monthly) + '(월 209시간)보다 ' + won(C.RATES.minWage.monthly - r.gross) + ' 낮습니다.');
    }
    if (r.net < 0) warns.push('공제액이 급여를 넘습니다. 입력값을 확인해 주세요.');
    var w = $('salaryWarn');
    if (warns.length) { w.hidden = false; w.textContent = warns.join(' '); }
    else { w.hidden = true; w.textContent = ''; }
  }

  /* ---------- 탭 2 : 퇴직금 ---------- */
  function calcSeverance() {
    var entry = $('entryDate').value;
    var exit = $('exitDate').value;
    var m3 = readNum($('m3a')) + readNum($('m3b')) + readNum($('m3c'));
    var days3 = C.threeMonthDays(exit);
    $('threeMonthDayLabel').textContent = days3 || '–';

    var r = C.severance({ entryDate: entry, exitDate: exit, months3: m3 });
    if (!r) {
      $('severanceAmount').textContent = '–';
      $('severanceSummary').textContent = '입사일과 퇴사일을 입력해 주세요.';
      $('avgDaily').textContent = '–';
      $('severanceTax').textContent = '–';
      $('severanceAfterTax').textContent = '–';
      $('severanceRows').innerHTML = '';
      $('severancePeriodHint').textContent = '';
      $('severanceWarn').hidden = true;
      return;
    }

    $('severanceAmount').textContent = won(r.amount);
    $('severanceSummary').textContent = '근속 ' + comma(r.totalDays) + '일 (' + r.years + '년) · 세후 ' + won(r.afterTax);
    $('avgDaily').textContent = won(r.avgDaily);
    $('severanceTax').textContent = won(r.taxTotal);
    $('severanceAfterTax').textContent = won(r.afterTax);

    var html = '';
    html += row('총 재직일수', comma(r.totalDays) + '일');
    html += row('근속연수 (1년 미만 올림)', r.years + '년');
    html += row('퇴직 전 3개월 임금 총액', won(r.months3));
    html += row('평균임금 산정기간', comma(r.threeMonthDays) + '일');
    html += row('1일 평균임금', won(r.avgDaily), 'is-total');
    html += row('퇴직금 (평균임금 × 30일 × 재직일수/365)', won(r.amount), 'is-total');
    html += row('근속연수공제', '−' + won(r.serviceDeduction));
    html += row('환산급여', won(r.converted));
    html += row('환산급여공제', '−' + won(r.convertedDeduction));
    html += row('과세표준', won(r.taxableBase), 'is-total');
    html += row('환산산출세액 (기본세율)', won(r.convertedTax));
    html += row('퇴직소득세', won(r.tax));
    html += row('지방소득세 (10%)', won(r.localTax));
    html += row('세금 합계', won(r.taxTotal), 'is-total');
    $('severanceRows').innerHTML = html;

    var st = C.serviceInfo(entry, exit);
    $('severancePeriodHint').textContent = entry && exit
      ? entry.replace(/-/g, '.') + ' ~ ' + exit.replace(/-/g, '.') + ' · 근속 ' + st.years + '년 ' + (st.months % 12) + '개월'
      : '';

    var warns = [];
    if (!r.eligible) {
      warns.push('계속 근로기간이 1년 미만(' + comma(r.totalDays) + '일)이면 법정 퇴직금 지급 대상이 아닙니다.');
    }
    var w = $('severanceWarn');
    if (warns.length) { w.hidden = false; w.textContent = warns.join(' '); }
    else { w.hidden = true; w.textContent = ''; }
  }

  /* ---------- 탭 3 : 주휴수당·시급 ---------- */
  function calcWeekly() {
    var r = C.weeklyHoliday({
      hourly: readNum($('hourly')),
      weeklyHours: readNum($('weeklyHours')),
      workDays: readNum($('workDays'))
    });

    $('holidayPay').textContent = won(r.holidayPay);
    $('holidaySummary').textContent = r.eligible
      ? '주 ' + r.weeklyHours + '시간 근무 기준 · 주휴 ' + (Math.round(r.holidayHours * 100) / 100) + '시간'
      : '주 15시간 미만은 주휴수당이 발생하지 않습니다.';
    $('weeklyMonthly').textContent = won(r.monthlyPay);
    $('weeklyAnnual').textContent = won(r.annualPay);
    $('holidayHours').textContent = (Math.round(r.holidayHours * 100) / 100) + '시간';

    var html = '';
    html += row('시급', won(r.hourly));
    html += row('1일 소정근로시간', (Math.round(r.dailyHours * 100) / 100) + '시간');
    html += row('1일 임금', won(r.dailyPay));
    html += row('주 소정근로 임금', won(r.weekWage));
    html += row('주휴수당', won(r.holidayPay));
    html += row('주급 합계 (주휴 포함)', won(r.weekTotal), 'is-total');
    html += row('월 환산 근로시간 (주휴 포함)', (Math.round(r.monthlyHours * 10) / 10) + '시간');
    html += row('월급 (주휴 포함)', won(r.monthlyPay), 'is-total');
    html += row('연봉 환산', won(r.annualPay));
    html += row('2027년 최저임금 주휴 포함 월급', won(r.minMonthlyWithHoliday));
    $('weeklyRows').innerHTML = html;

    var warns = [];
    if (!r.eligible) warns.push('주 소정근로시간이 15시간 미만이면 주휴수당 지급 의무가 없습니다.');
    if (r.shortfall) warns.push('2027년 최저임금 10,700원보다 ' + won(r.minWageGap) + ' 낮습니다. 최저임금 미달입니다.');
    var w = $('weeklyWarn');
    if (warns.length) { w.hidden = false; w.textContent = warns.join(' '); }
    else { w.hidden = true; w.textContent = ''; }

    calcReverse();
  }

  function calcReverse() {
    var m = readNum($('revMonthly'));
    var r = C.hourlyFromMonthly(m);
    var html = '';
    html += row('시급 (월 209시간 기준)', won(Math.round(r.hourly209)) + ' · ' + (Math.round(r.hourly209 * 100) / 100).toLocaleString('ko-KR') + '원');
    html += row('일급 (8시간)', won(r.daily8));
    html += row('연봉 환산', won(r.annual));
    html += row('최저임금 대비', r.belowMinWage ? '미달' : '충족', r.belowMinWage ? 'is-total' : '');
    $('revRows').innerHTML = html;
  }

  /* ---------- 초기화 ---------- */
  function init() {
    initTheme();

    // 기본 날짜: 퇴사일 오늘, 입사일 5년 전
    var today = new Date();
    var iso = function (d) {
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    };
    if (!$('exitDate').value) $('exitDate').value = iso(today);
    var entry = new Date(today.getFullYear() - 5, today.getMonth(), today.getDate());
    if (!$('entryDate').value) $('entryDate').value = iso(entry);

    // 탭 버튼
    ['salary', 'severance', 'weekly'].forEach(function (t) {
      $('tab-btn-' + t).addEventListener('click', function () { setTab(t, true); });
    });

    // 금액 입력
    bindMoney($('payAmount'), calcSalary);
    bindMoney($('meal'), calcSalary);
    bindMoney($('m3a'), calcSeverance);
    bindMoney($('m3b'), calcSeverance);
    bindMoney($('m3c'), calcSeverance);
    bindMoney($('hourly'), calcWeekly);
    bindMoney($('revMonthly'), calcReverse);

    ['family', 'children', 'ratio', 'employRate'].forEach(function (id) {
      $(id).addEventListener('change', calcSalary);
    });
    ['entryDate', 'exitDate'].forEach(function (id) {
      $(id).addEventListener('change', calcSeverance);
    });
    ['weeklyHours', 'workDays'].forEach(function (id) {
      $(id).addEventListener('input', calcWeekly);
    });

    // 금액 기준 전환
    var basisAmount = { monthly: 3000000, annual: 36000000 };
    document.querySelectorAll('.seg[data-basis]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var basis = btn.getAttribute('data-basis');
        if (basis === state.basis) return;
        var current = readNum($('payAmount'));
        // 기준을 바꾸면 같은 금액을 12로 환산해 유지
        var next = basis === 'annual' ? current * 12 : Math.round(current / 12);
        state.basis = basis;
        document.querySelectorAll('.seg[data-basis]').forEach(function (b) {
          var on = b === btn;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        $('payAmountLabel').textContent = basis === 'annual' ? '세전 연봉' : '세전 월급';
        $('payAmount').value = next.toLocaleString('ko-KR');
        calcSalary();
      });
    });

    // 금액 빠른 선택
    document.querySelectorAll('#payChips button').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var v = parseInt(btn.getAttribute('data-amount'), 10);
        $('payAmount').value = (state.basis === 'annual' ? v * 12 : v).toLocaleString('ko-KR');
        calcSalary();
      });
    });
    document.querySelectorAll('#hourlyChips button').forEach(function (btn) {
      btn.addEventListener('click', function () {
        $('hourly').value = parseInt(btn.getAttribute('data-amount'), 10).toLocaleString('ko-KR');
        calcWeekly();
      });
    });

    var hash = (location.hash || '').replace('#', '');
    setTab(['salary', 'severance', 'weekly'].indexOf(hash) >= 0 ? hash : 'salary', false);
    calcSalary();
    calcSeverance();
    calcWeekly();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
