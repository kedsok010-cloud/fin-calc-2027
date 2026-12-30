/*!
 * 2027 생활금융 계산기 — 화면(UI) 스크립트
 * calc.js(FinCalc) / gaitax.js(GAITAX_DATA)가 먼저 로드되어야 합니다.
 */
(function () {
  'use strict';

  var FC = window.FinCalc;
  if (!FC) { console.error('FinCalc가 로드되지 않았습니다.'); return; }

  /* ─────────────────────────── 공통 DOM 유틸 ─────────────────────────── */
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }

  function fmtWon(n) {
    if (!isFinite(n)) n = 0;
    return Math.round(n).toLocaleString('ko-KR') + '원';
  }
  function fmtNum(n) {
    if (!isFinite(n)) n = 0;
    return Math.round(n).toLocaleString('ko-KR');
  }
  function fmtSigned(n) {
    if (!isFinite(n)) n = 0;
    var v = Math.round(Math.abs(n)).toLocaleString('ko-KR') + '원';
    return n < 0 ? '−' + v : v;
  }
  // 금액 요약(억/만 단위, 반올림)
  function fmtKrwShort(w) {
    w = Math.round(w || 0);
    if (w === 0) return '0원';
    var sign = w < 0 ? '−' : '';
    w = Math.abs(w);
    if (w >= 100000000) {
      var eok = Math.floor(w / 100000000);
      var man = Math.round((w % 100000000) / 10000);
      if (man === 10000) { eok += 1; man = 0; }
      var s = eok.toLocaleString('ko-KR') + '억원';
      if (man > 0) s = eok.toLocaleString('ko-KR') + '억 ' + man.toLocaleString('ko-KR') + '만원';
      return sign + s;
    }
    if (w >= 1000000) return sign + Math.round(w / 10000).toLocaleString('ko-KR') + '만원';
    return sign + w.toLocaleString('ko-KR') + '원';
  }
  function pct(v, digits) {
    if (!isFinite(v)) v = 0;
    return (Math.round(v * Math.pow(10, digits === undefined ? 2 : digits)) / Math.pow(10, digits === undefined ? 2 : digits)).toFixed(digits === undefined ? 2 : digits);
  }
  // 입력값 → 숫자 (쉼표 허용, 빈칸은 NaN)
  function readAmount(el) {
    var raw = String(el.value || '').replace(/,/g, '').trim();
    if (raw === '') return NaN;
    var v = parseFloat(raw);
    return isFinite(v) ? v : NaN;
  }
  // 만원 입력 → 원
  function readManWon(el) {
    var v = readAmount(el);
    return isNaN(v) ? NaN : Math.round(v * 10000);
  }
  function setText(el, text) { if (el) el.textContent = text; }
  function toggleClass(el, cls, cond) { if (el) el.classList.toggle(cls, !!cond); }

  // 금액 입력칸: 포커스 시 쉼표 제거, 블러 시 쉼표 정리
  $$('input[data-money]').forEach(function (el) {
    el.addEventListener('focus', function () {
      el.value = String(el.value || '').replace(/,/g, '');
      el.select && el.select();
    });
    el.addEventListener('blur', function () {
      var v = readAmount(el);
      if (!isNaN(v) && v !== 0) {
        el.value = v.toLocaleString('ko-KR', { maximumFractionDigits: 2 });
      }
    });
  });

  /* ─────────────────────────── 탭 전환 ─────────────────────────── */
  var tabs = $$('[role="tab"]');
  var panels = $$('[role="tabpanel"]');

  function activateTab(name, updateHash) {
    tabs.forEach(function (t) {
      var on = t.getAttribute('data-tab') === name;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      t.classList.toggle('active', on);
    });
    panels.forEach(function (p) {
      var on = p.id === 'panel-' + name;
      p.hidden = !on;
    });
    if (updateHash && history.replaceState) {
      try { history.replaceState(null, '', '#' + name); } catch (e) { /* file:// 등 무시 */ }
    }
  }

  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () { activateTab(tab.getAttribute('data-tab'), true); });
    tab.addEventListener('keydown', function (e) {
      var idx = tabs.indexOf(tab);
      var next = null;
      if (e.key === 'ArrowRight') next = (idx + 1) % tabs.length;
      else if (e.key === 'ArrowLeft') next = (idx - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = tabs.length - 1;
      if (next !== null) {
        e.preventDefault();
        tabs[next].focus();
        activateTab(tabs[next].getAttribute('data-tab'), true);
      }
    });
  });

  var initialHash = (location.hash || '').replace('#', '');
  if (['salary', 'cartax', 'rent'].indexOf(initialHash) >= 0) activateTab(initialHash, false);
  else activateTab('salary', false);

  /* ═══════════════════════════════════════════════════════════════════
     1. 2027 연봉 실수령액 계산기
     ═══════════════════════════════════════════════════════════════════ */
  var salaryState = { mode: 'annual' };

  var elSalaryAmount = $('#salary-amount');
  var elSalaryUnit = $('#salary-unit-label');
  var elSalaryMeal = $('#salary-meal');
  var elSalaryMealHint = $('#salary-meal-hint');
  var elSalaryFamily = $('#salary-family');
  var elSalaryChildren = $('#salary-children');

  function salaryMonthlyGrossWon() {
    var v = readAmount(elSalaryAmount);
    if (isNaN(v) || v <= 0) return 0;
    if (salaryState.mode === 'annual') return Math.round(v * 10000 / 12);
    return Math.round(v * 10000);
  }

  function renderSalary() {
    var monthlyGross = salaryMonthlyGrossWon();
    var mealWon = readManWon(elSalaryMeal);
    if (isNaN(mealWon)) mealWon = 0;
    var family = parseInt(elSalaryFamily.value, 10) || 1;
    var children = parseInt(elSalaryChildren.value, 10) || 0;

    var r = FC.calcSalary({
      monthlyGross: monthlyGross,
      taxFreeMeal: mealWon,
      family: family,
      children: children
    });

    setText($('#salary-net'), fmtWon(r.net));
    setText($('#salary-net-year'), fmtWon(r.annual.net) + ' (' + fmtKrwShort(r.annual.net) + ')');
    setText($('#salary-net-rate'), pct(r.netRate, 1) + '%');
    setText($('#salary-gross-month'), fmtWon(r.gross));
    setText($('#salary-deduct-month'), fmtWon(r.deductions));
    setText($('#salary-annual-gross'), fmtWon(r.annual.gross));

    // 식대 안내
    if (elSalaryMealHint) {
      if (r.mealExcess > 0) {
        elSalaryMealHint.textContent = '비과세 한도는 월 20만원입니다. 초과분 ' + fmtWon(r.mealExcess) + '은 과세 소득에 포함했어요.';
        elSalaryMealHint.classList.add('warn');
      } else {
        elSalaryMealHint.textContent = '비과세 식대는 월 20만원까지 비과세(입력한 식대 ' + fmtWon(r.taxFree) + ' 반영).';
        elSalaryMealHint.classList.remove('warn');
      }
    }

    // 공제 상세 내역표
    var methodNote;
    if (r.incomeTaxMethod === 'table') {
      methodNote = '간이세액표 ' + fmtNum(r.incomeTaxRow[0]) + '~' + fmtNum(r.incomeTaxRow[1]) + '천원 구간';
    } else if (r.incomeTaxMethod === 'formula') {
      methodNote = '간이세액표 10,000천원 초과 계산식';
    } else {
      methodNote = '간이세액표 770천원 미만(세액 0원)';
    }
    var taxNote = methodNote + (r.childCredit > 0 ? ' · 자녀세액공제 −' + fmtWon(r.childCredit) : '');
    var pensionNote = r.taxable > 0
      ? ('기준소득월액 ' + fmtWon(r.pensionBase) + ' 기준 (상한 659만·하한 41만원)')
      : '과세 소득 없음';

    var rows = [
      ['세전 월 급여(총액)', fmtWon(r.gross), fmtWon(r.annual.gross), '비과세 식대 포함', 'gross'],
      ['비과세 식대', fmtWon(r.taxFree), fmtWon(r.annual.taxFree), '월 20만원까지 비과세', 'sub'],
      ['과세 소득(보수월액)', fmtWon(r.taxable), fmtWon(r.annual.taxable), '세전 급여 − 비과세 식대', 'sub'],
      ['국민연금 (근로자 5.0%)', fmtSigned(-r.pension), fmtSigned(-r.annual.pension), pensionNote, 'minus'],
      ['건강보험 (3.595%)', fmtSigned(-r.health), fmtSigned(-r.annual.health), '보수월액 × 3.595% (10원 미만 절사)', 'minus'],
      ['장기요양보험 (건강보험료의 13.90%)', fmtSigned(-r.ltc), fmtSigned(-r.annual.ltc), '소득 대비 0.9994%의 근로자 몫', 'minus'],
      ['고용보험 (실업급여 1.0%)', fmtSigned(-r.employment), fmtSigned(-r.annual.employment), '2026.12.29 의결·2027.1.1 시행 (공포 전 0.9%)', 'minus'],
      ['근로소득세 (간이세액표)', fmtSigned(-r.incomeTax), fmtSigned(-r.annual.incomeTax), taxNote + ' · 공제대상가족 ' + r.family + '명', 'minus'],
      ['지방소득세 (소득세의 10%)', fmtSigned(-r.localTax), fmtSigned(-r.annual.localTax), '근로소득세 × 10%', 'minus'],
      ['공제 합계', fmtSigned(-r.deductions), fmtSigned(-r.annual.deductions), '국민연금·건강·장기요양·고용보험+소득세+지방소득세', 'total'],
      ['월 실수령액', fmtWon(r.net), fmtWon(r.annual.net), '세전 급여 − 공제 합계', 'net']
    ];

    var tbody = $('#salary-breakdown');
    if (tbody) {
      tbody.innerHTML = rows.map(function (row) {
        return '<tr class="' + row[4] + '">' +
          '<th scope="row">' + row[0] + '</th>' +
          '<td class="num">' + row[1] + '</td>' +
          '<td class="num">' + row[2] + '</td>' +
          '<td class="note">' + row[3] + '</td>' +
          '</tr>';
      }).join('');
    }

    // 사업주 부담 참고
    setText($('#salary-employer'), '회사 부담(참고): 국민연금 ' + fmtWon(r.employer.pension) +
      ' + 건강보험 ' + fmtWon(r.employer.health) + ' + 장기요양 ' + fmtWon(r.employer.ltc) +
      ' + 고용보험 ' + fmtWon(r.employer.employment) + ' + 고용안정·직능(0.25%, 150인 미만) ' + fmtWon(r.employer.stability) +
      ' = 월 ' + fmtWon(r.employer.total) + ' (산재보험 별도·업종별)');

    // 기준 소득 안내
    setText($('#salary-basis-line'), '적용 기준: 2027년 요율(국민연금 10%·건강보험 7.19%·장기요양 13.90%·고용보험 2.0%) · ' +
      '기준소득월액 상한 659만원(2026.7~2027.6) · 간이세액표 2026.2.27 개정 별표 2 · 기준일 2026.12.29');
  }

  // 모드 전환(연봉 ↔ 월급) 시 값 환산
  $$('[data-salary-mode]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var next = btn.getAttribute('data-salary-mode');
      if (next === salaryState.mode) return;
      var v = readAmount(elSalaryAmount);
      if (!isNaN(v)) {
        if (next === 'monthly') v = Math.round((v / 12) * 100) / 100;   // 연봉 만원 → 월 만원
        else v = Math.round((v * 12) * 100) / 100;                      // 월 만원 → 연봉 만원
        elSalaryAmount.value = v.toLocaleString('ko-KR', { maximumFractionDigits: 2 });
      }
      salaryState.mode = next;
      $$('[data-salary-mode]').forEach(function (b) {
        var on = b.getAttribute('data-salary-mode') === next;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      if (elSalaryUnit) elSalaryUnit.textContent = next === 'annual' ? '만원 / 연' : '만원 / 월';
      var word = $('#salary-amount-word');
      if (word) word.textContent = next === 'annual' ? '연봉' : '월급';
      elSalaryAmount.setAttribute('aria-label', next === 'annual' ? '연봉 (만원)' : '월급 (만원)');
      renderSalary();
    });
  });

  // 연봉 프리셋
  $$('[data-salary-preset]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var annualMan = btn.getAttribute('data-salary-preset');
      if (salaryState.mode !== 'annual') {
        var b = $('[data-salary-mode="annual"]');
        if (b) b.click();
      }
      elSalaryAmount.value = Number(annualMan).toLocaleString('ko-KR');
      renderSalary();
    });
  });

  [elSalaryAmount, elSalaryMeal, elSalaryFamily, elSalaryChildren].forEach(function (el) {
    if (!el) return;
    el.addEventListener('input', renderSalary);
    el.addEventListener('change', renderSalary);
  });

  /* ═══════════════════════════════════════════════════════════════════
     2. 2027 자동차세 연납 할인 계산기
     ═══════════════════════════════════════════════════════════════════ */
  var carState = { month: 1 };
  var elCarCc = $('#car-cc');
  var elCarAge = $('#car-age');

  function renderCarTax() {
    var ccRaw = String(elCarCc.value || '').replace(/[^0-9]/g, '');
    var ageRaw = String(elCarAge.value || '').replace(/[^0-9]/g, '');
    var cc = ccRaw === '' ? 0 : parseInt(ccRaw, 10);
    var age = ageRaw === '' ? 0 : parseInt(ageRaw, 10);

    var r = FC.calcCarTax({ cc: cc, age: age, month: carState.month });

    if (cc <= 0) {
      setText($('#car-pay'), '배기량을 입력해 주세요');
      setText($('#car-pay-sub'), '예: 아반떼 1,598cc · 쏘나타 1,998cc · 그랜저 2,497cc');
      ['car-credit', 'car-credit-rate', 'car-annual', 'car-discount', 'car-base-full', 'car-base', 'car-edu', 'car-total-paid', 'car-first-half', 'car-second-half'].forEach(function (id) { setText($('#' + id), '—'); });
      var tb = $('#car-breakdown'); if (tb) tb.innerHTML = '';
      var cb = $('#car-compare'); if (cb) cb.innerHTML = '';
      return;
    }

    // 결과 카드
    var isHalf = r.current.type === 'half';
    setText($('#car-pay-label'), isHalf ? (r.current.label + ' 연납 납부액 (제2기분)') : (r.current.label + ' 연납 납부액 (1년 치 한 번에)'));
    setText($('#car-pay'), fmtWon(r.payable));
    setText($('#car-pay-sub'), isHalf
      ? ('제1기분 ' + fmtWon(r.firstHalf) + '은 6월 정기분으로 따로 내고, 2027년 총 납부액은 ' + fmtWon(r.totalPaid) + '이에요.')
      : ('2027년 총 납부액 ' + fmtWon(r.totalPaid) + ' · 연세액 ' + fmtWon(r.annual) + '에서 ' + fmtWon(r.credit) + ' 절약'));

    setText($('#car-credit'), fmtWon(r.credit));
    setText($('#car-credit-rate'), pct(r.creditRateOfAnnual, 2) + '% (연세액 대비)');
    setText($('#car-annual'), fmtWon(r.annual));
    setText($('#car-discount'), r.discountPct > 0 ? (r.discountPct + '% 경감 (본세 ' + fmtWon(r.baseFull) + ' → ' + fmtWon(r.baseTax) + ')') : '차령 경감 없음 (신차·2년차 이하)');
    setText($('#car-total-paid'), fmtWon(r.totalPaid));

    // 상세 표
    var periodText = FC.CAR_TAX.months[r.month].period;
    var creditFormula;
    if (r.month === 1) creditFormula = '연세액 × 334/365 × 5%';
    else if (r.month === 3) creditFormula = '연세액 × 275/365 × 5%';
    else if (r.month === 6) creditFormula = '제2기분 세액 × 5%';
    else creditFormula = '제2기분 세액 × 92/184 × 5%';

    var rows = [
      ['배기량·적용 세율', fmtNum(r.cc) + 'cc × ' + r.ratePerCc + '원/cc', '비영업용 승용차 표준세율'],
      ['자동차세 본세(경감 전)', fmtWon(r.baseFull), '배기량 × cc당 세율'],
      ['차령 경감', (r.discountPct > 0 ? '−' + fmtWon(r.baseFull - r.baseTax) + ' (' + r.discountPct + '%)' : '0원 (0%)'), '차령 ' + r.age + '년 · 3년차부터 매년 5%, 12년차 이상 50%'],
      ['자동차세 본세(경감 후)', fmtWon(r.baseTax), '연세액 기준'],
      ['지방교육세', fmtWon(r.eduTax), '자동차세의 30%'],
      ['연세액', fmtWon(r.annual), '본세 + 지방교육세'],
      ['연납 공제액', '−' + fmtWon(r.credit), creditFormula + ' → 연세액의 ' + pct(r.creditRateOfAnnual, 2) + '%'],
      ['연납 납부액' + (isHalf ? ' (제2기분)' : ''), fmtWon(r.payable), r.current.label + ' 연납 기간 ' + periodText],
      ['2027년 총 납부액', fmtWon(r.totalPaid), isHalf ? ('제1기분 ' + fmtWon(r.firstHalf) + ' + 연납 납부액 ' + fmtWon(r.payable)) : '연납으로 한 번에 납부']
    ];
    var tbody = $('#car-breakdown');
    if (tbody) {
      tbody.innerHTML = rows.map(function (row) {
        return '<tr><th scope="row">' + row[0] + '</th><td class="num">' + row[1] + '</td><td class="note">' + row[2] + '</td></tr>';
      }).join('');
    }

    // 4개 시기 비교
    var compareRows = [1, 3, 6, 9].map(function (m) {
      var o = r.options[m];
      var cur = m === r.month;
      return '<tr class="' + (cur ? 'active-row' : '') + '">' +
        '<th scope="row">' + o.label + ' <span class="muted">(' + o.period.replace('2027.', '') + ')</span>' + (cur ? ' <span class="chip-now">선택</span>' : '') + '</th>' +
        '<td class="num">' + fmtWon(o.credit) + '</td>' +
        '<td class="num">' + pct(o.creditRateOfAnnual, 2) + '%</td>' +
        '<td class="num">' + fmtWon(o.payable) + (o.type === 'half' ? '<div class="tiny">+ 제1기분 ' + fmtWon(o.firstHalf) + ' 별도</div>' : '') + '</td>' +
        '</tr>';
    }).join('');
    var compareBody = $('#car-compare');
    if (compareBody) compareBody.innerHTML = compareRows;

    // 참고 문구
    var note = $('#car-note');
    if (note) {
      var msgs = [];
      if (r.month === 6 || r.month === 9) msgs.push('6월·9월 연납은 하반기(제2기분)만 공제되고, 제1기분은 따로 내야 해요. 1월·3월 연납이 가장 유리합니다.');
      if (r.discountPct === 50) msgs.push('차령 12년차 이상은 경감률 50% 상한이 적용됐어요.');
      if (r.cc <= 1000) msgs.push('1,000cc 이하 경차·소형차는 지자체 감면(경차 감면 등)이 따로 있을 수 있어요.');
      if (r.annual <= 100000) msgs.push('연세액 10만원 이하 차량은 1월·3월에만 연납 신청이 열려요.');
      msgs.push('지자체 조례·감면(경차·장애인·친환경차)·끝전 처리에 따라 몇 원 차이가 날 수 있어요. 실제 금액은 위택스(서울은 이택스·STAX) 신고 화면을 기준으로 확인하세요.');
      note.textContent = msgs.join(' ');
    }
  }

  $$('[data-car-month]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      carState.month = parseInt(btn.getAttribute('data-car-month'), 10);
      $$('[data-car-month]').forEach(function (b) {
        var on = b === btn;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      renderCarTax();
    });
  });

  $$('[data-car-cc]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      elCarCc.value = btn.getAttribute('data-car-cc');
      renderCarTax();
    });
  });

  [elCarCc, elCarAge].forEach(function (el) {
    if (!el) return;
    el.addEventListener('input', renderCarTax);
    el.addEventListener('change', renderCarTax);
  });

  /* ═══════════════════════════════════════════════════════════════════
     3-1. 전월세 전환 계산기
     ═══════════════════════════════════════════════════════════════════ */
  var rentState = { mode: 'deposit2monthly', rateAuto: true };

  var elRentBase = $('#rent-baserate');
  var elRentRate = $('#rent-rate');
  var elRentLegal = $('#rent-legalrate');

  function syncRentLegal(syncRateInput) {
    var base = readAmount(elRentBase);
    if (isNaN(base)) base = FC.RENT.baseRate;
    var legal = FC.legalConversionRate(base);
    setText(elRentLegal, pct(legal, 2) + '%');
    if (syncRateInput && rentState.rateAuto) {
      elRentRate.value = String(legal);
    }
    return legal;
  }

  function renderRent() {
    var legal = syncRentLegal(false);
    var rate = readAmount(elRentRate);
    if (isNaN(rate)) rate = legal;

    var gA = $('#rent-fields-deposit2monthly');
    var gB = $('#rent-fields-monthly2deposit');
    var gC = $('#rent-fields-diagnose');
    if (gA) gA.hidden = rentState.mode !== 'deposit2monthly';
    if (gB) gB.hidden = rentState.mode !== 'monthly2deposit';
    if (gC) gC.hidden = rentState.mode !== 'diagnose';

    var outLabel = $('#rent-result-label');
    var outBig = $('#rent-result');
    var outSub = $('#rent-result-sub');
    var outDetail = $('#rent-result-detail');

    if (rentState.mode === 'deposit2monthly') {
      var oldDep = readManWon($('#rent-old-deposit'));
      var newDep = readManWon($('#rent-new-deposit'));
      if (isNaN(oldDep) || isNaN(newDep) || oldDep <= 0) {
        setText(outLabel, '월세 전환 상한');
        setText(outBig, '—');
        setText(outSub, '전세보증금과 전환 후 보증금을 입력해 주세요.');
        setText(outDetail, '');
        return;
      }
      var res = FC.depositToMonthly(oldDep, newDep, rate);
      setText(outLabel, '월세 전환 상한 (월)');
      setText(outBig, fmtWon(res.monthly));
      setText(outSub, '전환할 보증금 ' + fmtWon(res.converted) + ' × 전환율 ' + pct(res.rate, 2) + '% ÷ 12');
      var cmpLegal = res.rate > legal + 1e-9 ? ' (법정 상한 ' + pct(legal, 2) + '%를 넘는 전환율이에요 — 실제 계약은 법정 상한 이하만 유효)' : ' (법정 상한 ' + pct(legal, 2) + '% 이하)';
      setText(outDetail, '전세보증금 ' + fmtKrwShort(res.deposit) + ' → 보증금 ' + fmtKrwShort(res.newDeposit) + ' + 월세 ' + fmtWon(res.monthly) + ' · 연 ' + fmtWon(res.monthly * 12) + cmpLegal);
    } else if (rentState.mode === 'monthly2deposit') {
      var monthlyWon = readManWon($('#rent-monthly-in'));
      if (isNaN(monthlyWon) || monthlyWon <= 0) {
        setText(outLabel, '보증금으로 환산');
        setText(outBig, '—');
        setText(outSub, '월세를 입력해 주세요.');
        setText(outDetail, '');
        return;
      }
      var res2 = FC.monthlyToDeposit(monthlyWon, rate);
      setText(outLabel, '같은 전환율을 적용하면 필요한 보증금');
      setText(outBig, fmtWon(res2.deposit));
      setText(outSub, '월세 ' + fmtWon(res2.monthly) + ' × 12 ÷ 전환율 ' + pct(res2.rate, 2) + '%');
      setText(outDetail, '참고용 환산입니다. 법정 상한은 보증금을 월세로 바꿀 때 적용되고, 반대 방향은 시장 전환율에 따라 달라요. (약 ' + fmtKrwShort(res2.deposit) + ')');
    } else {
      var jeonse = readManWon($('#rent-jeonse'));
      var depC = readManWon($('#rent-deposit-c'));
      var monC = readManWon($('#rent-monthly-c'));
      if (isNaN(jeonse) || isNaN(depC) || isNaN(monC) || jeonse <= 0) {
        setText(outLabel, '실제 전환율');
        setText(outBig, '—');
        setText(outSub, '전세보증금·월세보증금·월세를 입력해 주세요.');
        setText(outDetail, '');
        return;
      }
      var diag = FC.actualConversionRate(jeonse, depC, monC);
      if (!diag.valid) {
        setText(outLabel, '실제 전환율');
        setText(outBig, '계산 불가');
        setText(outSub, '전세보증금이 월세보증금보다 커야 전환율을 구할 수 있어요.');
        setText(outDetail, '');
        return;
      }
      var over = diag.rate > legal + 1e-9;
      setText(outLabel, '실제 전환율 (연)');
      setText(outBig, pct(diag.rate, 2) + '%');
      if (over) {
        var capMonthly = Math.floor(diag.gap * (legal / 100) / 12);
        var excessMonthly = Math.max(0, monC - capMonthly);
        setText(outSub, '법정 상한 ' + pct(legal, 2) + '% 초과 — 초과분 반환을 청구할 수 있어요 (주택임대차보호법 제10조의2)');
        setText(outDetail, '월세 ' + fmtWon(monC) + ' × 12 ÷ 줄어든 보증금 ' + fmtWon(diag.gap) + ' = ' + pct(diag.rate, 2) + '% · 법정 상한 기준 월세는 ' + fmtWon(capMonthly) + '이라 월 ' + fmtWon(excessMonthly) + ' (연 ' + fmtWon(excessMonthly * 12) + ') 초과예요.');
      } else {
        setText(outSub, '법정 상한 ' + pct(legal, 2) + '% 이내예요.');
        setText(outDetail, '월세 ' + fmtWon(monC) + ' × 12 ÷ 줄어든 보증금 ' + fmtWon(diag.gap) + ' = ' + pct(diag.rate, 2) + '% (법정 상한 ' + pct(legal, 2) + '%, 여유 ' + pct(legal - diag.rate, 2) + '%p)');
      }
    }
  }

  $$('[data-rent-mode]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      rentState.mode = btn.getAttribute('data-rent-mode');
      $$('[data-rent-mode]').forEach(function (b) {
        var on = b === btn;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      renderRent();
    });
  });

  if (elRentBase) {
    elRentBase.addEventListener('input', function () {
      rentState.rateAuto = true;
      syncRentLegal(true);
      renderRent();
    });
  }
  if (elRentRate) {
    elRentRate.addEventListener('input', function () {
      var v = readAmount(elRentRate);
      var legal = FC.legalConversionRate(readAmount(elRentBase));
      rentState.rateAuto = (!isNaN(v) && Math.abs(v - legal) < 1e-9);
      renderRent();
    });
  }
  var btnRentReset = $('#rent-rate-reset');
  if (btnRentReset) {
    btnRentReset.addEventListener('click', function () {
      rentState.rateAuto = true;
      syncRentLegal(true);
      renderRent();
    });
  }
  $$('#panel-rent input[data-rent]').forEach(function (el) {
    el.addEventListener('input', renderRent);
    el.addEventListener('change', renderRent);
  });

  /* ═══════════════════════════════════════════════════════════════════
     3-2. 주택 중개보수 계산기
     ═══════════════════════════════════════════════════════════════════ */
  var broState = { type: 'sale' };

  var BRO_RANGE_LABELS = {
    '0-50000000': '5천만원 미만',
    '50000000-200000000': '5천만원 이상 ~ 2억원 미만',
    '200000000-900000000': '2억원 이상 ~ 9억원 미만',
    '900000000-1200000000': '9억원 이상 ~ 12억원 미만',
    '50000000-100000000': '5천만원 이상 ~ 1억원 미만',
    '100000000-600000000': '1억원 이상 ~ 6억원 미만',
    '600000000-1200000000': '6억원 이상 ~ 12억원 미만',
    '1200000000-1500000000': '12억원 이상 ~ 15억원 미만'
  };
  function brokerageRangeLabel(b) {
    if (b.from === 0) return '5천만원 미만';
    if (b.to === Infinity) return '15억원 이상';
    return BRO_RANGE_LABELS[b.from + '-' + b.to] || (fmtKrwShort(b.from) + ' 이상 ~ ' + fmtKrwShort(b.to) + ' 미만');
  }

  function renderBrokerage() {
    var fSale = $('#bro-fields-sale');
    var fLease = $('#bro-fields-lease');
    var fMonthly = $('#bro-fields-monthly');
    if (fSale) fSale.hidden = broState.type !== 'sale';
    if (fLease) fLease.hidden = broState.type !== 'jeonse';
    if (fMonthly) fMonthly.hidden = broState.type !== 'monthly';

    var opts = { type: broState.type };
    if (broState.type === 'sale') opts.amount = readManWon($('#bro-amount-sale'));
    else if (broState.type === 'jeonse') opts.amount = readManWon($('#bro-amount-lease'));
    else {
      opts.deposit = readManWon($('#bro-deposit'));
      opts.monthly = readManWon($('#bro-monthly'));
    }

    // 구간표 (현재 유형)
    var tableType = broState.type === 'sale' ? 'sale' : 'lease';
    var table = FC.BROKERAGE[tableType];
    var invalidInput;
    if (broState.type === 'monthly') {
      invalidInput = isNaN(opts.deposit) || isNaN(opts.monthly) || (opts.deposit <= 0 && opts.monthly <= 0);
    } else {
      invalidInput = isNaN(opts.amount) || opts.amount <= 0;
    }
    var r = FC.calcBrokerage(invalidInput ? { type: broState.type } : opts);
    var tableBody = $('#bro-table');
    if (tableBody) {
      tableBody.innerHTML = table.map(function (b) {
        var label = brokerageRangeLabel(b);
        var active = (!invalidInput && r.dealAmount > 0 && r.bracket === b);
        return '<tr class="' + (active ? 'active-row' : '') + '">' +
          '<th scope="row">' + label + '</th>' +
          '<td class="num">' + (b.rate * 100).toFixed(1) + '%</td>' +
          '<td class="num">' + (b.cap ? fmtWon(b.cap) : '한도 없음') + '</td>' +
          '</tr>';
      }).join('');
    }

    if (invalidInput || isNaN(r.dealAmount) || r.dealAmount <= 0) {
      setText($('#bro-result'), '—');
      setText($('#bro-result-sub'), broState.type === 'monthly' ? '보증금과 월세를 입력해 주세요.' : '거래금액을 입력해 주세요.');
      setText($('#bro-deal-amount'), '—');
      setText($('#bro-rate'), '—');
      setText($('#bro-cap'), '—');
      setText($('#bro-detail'), '');
      return;
    }

    setText($('#bro-result'), fmtWon(r.commission));
    var capNote = r.cap
      ? (r.capped ? ('한도액 ' + fmtWon(r.cap) + ' 적용 (거래금액 × 요율 = ' + fmtWon(r.raw) + ')') : ('한도액 ' + fmtWon(r.cap) + ' 이내'))
      : '한도액 없음';
    setText($('#bro-result-sub'), '상한요율 ' + r.ratePct.toFixed(1) + '% · ' + capNote + ' · 부가가치세 별도');
    setText($('#bro-deal-amount'), fmtKrwShort(r.dealAmount) + ' (' + fmtWon(r.dealAmount) + ')');
    setText($('#bro-rate'), r.ratePct.toFixed(1) + '%');
    setText($('#bro-cap'), r.cap ? fmtWon(r.cap) : '한도 없음');

    var detail = $('#bro-detail');
    if (detail) {
      if (broState.type === 'monthly' && r.monthlyInfo) {
        var mi = r.monthlyInfo;
        detail.textContent = '월세 거래금액 = 보증금 ' + fmtWon(mi.deposit) + ' + 월세 ' + fmtWon(mi.monthlyRent) +
          ' × ' + mi.multiplier + ' = ' + fmtWon(mi.dealAmount) +
          (mi.multiplier === 70 ? ' (보증금 + 월세×100 산정액이 5천만원 미만이라 ×70으로 재산정)' : '') + '.';
      } else {
        detail.textContent = '거래금액 ' + fmtWon(r.dealAmount) + ' × 상한요율 ' + r.ratePct.toFixed(1) + '% = ' +
          fmtWon(r.raw) + (r.capped ? ' → 한도액 ' + fmtWon(r.cap) + ' 적용' : '') + '.';
      }
    }
  }

  $$('[data-bro-type]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      broState.type = btn.getAttribute('data-bro-type');
      $$('[data-bro-type]').forEach(function (b) {
        var on = b === btn;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      renderBrokerage();
    });
  });

  $$('#panel-rent input[data-bro]').forEach(function (el) {
    el.addEventListener('input', renderBrokerage);
    el.addEventListener('change', renderBrokerage);
  });

  /* ─────────────────────────── 초기 렌더 ─────────────────────────── */
  renderSalary();
  renderCarTax();
  renderRent();
  renderBrokerage();
})();
