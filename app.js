// GOCF 2027 신청 폼 (app.js)
// - 백엔드가 설정되면 config.js의 endpoint로 fetch POST를 시도합니다.
// - endpoint가 비어 있으면 localStorage 대기열에만 저장합니다.
// - 화면에 표시할 때는 textContent만 사용합니다. innerHTML에 사용자
//   입력값을 넣지 마세요 (XSS 방지).
(function () {
  'use strict';

  var STORAGE_KEY = 'gocf27_applications';
  var LAST_SUBMIT_KEY = 'gocf27_last_submit';

  var form = document.getElementById('apply-form');
  var submitBtn = document.getElementById('submit-btn');
  var formError = document.getElementById('form-error');
  var successBox = document.getElementById('success');

  function config() {
    return window.GOCF27_CONFIG || { endpoint: '', minResubmitSeconds: 30 };
  }

  function loadApplications() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      var list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (e) {
      return [];
    }
  }

  function saveApplications(list) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  }

  function makeReceiptNumber(existing) {
    var taken = {};
    existing.forEach(function (item) { taken[item.receipt] = true; });
    var receipt = '';
    for (var i = 0; i < 20; i++) {
      receipt = 'GOCF27-' + String(1000 + Math.floor(Math.random() * 9000));
      if (!taken[receipt]) return receipt;
    }
    return 'GOCF27-' + String(Date.now()).slice(-4);
  }

  function setError(id, message) {
    var el = document.getElementById(id);
    if (!el) return;
    if (message) {
      el.textContent = message;
      el.hidden = false;
    } else {
      el.textContent = '';
      el.hidden = true;
    }
  }

  function markInvalid(input, hasError) {
    if (hasError) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }

  function validateField(input) {
    var value = input.value.trim();
    var error = '';
    if (input.id === 'name') {
      if (!value) error = '이름을 입력해 주세요.';
      else if (value.length > 50) error = '이름은 50자 이내로 입력해 주세요.';
    } else if (input.id === 'email') {
      if (!value) error = '이메일을 입력해 주세요.';
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) error = '이메일 형식을 확인해 주세요. 예: hello@example.com';
      else if (value.length > 100) error = '이메일은 100자 이내로 입력해 주세요.';
    } else if (input.id === 'phone') {
      if (value && !/^[0-9+\-()\s]{7,20}$/.test(value)) error = '연락처 형식을 확인해 주세요. 숫자, +, -, 괄호만 사용할 수 있습니다.';
    } else if (input.id === 'affiliation') {
      if (value.length > 100) error = '소속은 100자 이내로 입력해 주세요.';
    } else if (input.id === 'description') {
      if (!value) error = '참가하고 싶은 이유를 입력해 주세요.';
      else if (value.length < 10) error = '참가 이유는 10자 이상 적어 주세요. (' + value.length + '/10자)';
      else if (value.length > 1000) error = '참가 이유는 1000자 이내로 입력해 주세요.';
    }
    var errorId = input.id + '-error';
    setError(errorId, error);
    markInvalid(input, !!error);
    return !error;
  }

  function updateCount() {
    var ta = document.getElementById('description');
    var count = document.getElementById('description-count');
    if (ta && count) count.textContent = String(ta.value.length);
  }

  ['name', 'email', 'phone', 'affiliation', 'description'].forEach(function (id) {
    var input = document.getElementById(id);
    if (!input) return;
    input.addEventListener('input', function () {
      validateField(input);
      if (id === 'description') updateCount();
    });
    input.addEventListener('blur', function () { validateField(input); });
  });

  var consent = document.getElementById('consent');
  if (consent) {
    consent.addEventListener('change', function () {
      setError('consent-error', consent.checked ? '' : '개인정보 수집·이용에 동의해야 신청할 수 있습니다.');
    });
  }

  function showSuccess(record) {
    form.hidden = true;
    successBox.hidden = false;
    // textContent만 사용: 사용자 입력이 HTML로 해석되지 않습니다.
    document.getElementById('receipt-number').textContent = record.receipt;
    document.getElementById('success-name').textContent = record.name;
    document.getElementById('success-email').textContent = record.email;
    successBox.focus();
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    setError('form-error', '');

    var ids = ['name', 'email', 'phone', 'affiliation', 'description'];
    var ok = true;
    ids.forEach(function (id) {
      var input = document.getElementById(id);
      if (input && !validateField(input)) ok = false;
    });
    if (!consent.checked) {
      setError('consent-error', '개인정보 수집·이용에 동의해야 신청할 수 있습니다.');
      ok = false;
    } else {
      setError('consent-error', '');
    }
    if (!ok) {
      setError('form-error', '입력한 내용을 다시 확인해 주세요. 빨간색으로 표시된 항목이 있습니다.');
      var firstInvalid = form.querySelector('[aria-invalid="true"]') || consent;
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    // 속도 제한: 같은 브라우저에서 너무 빠른 반복 제출 방지
    var cfg = config();
    var now = Date.now();
    var last = Number(localStorage.getItem(LAST_SUBMIT_KEY) || 0);
    var minMs = (cfg.minResubmitSeconds || 30) * 1000;
    if (now - last < minMs) {
      var wait = Math.ceil((minMs - (now - last)) / 1000);
      setError('form-error', '너무 빠르게 다시 제출하고 있습니다. ' + wait + '초 뒤에 다시 시도해 주세요.');
      return;
    }

    // 중복 제출 방지
    submitBtn.disabled = true;
    submitBtn.textContent = '제출하는 중…';

    var list = loadApplications();
    var record = {
      receipt: makeReceiptNumber(list),
      name: document.getElementById('name').value.trim(),
      email: document.getElementById('email').value.trim(),
      phone: document.getElementById('phone').value.trim(),
      affiliation: document.getElementById('affiliation').value.trim(),
      type: document.getElementById('type').value,
      description: document.getElementById('description').value.trim(),
      status: '접수',
      createdAt: new Date().toISOString(),
      sentToBackend: false
    };

    function finish(sent) {
      record.sentToBackend = sent;
      // 백엔드가 없어도 로컬 대기열에 저장해두면,
      // 관리자가 admin.html에서 확인할 수 있습니다.
      list.push(record);
      saveApplications(list);
      localStorage.setItem(LAST_SUBMIT_KEY, String(Date.now()));
      submitBtn.disabled = false;
      submitBtn.textContent = '신청하기';
      showSuccess(record);
    }

    var endpoint = (cfg.endpoint || '').trim();
    if (!endpoint) {
      // 백엔드 미연결: 서버 전송 없이 로컬 대기열에만 저장합니다.
      finish(false);
      return;
    }

    // Apps Script 웹 앱과 CORS preflight를 피하기 위해 text/plain으로 보냅니다.
    // 서버(Code.gs)는 본문을 JSON으로 읽습니다.
    fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(record)
    }).then(function (res) {
      if (!res.ok) throw new Error('서버 오류: ' + res.status);
      finish(true);
    }).catch(function () {
      // 전송 실패 시에도 신청이 사라지지 않게 로컬 대기열에 저장합니다.
      finish(false);
      var note = document.querySelector('#success .hint');
      if (note) note.textContent = '서버 전송에 실패해 이 브라우저의 대기열에 저장했습니다. 운영자에게 접수번호를 알려 주세요.';
    });
  });

  document.getElementById('apply-again').addEventListener('click', function () {
    form.reset();
    updateCount();
    successBox.hidden = true;
    form.hidden = false;
    submitBtn.disabled = false;
    document.getElementById('name').focus();
  });

  updateCount();
})();
