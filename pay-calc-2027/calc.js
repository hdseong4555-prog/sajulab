/* 2027 급여·퇴직금·주휴수당 계산 엔진
 * 순수 함수만 담았습니다(DOM 접근 없음). table.js의 간이세액표를 사용합니다.
 * 기준: 2027년 적용 최저임금 고시(고용노동부고시 제2026-60호), 2027년 4대보험 요율,
 *       소득세법 시행령 별표2 근로소득 간이세액표(2026.2.27. 개정), 소득세법 제48조(퇴직소득공제)
 */
(function (root) {
  'use strict';

  var RATES = {
    year: 2027,
    pension: { worker: 0.05, total: 0.10, minBase: 410000, maxBase: 6590000 },
    health: { worker: 0.03595, total: 0.0719, maxWorker: 4591740 },
    ltc: { ofHealth: 0.1390, ofIncome: 0.009994 },
    employ: { current: 0.018, reform: 0.020 },
    nonTaxMealLimit: 200000,
    minWage: { hourly: 10700, daily: 85600, monthly: 2236300, monthlyHours: 209 }
  };

  var WEEKS_PER_MONTH = 365 / 7 / 12; // 4.3452주
  var MONTHLY_HOURS_40 = 209; // 주 40시간 + 주휴 8시간 기준 월 환산시간(고시 기준)

  // 10원 미만 절사. 부동소수 오차(예: 0.018을 곱해 25,199.9999…)로 10원이 깎이지 않도록 보정
  function floor10(n) { return Math.floor((n + 1e-6) / 10) * 10; }

  /* ---------- 근로소득 간이세액표 ---------- */
  var TABLE = null;
  function tableData() {
    if (!TABLE) {
      TABLE = root.PAY_TAX_TABLE.split(';').map(function (row) {
        return row.split(',').map(Number);
      });
    }
    return TABLE;
  }

  // 과세 월급여(원) → 표의 행 번호. 770천원 미만은 -1(세액 0), 1,000만원 이상은 646(1,000만원 행)
  function rowIndex(monthly) {
    if (monthly < 770000) return -1;
    if (monthly < 1500000) return Math.floor((monthly - 770000) / 5000);
    if (monthly < 3000000) return 146 + Math.floor((monthly - 1500000) / 10000);
    if (monthly < 10000000) return 296 + Math.floor((monthly - 3000000) / 20000);
    return 646;
  }

  // 공제대상가족 수(1~11명). 11명 초과는 별표2 비고 4에 따라 10명·11명 세액 차액으로 연장
  function familyTax(row, family) {
    var f = Math.max(1, Math.floor(family || 1));
    if (f <= 11) return row[f - 1];
    return row[10] - (row[9] - row[10]) * (f - 11);
  }

  // 월급여 1,000만원 초과 구간의 표 산식(별표2 비고 6)
  function highIncomeTax(base10k, monthly) {
    if (monthly <= 14000000) return base10k + Math.floor((monthly - 10000000) * 0.98 * 0.35) + 25000;
    if (monthly <= 28000000) return base10k + 1397000 + Math.floor((monthly - 14000000) * 0.98 * 0.38);
    if (monthly <= 30000000) return base10k + 6610600 + Math.floor((monthly - 28000000) * 0.98 * 0.40);
    if (monthly <= 45000000) return base10k + 7394600 + Math.floor((monthly - 30000000) * 0.40);
    if (monthly <= 87000000) return base10k + 13394600 + Math.floor((monthly - 45000000) * 0.42);
    return base10k + 31034600 + Math.floor((monthly - 87000000) * 0.45);
  }

  // 8~20세 자녀 세액공제(별표2 비고 3)
  function childCredit(children) {
    var c = Math.max(0, Math.floor(children || 0));
    if (c <= 0) return 0;
    if (c === 1) return 20830;
    if (c === 2) return 45830;
    return 45830 + 33330 * (c - 2);
  }

  // 매월 원천징수 소득세(10원 미만 절사)
  function incomeTax(monthlyTaxable, family, children, ratio) {
    var t = tableData();
    var idx = rowIndex(monthlyTaxable);
    var raw;
    if (idx < 0) raw = 0;
    else if (monthlyTaxable <= 10000000) raw = familyTax(t[idx], family);
    else raw = highIncomeTax(familyTax(t[646], family), monthlyTaxable);
    raw = Math.max(0, raw - childCredit(children));
    var r = (ratio === 0.8 || ratio === 1.2) ? ratio : 1;
    return floor10(raw * r);
  }

  /* ---------- 4대보험(근로자 부담) ---------- */
  function socialInsurance(monthlyTaxable, opts) {
    opts = opts || {};
    var pensionBase = Math.min(Math.max(monthlyTaxable, RATES.pension.minBase), RATES.pension.maxBase);
    var pension = floor10(pensionBase * RATES.pension.worker);
    var health = Math.min(floor10(monthlyTaxable * RATES.health.worker), RATES.health.maxWorker);
    var ltc = floor10(health * RATES.ltc.ofHealth);
    var employTotal = (opts.employTotal === RATES.employ.reform) ? RATES.employ.reform : RATES.employ.current;
    var employ = floor10(monthlyTaxable * employTotal / 2);
    return {
      pensionBase: pensionBase,
      pension: pension,
      health: health,
      ltc: ltc,
      employ: employ,
      total: pension + health + ltc + employ
    };
  }

  /* ---------- 월급 실수령액 ---------- */
  function netPay(input) {
    var i = input || {};
    var gross = Math.max(0, Math.round(i.monthly || 0));
    var mealAsked = Math.max(0, Math.round(i.meal || 0));
    var meal = Math.min(mealAsked, RATES.nonTaxMealLimit);
    var taxable = Math.max(0, gross - meal);
    var ins = socialInsurance(taxable, { employTotal: i.employTotal });
    var tax = incomeTax(taxable, i.family || 1, i.children || 0, i.ratio);
    var localTax = floor10(tax * 0.1);
    var deductions = ins.total + tax + localTax;
    var net = gross - deductions;
    return {
      gross: gross,
      mealAsked: mealAsked,
      meal: meal,
      mealCapped: mealAsked > RATES.nonTaxMealLimit,
      taxable: taxable,
      pension: ins.pension,
      health: ins.health,
      ltc: ins.ltc,
      employ: ins.employ,
      insuranceTotal: ins.total,
      incomeTax: tax,
      localTax: localTax,
      deductions: deductions,
      net: net,
      annualGross: gross * 12,
      annualNet: net * 12,
      annualDeductions: deductions * 12,
      deductionRate: gross > 0 ? deductions / gross : 0
    };
  }

  /* ---------- 퇴직금 ---------- */
  function parseDate(s) {
    var p = String(s || '').split('-').map(Number);
    if (p.length !== 3 || !p[0] || !p[1] || !p[2]) return null;
    return new Date(Date.UTC(p[0], p[1] - 1, p[2]));
  }
  function addMonths(d, n) {
    var y = d.getUTCFullYear();
    var m = d.getUTCMonth() + n;
    var day = d.getUTCDate();
    var first = new Date(Date.UTC(y, m, 1));
    var lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
    first.setUTCDate(Math.min(day, lastDay));
    return first;
  }
  function diffDays(a, b) { return Math.round((b.getTime() - a.getTime()) / 86400000); }

  // 근속기간: 총일수, 근속월수(1월 미만은 1월), 근속연수(1년 미만은 1년, 소득세법 제48조)
  function serviceInfo(entryDate, exitDate) {
    var e = parseDate(entryDate);
    var x = parseDate(exitDate);
    if (!e || !x) return null;
    var totalDays = diffDays(e, x) + 1;
    var months = (x.getUTCFullYear() - e.getUTCFullYear()) * 12 + (x.getUTCMonth() - e.getUTCMonth());
    if (x.getUTCDate() < e.getUTCDate()) months -= 1;
    if (months < 0) months = 0;
    if (diffDays(addMonths(e, months), x) > 0) months += 1;
    var years = months <= 0 ? 1 : Math.ceil(months / 12);
    return { totalDays: totalDays, months: months, years: years };
  }

  // 평균임금 산정기간(퇴직일 포함 소급 3개월)의 총일수
  function threeMonthDays(exitDate) {
    var x = parseDate(exitDate);
    if (!x) return 0;
    var start = new Date(addMonths(x, -3).getTime() + 86400000);
    return diffDays(start, x) + 1;
  }

  // 환산급여공제(소득세법 제48조 제1항 제2호)
  function convertedDeduction(conv) {
    if (conv <= 8000000) return conv;
    if (conv <= 70000000) return 8000000 + (conv - 8000000) * 0.6;
    if (conv <= 100000000) return 45200000 + (conv - 70000000) * 0.55;
    if (conv <= 300000000) return 61700000 + (conv - 100000000) * 0.45;
    return 151700000 + (conv - 300000000) * 0.35;
  }

  // 종합소득 기본세율(소득세법 제55조 제1항)
  function progressive(base) {
    var b = [
      [14000000, 0.06, 0],
      [50000000, 0.15, 1260000],
      [88000000, 0.24, 5760000],
      [150000000, 0.35, 15440000],
      [300000000, 0.38, 19940000],
      [500000000, 0.40, 25940000],
      [1000000000, 0.42, 35940000],
      [Infinity, 0.45, 65940000]
    ];
    for (var k = 0; k < b.length; k++) {
      if (base <= b[k][0]) return Math.max(0, base * b[k][1] - b[k][2]);
    }
    return 0;
  }

  // 근속연수공제(소득세법 제48조 제1항 제1호)
  function serviceDeduction(years) {
    if (years <= 5) return 1000000 * years;
    if (years <= 10) return 5000000 + 2000000 * (years - 5);
    if (years <= 20) return 15000000 + 2500000 * (years - 10);
    return 40000000 + 3000000 * (years - 20);
  }

  function severance(input) {
    var i = input || {};
    var sv = serviceInfo(i.entryDate, i.exitDate);
    var days3 = threeMonthDays(i.exitDate);
    if (!sv || sv.totalDays <= 0 || days3 <= 0) return null;
    var months3 = Math.max(0, Math.round(i.months3 || 0));
    var avgDaily = months3 / days3;
    var amount = Math.floor(avgDaily * 30 * (sv.totalDays / 365));
    var years = sv.years;
    var sDed = Math.min(amount, serviceDeduction(years));
    var converted = Math.floor((amount - sDed) / years * 12);
    var cDed = Math.floor(convertedDeduction(converted));
    var baseTax = Math.max(0, converted - cDed);
    var convTax = Math.floor(progressive(baseTax));
    var tax = Math.floor(convTax / 12 * years);
    var localTax = floor10(tax * 0.1);
    return {
      totalDays: sv.totalDays,
      months: sv.months,
      years: years,
      threeMonthDays: days3,
      months3: months3,
      avgDaily: avgDaily,
      amount: amount,
      serviceDeduction: sDed,
      converted: converted,
      convertedDeduction: cDed,
      taxableBase: baseTax,
      convertedTax: convTax,
      tax: tax,
      localTax: localTax,
      taxTotal: tax + localTax,
      afterTax: amount - tax - localTax,
      eligible: sv.totalDays >= 365
    };
  }

  /* ---------- 주휴수당 · 시급 환산 ---------- */
  function weeklyHoliday(input) {
    var i = input || {};
    var hourly = Math.max(0, Math.round(i.hourly || 0));
    var weeklyHours = Math.max(0, Math.min(40, Number(i.weeklyHours) || 0));
    var workDays = Math.max(1, Math.min(7, Math.round(Number(i.workDays) || 5)));
    var eligible = weeklyHours >= 15;
    var holidayHours = eligible ? Math.min(8, weeklyHours / 40 * 8) : 0;
    var holidayPay = Math.floor(holidayHours * hourly);
    var weekWage = Math.floor(weeklyHours * hourly);
    var monthlyHours = Math.round((weeklyHours + holidayHours) / 48 * MONTHLY_HOURS_40 * 10) / 10;
    var monthlyPay = Math.floor(monthlyHours * hourly);
    var dailyHours = weeklyHours / workDays;
    return {
      hourly: hourly,
      weeklyHours: weeklyHours,
      workDays: workDays,
      eligible: eligible,
      shortfall: hourly < RATES.minWage.hourly,
      minWageGap: RATES.minWage.hourly - hourly,
      holidayHours: holidayHours,
      holidayPay: holidayPay,
      weekWage: weekWage,
      weekTotal: weekWage + holidayPay,
      dailyHours: dailyHours,
      dailyPay: Math.floor(dailyHours * hourly),
      monthlyHours: monthlyHours,
      monthlyPay: monthlyPay,
      annualPay: monthlyPay * 12,
      minMonthlyWithHoliday: RATES.minWage.monthly
    };
  }

  function hourlyFromMonthly(monthly) {
    var m = Math.max(0, Math.round(monthly || 0));
    return {
      hourly209: m / RATES.minWage.monthlyHours,
      monthlyHours: RATES.minWage.monthlyHours,
      daily8: m / RATES.minWage.monthlyHours * 8,
      annual: m * 12,
      belowMinWage: m < RATES.minWage.monthly
    };
  }

  var api = {
    RATES: RATES,
    WEEKS_PER_MONTH: WEEKS_PER_MONTH,
    MONTHLY_HOURS_40: MONTHLY_HOURS_40,
    floor10: floor10,
    rowIndex: rowIndex,
    incomeTax: incomeTax,
    childCredit: childCredit,
    socialInsurance: socialInsurance,
    netPay: netPay,
    serviceInfo: serviceInfo,
    threeMonthDays: threeMonthDays,
    severance: severance,
    weeklyHoliday: weeklyHoliday,
    hourlyFromMonthly: hourlyFromMonthly
  };

  root.PayCalc = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
