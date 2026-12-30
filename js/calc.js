/*!
 * 2027 생활금융 계산기 — 순수 계산 로직 (DOM 비의존, 브라우저·Node 공용)
 * 기준일: 2026-12-29 (KST) · 모든 금액 단위는 '원' (함수 입출력 기준)
 *
 * ── 2027년 적용 요율과 출처 (2026-12-29 재검증) ─────────────────────────────
 * [국민연금] 전체 10.0% / 근로자 5.0% — 국민연금법 부칙(2026년부터 매년 0.5%p 인상, 2033년 13%)
 *            출처: 국민연금공단 https://nps.or.kr/pnsinfo/ntpsklg/getOHAF0038M0.do (확인 2026-12-29)
 *            기준소득월액 상한 6,590,000원 · 하한 410,000원 (2026.7.1~2027.6.30 적용, 보건복지부고시 제2026-31호)
 *            2027.7~2028.6 상·하한은 2027년 3월 말 고시 예정(미고시) → 이 계산기는 6,590,000원 상한을 유지 적용하고 안내 표시
 * [건강보험] 전체 7.19% / 근로자 3.595% — 2026-09-08 제15차 건강보험정책심의위원회 동결 의결
 *            출처: 보건복지부/연합뉴스 https://www.yna.co.kr/view/AKR20260908089851530 (확인 2026-12-29)
 * [장기요양] 소득 대비 0.9994% = 건강보험료의 13.90% (근로자 몫은 그 절반)
 *            출처: 노인장기요양보험법 시행령 제4조 [대통령령 제37003호, 2026-12-29 공포, 2027-01-01 시행]
 *            https://www.law.go.kr (조문정보, 확인 2026-12-29) · 보건복지부 2026-12-22 보도자료
 * [고용보험] 실업급여 2.0% / 근로자 1.0% (2026년 1.8% / 0.9%)
 *            출처: 고용노동부 2026-12-29 보도자료 「고용보험법 시행령 등 6건 국무회의 의결」
 *            https://www.moel.go.kr/news/enews/report/enewsView.do?news_seq=20490
 *            * 2026-12-29 국무회의 의결(2027-01-01 시행) — 공포 전 현행 요율은 근로자 0.9%
 * [근로소득세] 소득세법 시행령 [별표 2] <개정 2026-02-27> 근로소득 간이세액표(제189조제1항 관련) 그대로 사용
 *            (js/gaitax.js, 원문 PDF를 2026-12-29 국가법령정보센터에서 내려받아 646개 구간 전수 파싱)
 *            * 2027년 1~2월 급여분까지 이 표가 적용(개정표는 보통 2월 말 고시·3월 1일 적용). 2027년 3월 이후 개정표가 나오면 달라질 수 있음.
 *            * 2026-12-29 정부의 소득세 과표구간 조정 방안(6% 구간 1,500만원 등)은 2027년 소득분 대상 추진안(입법 전)이라 미반영.
 * [자동차세] 지방세법 제127조(비영업용 승용차 세율 1,000cc 이하 80원 / 1,600cc 이하 140원 / 1,600cc 초과 200원, cc당),
 *            제127조 차령 경감(3년차부터 매년 5%, 12년차 이상 50%), 지방교육세 30% (지방세법 제151조)
 *            연납: 지방세법 제128조 제3·4항, 시행령 제125조 제6항(이자율 100분의 5)
 *            2027년 1월 공제 = 연세액 × 334/365 × 5% (약 4.58%), 3월 = 연세액 × 275/365 × 5% (약 3.77%)
 *            6월 = 제2기분 세액 × 5% (약 2.5%), 9월 = 제2기분 세액 × 92/184 × 5% (약 1.25%)
 *            (2025-12-31 개정 지방세법 제128조 — 2026-01-01 시행, 2026-12-29 현행 확인)
 * [전월세 전환율] 주택임대차보호법 제7조의2·시행령 제9조: min(연 10%, 한국은행 기준금리 + 연 2%)
 *            한국은행 기준금리 3.25% (2026-11-26 금통위 인상, 다음 결정 2027-01-14 예정) → 법정 상한 5.25%
 *            출처: 한국은행 통화정책방향(2026.11.26) https://www.bok.or.kr/portal/bbs/P0000559/view.do?menuNo=200789&nttId=11067084
 * [중개보수] 공인중개사법 시행규칙 [별표 1] <신설 2021-10-19> 주택 중개보수 상한요율
 *            매매·교환 0.6%→0.5%→0.4%→0.5%→0.6%→0.7% (5천만 미만 한도 25만원 / 5천만~2억 한도 80만원)
 *            임대차 0.5%→0.4%→0.3%→0.4%→0.5%→0.6% (5천만 미만 한도 20만원 / 5천만~1억 한도 30만원)
 *            월세 거래금액 = 보증금 + 월세×100 (산정액이 5천만원 미만이면 보증금 + 월세×70으로 재산정)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.FinCalc = factory(root);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  /* ─────────────────────────── 공통 상수 ─────────────────────────── */
  var DATA_DATE = '2026-12-29';

  var RATES = {
    pension: {
      total: 0.10,          // 국민연금법 부칙 (2027년)
      employee: 0.05,       // 근로자 5.0%
      floor: 410000,        // 기준소득월액 하한 (2026.7~2027.6)
      cap: 6590000          // 기준소득월액 상한 (2026.7~2027.6)
    },
    health: {
      total: 0.0719,        // 2026-09-08 건정심 동결
      employee: 0.03595     // 7.19% / 2
    },
    ltc: {
      ofHealth: 0.1390,     // 건강보험료 × 13.90% (소득 대비 0.9994%), 시행령 제37003호
      employee: 0.004997    // 참고: 소득 대비 근로자 몫 (0.9994% / 2)
    },
    employment: {
      total: 0.020,         // 실업급여 2.0% (2026-12-29 국무회의 의결, 2027-01-01 시행)
      employee: 0.010,      // 근로자 1.0%
      prevEmployee: 0.009,  // 공포 전(2026년) 0.9%
      employerStability: 0.0025 // 고용안정·직업능력개발 (150인 미만 사업주)
    },
    taxFreeMealLimit: 200000 // 비과세 식대 월 20만원 (소득세법 시행령 제17조의2 계열, 현행 유지)
  };

  /* ─────────────────────────── 숫자 유틸 ─────────────────────────── */
  function isNum(n) {
    return typeof n === 'number' && isFinite(n);
  }
  function num(v, fallback) {
    var n = typeof v === 'number' ? v : parseFloat(String(v === undefined || v === null ? '' : v).replace(/[^0-9.\-]/g, ''));
    return isNum(n) ? n : (fallback || 0);
  }
  function floor10(x) {
    // 10원 미만 절사 (공단 고지 관행: 107,850 × 13.90% = 14,991.15 → 14,990)
    return Math.floor((x + 1e-7) / 10) * 10;
  }
  function floor1000(x) {
    return Math.floor((x + 1e-7) / 1000) * 1000;
  }
  function clamp(v, lo, hi) {
    return Math.min(hi, Math.max(lo, v));
  }

  /* ─────────────────────────── 1. 연봉 실수령액 ─────────────────────────── */

  // 기준소득월액: 천원 미만 절사 후 2026.7~2027.6 상·하한(41만~659만원) 적용
  function pensionBase(monthlyTaxable) {
    var base = floor1000(Math.max(0, monthlyTaxable));
    return clamp(base, RATES.pension.floor, RATES.pension.cap);
  }

  // 간이세액표 자녀세액공제(8세 이상 20세 이하 자녀)
  function childCreditAmount(children) {
    var c = Math.max(0, Math.floor(num(children, 0)));
    if (c <= 0) return 0;
    if (c === 1) return 20830;
    if (c === 2) return 45830;
    return 45830 + (c - 2) * 33330;
  }

  /**
   * 근로소득 간이세액표(2026-02-27 개정 별표 2)에서 월 소득세를 찾는다.
   * @param {number} monthlyTaxable 월급여액(비과세·학자금 제외, 원)
   * @param {number} family 공제대상가족 수(본인 포함, 1~11)
   * @returns {{tax:number, method:string, row:Array<number>|null}}
   */
  function lookGaitax(monthlyTaxable, family) {
    var data = root.GAITAX_DATA;
    if (!data || !data.rows) throw new Error('GAITAX_DATA가 로드되지 않았습니다.');
    var fam = clamp(Math.round(num(family, 1)), 1, 11);
    var idx = fam - 1;
    var pay = Math.max(0, num(monthlyTaxable, 0));

    if (pay < 770000) return { tax: 0, method: 'below_min', row: null };

    if (pay < 10000000) {
      var rows = data.rows;
      var lo = 0, hi = rows.length - 1, mid;
      while (lo <= hi) {
        mid = (lo + hi) >> 1;
        var a = rows[mid][0] * 1000, b = rows[mid][1] * 1000;
        if (pay < a) hi = mid - 1;
        else if (pay >= b) lo = mid + 1;
        else return { tax: rows[mid][2][idx], method: 'table', row: [rows[mid][0], rows[mid][1]] };
      }
      // 표 구간을 벗어난 경우(이론상 없음) 마지막 구간 사용
      var last = rows[rows.length - 1];
      return { tax: last[2][idx], method: 'table_last', row: [last[0], last[1]] };
    }

    // 10,000천원 초과: 별표 2 하단 계산식 (가족 수별 10,000천원 세액 = anchor)
    var anchor = data.anchor_10000[idx];
    // 표에 '10,000천원' 전용 칸이 있으므로 정확히 10,000,000원은 그 값을 사용 (계산식은 '10,000천원 초과'부터)
    if (pay <= 10000000) return { tax: anchor, method: 'anchor', row: [10000, 10000] };
    var tax;
    if (pay <= 14000000) {
      tax = anchor + 0.35 * 0.98 * (pay - 10000000) + 25000;
    } else if (pay <= 28000000) {
      tax = anchor + 1397000 + 0.38 * 0.98 * (pay - 14000000);
    } else if (pay <= 30000000) {
      tax = anchor + 6610600 + 0.40 * 0.98 * (pay - 28000000);
    } else if (pay <= 45000000) {
      tax = anchor + 7394600 + 0.40 * (pay - 30000000);
    } else if (pay <= 87000000) {
      tax = anchor + 13394600 + 0.42 * (pay - 45000000);
    } else {
      tax = anchor + 31034600 + 0.45 * (pay - 87000000);
    }
    return { tax: Math.max(0, floor10(tax)), method: 'formula', row: null };
  }

  /**
   * 2027년 연봉 실수령액 계산
   * @param {{monthlyGross:number, taxFreeMeal?:number, family?:number, children?:number}} opts
   *   monthlyGross: 세전 월 급여 총액(원), taxFreeMeal: 월 비과세 식대(원, 20만원까지만 비과세)
   */
  function calcSalary(opts) {
    opts = opts || {};
    var gross = Math.max(0, Math.round(num(opts.monthlyGross, 0)));
    var mealRequested = Math.max(0, Math.round(num(opts.taxFreeMeal, 0)));
    var taxFree = Math.min(mealRequested, RATES.taxFreeMealLimit);
    var taxable = Math.max(0, gross - taxFree);   // 보수월액(과세 소득)
    var family = clamp(Math.round(num(opts.family, 1)), 1, 11);
    var children = Math.max(0, Math.round(num(opts.children, 0)));

    var pBase = taxable > 0 ? pensionBase(taxable) : 0;
    var pension = pBase > 0 ? floor10(pBase * RATES.pension.employee) : 0;
    var health = floor10(taxable * RATES.health.employee);
    var ltc = floor10(health * RATES.ltc.ofHealth);
    var employment = floor10(taxable * RATES.employment.employee);

    var gt = lookGaitax(taxable, family);
    var creditRaw = childCreditAmount(children);
    var childCredit = Math.min(creditRaw, gt.tax);
    var incomeTax = floor10(Math.max(0, gt.tax - childCredit));
    var localTax = floor10(incomeTax * 0.1);

    var deductions = pension + health + ltc + employment + incomeTax + localTax;
    var net = gross - deductions;

    // 참고: 사업주 부담 (산재보험 제외, 150인 미만 사업장 고용안정·직능 0.25% 가정)
    var employer = {
      pension: pBase > 0 ? floor10(pBase * RATES.pension.employee) : 0,
      health: health,
      ltc: ltc,
      employment: employment,
      stability: floor10(taxable * RATES.employment.employerStability),
      total: 0
    };
    employer.total = employer.pension + employer.health + employer.ltc + employer.employment + employer.stability;

    return {
      dataDate: DATA_DATE,
      gross: gross,
      mealRequested: mealRequested,
      mealExcess: Math.max(0, mealRequested - RATES.taxFreeMealLimit),
      taxFree: taxFree,
      taxable: taxable,
      family: family,
      children: children,
      pensionBase: pBase,
      pension: pension,
      health: health,
      ltc: ltc,
      employment: employment,
      incomeTaxTable: gt.tax,
      incomeTaxMethod: gt.method,
      incomeTaxRow: gt.row,
      childCredit: childCredit,
      incomeTax: incomeTax,
      localTax: localTax,
      deductions: deductions,
      net: net,
      netRate: gross > 0 ? (net / gross) * 100 : 0,
      annual: {
        gross: gross * 12,
        taxFree: taxFree * 12,
        taxable: taxable * 12,
        pension: pension * 12,
        health: health * 12,
        ltc: ltc * 12,
        employment: employment * 12,
        incomeTax: incomeTax * 12,
        localTax: localTax * 12,
        deductions: deductions * 12,
        net: net * 12
      },
      employer: employer
    };
  }

  /* ─────────────────────────── 2. 자동차세 연납 ─────────────────────────── */

  var CAR_TAX = {
    // 비영업용 승용자동차 표준세율 (지방세법 제127조 제1항 제2호)
    bands: [
      { maxCc: 1000, ratePerCc: 80 },
      { maxCc: 1600, ratePerCc: 140 },
      { maxCc: Infinity, ratePerCc: 200 }
    ],
    eduTaxRate: 0.30,      // 지방교육세 = 자동차세의 30%
    creditRate: 0.05,      // 연납 공제 이자율 5% (지방세법 시행령 제125조 제6항)
    daysInYear: 365,       // 2027년 평년
    months: {
      1: { label: '1월', period: '2027.1.16~2.1 (1.31 일요일 연장)', type: 'annual', days: 334 },
      3: { label: '3월', period: '2027.3.16~3.31', type: 'annual', days: 275 },
      6: { label: '6월', period: '2027.6.16~6.30', type: 'half', mode: 'halfFlat' },
      9: { label: '9월', period: '2027.9.16~9.30', type: 'half', mode: 'halfDays', days: 92, halfDays: 184 }
    }
  };

  // 차령 경감률: 3년차부터 매년 5%p, 12년차 이상 50% (지방세법 제127조)
  function carAgeDiscountPct(age) {
    var a = Math.max(0, Math.floor(num(age, 0)));
    if (a < 3) return 0;
    return Math.min(50, (a - 2) * 5);
  }

  function carRatePerCc(cc) {
    if (cc <= 1000) return 80;
    if (cc <= 1600) return 140;
    return 200;
  }

  /**
   * 자동차세 연납 계산 (비영업용 승용차 표준세율 기준)
   * @param {{cc:number, age:number, month:number}} opts
   */
  function calcCarTax(opts) {
    opts = opts || {};
    var cc = Math.max(0, Math.round(num(opts.cc, 0)));
    var age = Math.max(0, Math.round(num(opts.age, 0)));
    var month = [1, 3, 6, 9].indexOf(Number(opts.month)) >= 0 ? Number(opts.month) : 1;

    var rate = carRatePerCc(cc);
    var discountPct = carAgeDiscountPct(age);
    var baseFull = Math.floor(cc * rate);                            // 경감 전 자동차세 본세(연)
    var baseTax = Math.floor(baseFull * (1 - discountPct / 100));    // 차령 경감 후 본세(연)
    var eduTax = Math.floor(baseTax * CAR_TAX.eduTaxRate);           // 지방교육세 30%
    var annual = baseTax + eduTax;                                   // 연세액
    var firstHalf = Math.floor(annual / 2);
    var secondHalf = annual - firstHalf;                             // 제2기분(7~12월)

    function calcForMonth(m) {
      var info = CAR_TAX.months[m];
      var credit, payable, totalPaid;
      if (info.type === 'annual') {
        credit = Math.floor(annual * (info.days / CAR_TAX.daysInYear) * CAR_TAX.creditRate);
        payable = annual - credit;
        totalPaid = payable;
      } else if (info.mode === 'halfFlat') {
        credit = Math.floor(secondHalf * CAR_TAX.creditRate);
        payable = secondHalf - credit;
        totalPaid = firstHalf + payable;
      } else {
        credit = Math.floor(secondHalf * (info.days / info.halfDays) * CAR_TAX.creditRate);
        payable = secondHalf - credit;
        totalPaid = firstHalf + payable;
      }
      return {
        month: m,
        label: info.label,
        period: info.period,
        type: info.type,
        credit: credit,
        payable: payable,               // 이번에 내는 연납세액
        totalPaid: totalPaid,           // 2027년 자동차세 총 납부액(제1기분 포함)
        firstHalf: firstHalf,
        secondHalf: secondHalf,
        creditRateOfAnnual: annual > 0 ? (credit / annual) * 100 : 0
      };
    }

    var all = {};
    [1, 3, 6, 9].forEach(function (m) { all[m] = calcForMonth(m); });
    var cur = all[month];

    return {
      dataDate: DATA_DATE,
      cc: cc,
      age: age,
      month: month,
      ratePerCc: rate,
      discountPct: discountPct,
      baseFull: baseFull,
      baseTax: baseTax,
      eduTax: eduTax,
      annual: annual,
      firstHalf: firstHalf,
      secondHalf: secondHalf,
      credit: cur.credit,
      payable: cur.payable,
      totalPaid: cur.totalPaid,
      creditRateOfAnnual: cur.creditRateOfAnnual,
      savingsVsAnnual: annual - cur.totalPaid,
      current: cur,
      options: all,
      valid: cc > 0
    };
  }

  /* ─────────────────────────── 3-1. 전월세 전환율 ─────────────────────────── */

  var RENT = {
    baseRate: 3.25,        // 한국은행 기준금리 (2026-11-26~), 다음 금통위 2027-01-14 예정
    baseRateSince: '2026-11-26',
    addPct: 2.0,           // 주택임대차보호법 시행령 제9조 제2항
    fixedPct: 10.0         // 같은 조 제1항 (연 1할)
  };

  // 법정 월차임 전환율 상한 = min(연 10%, 기준금리 + 연 2%)
  function legalConversionRate(baseRate) {
    var b = num(baseRate, RENT.baseRate);
    if (b < 0) b = 0;
    return Math.min(RENT.fixedPct, Math.round((b + RENT.addPct) * 100) / 100);
  }

  // 보증금 → 월세: 월세 = 전환할 보증금 × 전환율 ÷ 12
  function depositToMonthly(deposit, newDeposit, ratePct) {
    var dep = Math.max(0, Math.round(num(deposit, 0)));
    var nd = Math.max(0, Math.round(num(newDeposit, 0)));
    var converted = Math.max(0, dep - nd);
    var rate = Math.max(0, num(ratePct, 0));
    var monthly = Math.round(converted * (rate / 100) / 12);
    return { deposit: dep, newDeposit: nd, converted: converted, rate: rate, monthly: monthly };
  }

  // 월세 → 보증금(같은 전환율을 적용할 때 필요한 보증금): 보증금 = 월세 × 12 ÷ 전환율
  function monthlyToDeposit(monthly, ratePct) {
    var m = Math.max(0, Math.round(num(monthly, 0)));
    var rate = Math.max(0, num(ratePct, 0));
    var deposit = rate > 0 ? Math.round(m * 12 / (rate / 100)) : 0;
    return { monthly: m, rate: rate, deposit: deposit };
  }

  // 실제 전환율 = 월세 × 12 ÷ (전세보증금 − 월세보증금) × 100
  function actualConversionRate(jeonseDeposit, monthlyDeposit, monthlyRent) {
    var j = Math.max(0, Math.round(num(jeonseDeposit, 0)));
    var d = Math.max(0, Math.round(num(monthlyDeposit, 0)));
    var m = Math.max(0, Math.round(num(monthlyRent, 0)));
    var gap = j - d;
    if (gap <= 0) return { valid: false, gap: gap, rate: 0, monthlyRent: m };
    return { valid: true, gap: gap, rate: (m * 12 / gap) * 100, monthlyRent: m };
  }

  /* ─────────────────────────── 3-2. 주택 중개보수 ─────────────────────────── */

  var BROKERAGE = {
    // 공인중개사법 시행규칙 [별표 1] <신설 2021-10-19>
    sale: [
      { from: 0, to: 50000000, rate: 0.006, cap: 250000 },
      { from: 50000000, to: 200000000, rate: 0.005, cap: 800000 },
      { from: 200000000, to: 900000000, rate: 0.004, cap: null },
      { from: 900000000, to: 1200000000, rate: 0.005, cap: null },
      { from: 1200000000, to: 1500000000, rate: 0.006, cap: null },
      { from: 1500000000, to: Infinity, rate: 0.007, cap: null }
    ],
    lease: [
      { from: 0, to: 50000000, rate: 0.005, cap: 200000 },
      { from: 50000000, to: 100000000, rate: 0.004, cap: 300000 },
      { from: 100000000, to: 600000000, rate: 0.003, cap: null },
      { from: 600000000, to: 1200000000, rate: 0.004, cap: null },
      { from: 1200000000, to: 1500000000, rate: 0.005, cap: null },
      { from: 1500000000, to: Infinity, rate: 0.006, cap: null }
    ],
    monthlyRentMultiplier: 100,       // 거래금액 = 보증금 + 월세 × 100
    monthlyRentMultiplierSmall: 70,   // 산정액이 5천만원 미만이면 보증금 + 월세 × 70
    monthlyRentSmallThreshold: 50000000
  };

  // 월세 거래금액: 보증금 + 월세×100 → 5천만원 미만이면 보증금 + 월세×70
  function monthlyRentDealAmount(deposit, monthlyRent) {
    var dep = Math.max(0, Math.round(num(deposit, 0)));
    var m = Math.max(0, Math.round(num(monthlyRent, 0)));
    var amount = dep + m * BROKERAGE.monthlyRentMultiplier;
    var usedMultiplier = BROKERAGE.monthlyRentMultiplier;
    if (amount < BROKERAGE.monthlyRentSmallThreshold) {
      amount = dep + m * BROKERAGE.monthlyRentMultiplierSmall;
      usedMultiplier = BROKERAGE.monthlyRentMultiplierSmall;
    }
    return { deposit: dep, monthlyRent: m, dealAmount: amount, multiplier: usedMultiplier };
  }

  function brokerageBracket(type, dealAmount) {
    var table = (type === 'sale') ? BROKERAGE.sale : BROKERAGE.lease;
    for (var i = 0; i < table.length; i++) {
      if (dealAmount >= table[i].from && dealAmount < table[i].to) return table[i];
    }
    return table[table.length - 1];
  }

  /**
   * 주택 중개보수 상한 계산
   * @param {{type:'sale'|'jeonse'|'monthly', amount?:number, deposit?:number, monthly?:number}} opts
   */
  function calcBrokerage(opts) {
    opts = opts || {};
    var type = (opts.type === 'sale') ? 'sale' : (opts.type === 'monthly' ? 'monthly' : 'jeonse');
    var tableType = (type === 'sale') ? 'sale' : 'lease';
    var dealAmount = 0;
    var monthlyInfo = null;

    if (type === 'sale') {
      dealAmount = Math.max(0, Math.round(num(opts.amount, 0)));
    } else if (type === 'jeonse') {
      dealAmount = Math.max(0, Math.round(num(opts.amount, 0)));
    } else {
      monthlyInfo = monthlyRentDealAmount(opts.deposit, opts.monthly);
      dealAmount = monthlyInfo.dealAmount;
    }

    var bracket = brokerageBracket(tableType, dealAmount);
    var raw = dealAmount * bracket.rate;
    var commission = bracket.cap !== null ? Math.min(raw, bracket.cap) : raw;
    commission = Math.round(commission);
    var capped = bracket.cap !== null && raw > bracket.cap;

    return {
      type: type,
      tableType: tableType,
      dealAmount: dealAmount,
      monthlyInfo: monthlyInfo,
      bracket: bracket,
      ratePct: bracket.rate * 100,
      cap: bracket.cap,
      raw: Math.round(raw),
      commission: commission,
      capped: capped
    };
  }

  return {
    DATA_DATE: DATA_DATE,
    RATES: RATES,
    CAR_TAX: CAR_TAX,
    RENT: RENT,
    BROKERAGE: BROKERAGE,
    // util
    floor10: floor10,
    pensionBase: pensionBase,
    childCreditAmount: childCreditAmount,
    // calc
    lookGaitax: lookGaitax,
    calcSalary: calcSalary,
    carAgeDiscountPct: carAgeDiscountPct,
    carRatePerCc: carRatePerCc,
    calcCarTax: calcCarTax,
    legalConversionRate: legalConversionRate,
    depositToMonthly: depositToMonthly,
    monthlyToDeposit: monthlyToDeposit,
    actualConversionRate: actualConversionRate,
    monthlyRentDealAmount: monthlyRentDealAmount,
    brokerageBracket: brokerageBracket,
    calcBrokerage: calcBrokerage
  };
});
