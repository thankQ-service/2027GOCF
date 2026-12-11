// GOCF 2027 관리자 (admin.js)
// - 이 파일은 localStorage에 저장된 신청만 보여줍니다.
// - 비밀번호 게이트는 로컬 편의 기능일 뿐, 진짜 보안이 아닙니다.
//   실제 운영에서는 반드시 백엔드 인증을 사용하세요.
// - 화면 출력은 textContent만 사용합니다 (XSS 방지).
(function () {
  'use strict';

  var STORAGE_KEY = 'gocf27_applications';
  var PASS_KEY = 'gocf27_admin_pass_hash';

  var gate = document.getElementById('gate');
  var dashboard = document.getElementById('dashboard');
  var gateForm = document.getElementById('gate-form');
  var gateError = document.getElementById('gate-error');
  var passwordInput = document.getElementById('admin-password');
  var gateBtn = document.getElementById('gate-btn');
  var gateHelp = document.getElementById('gate-help');
  var searchInput = document.getElementById('search');
  var filterType = document.getElementById('filter-type');
  var filterStatus = document.getElementById('filter-status');
  var listBody = document.getElementById('list-body');
  var statsBox = document.getElementById('stats');
  var countText = document.getElementById('count-text');
  var dialog = document.getElementById('detail-dialog');
  var detailBody = document.getElementById('detail-body');
  var detailStatus = document.getElementById('detail-status');
  var currentReceipt = null;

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

  function sha256Hex(text) {
    if (window.crypto && crypto.subtle) {
      return crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
        .then(function (buf) {
          return Array.from(new Uint8Array(buf)).map(function (b) {
            return b.toString(16).padStart(2, '0');
          }).join('');
        });
    }
    // 구형 브라우저용 폴백: 해시가 아닌 단순 인코딩이라 보안이 더 약합니다.
    return Promise.resolve('plain:' + btoa(unescape(encodeURIComponent(text))));
  }

  function showGateError(msg) {
    gateError.textContent = msg;
    gateError.hidden = !msg;
  }

  // 처음이면 비밀번호 설정, 이후에는 확인 모드입니다.
  if (!localStorage.getItem(PASS_KEY)) {
    gateHelp.textContent = '처음 사용할 때는 관리용 비밀번호를 정해 주세요. 8자 이상으로 정하고, 이 비밀번호는 이 브라우저에만 저장됩니다. 진짜 보안이 아니라는 점을 꼭 기억하세요.';
    gateBtn.textContent = '비밀번호 정하고 입장하기';
  }

  gateForm.addEventListener('submit', function (event) {
    event.preventDefault();
    var pw = passwordInput.value;
    if (pw.length < 8) {
      showGateError('비밀번호는 8자 이상이어야 합니다.');
      return;
    }
    var stored = localStorage.getItem(PASS_KEY);
    sha256Hex(pw).then(function (hash) {
      if (!stored) {
        localStorage.setItem(PASS_KEY, hash);
        openDashboard();
      } else if (hash === stored) {
        openDashboard();
      } else {
        showGateError('비밀번호가 맞지 않습니다.');
        passwordInput.select();
      }
    });
  });

  function openDashboard() {
    gate.hidden = true;
    dashboard.hidden = false;
    render();
  }

  function filtered() {
    var q = (searchInput.value || '').trim().toLowerCase();
    var type = filterType.value;
    var status = filterStatus.value;
    return loadApplications().filter(function (item) {
      if (type) {
        var itemType = item.type || '(미선택)';
        if (itemType !== type) return false;
      }
      if (status && item.status !== status) return false;
      if (q) {
        var hay = [item.name, item.email, item.affiliation, item.description, item.receipt]
          .join(' ').toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function renderStats(list) {
    var byType = {};
    var byStatus = {};
    list.forEach(function (item) {
      var t = item.type || '(미선택)';
      byType[t] = (byType[t] || 0) + 1;
      byStatus[item.status || '접수'] = (byStatus[item.status || '접수'] || 0) + 1;
    });
    statsBox.textContent = '';
    var total = document.createElement('div');
    total.className = 'stat';
    var totalNum = document.createElement('strong');
    totalNum.textContent = String(list.length);
    var totalLabel = document.createElement('span');
    totalLabel.textContent = '총 접수';
    total.appendChild(totalNum);
    total.appendChild(totalLabel);
    statsBox.appendChild(total);

    Object.keys(byStatus).sort().forEach(function (key) {
      var el = document.createElement('div');
      el.className = 'stat';
      var n = document.createElement('strong');
      n.textContent = String(byStatus[key]);
      var l = document.createElement('span');
      l.textContent = key;
      el.appendChild(n);
      el.appendChild(l);
      statsBox.appendChild(el);
    });
    Object.keys(byType).sort().forEach(function (key) {
      var el2 = document.createElement('div');
      el2.className = 'stat';
      var n2 = document.createElement('strong');
      n2.textContent = String(byType[key]);
      var l2 = document.createElement('span');
      l2.textContent = key;
      el2.appendChild(n2);
      el2.appendChild(l2);
      statsBox.appendChild(el2);
    });
  }

  function render() {
    var all = loadApplications();
    var list = filtered();
    renderStats(all);
    countText.textContent = '전체 ' + all.length + '건 중 ' + list.length + '건을 보여줍니다. 최신 접수 순입니다.';
    listBody.textContent = '';
    if (list.length === 0) {
      var tr = document.createElement('tr');
      var td = document.createElement('td');
      td.colSpan = 7;
      td.textContent = '표시할 신청이 없습니다. 아직 신청이 없거나, 검색·필터 조건에 맞는 신청이 없습니다.';
      tr.appendChild(td);
      listBody.appendChild(tr);
      return;
    }
    // 최신 접수 순
    list.slice().sort(function (a, b) {
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    }).forEach(function (item) {
      var tr = document.createElement('tr');

      function cell(text) {
        var c = document.createElement('td');
        c.textContent = text;
        return c;
      }

      tr.appendChild(cell(item.receipt || ''));
      tr.appendChild(cell(item.name || ''));
      tr.appendChild(cell(item.email || ''));
      tr.appendChild(cell(item.type || '(미선택)'));

      var statusTd = document.createElement('td');
      var statusSpan = document.createElement('span');
      statusSpan.className = 'status';
      statusSpan.dataset.status = item.status || '접수';
      statusSpan.textContent = item.status || '접수';
      statusTd.appendChild(statusSpan);
      tr.appendChild(statusTd);

      var date = item.createdAt ? new Date(item.createdAt) : null;
      tr.appendChild(cell(date && !isNaN(date) ? date.toLocaleString('ko-KR') : ''));

      var actionTd = document.createElement('td');
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-secondary';
      btn.textContent = '상세';
      btn.addEventListener('click', function () { openDetail(item.receipt); });
      actionTd.appendChild(btn);
      tr.appendChild(actionTd);

      listBody.appendChild(tr);
    });
  }

  function openDetail(receipt) {
    var item = loadApplications().find(function (x) { return x.receipt === receipt; });
    if (!item) return;
    currentReceipt = receipt;
    detailBody.textContent = '';
    var rows = [
      ['접수번호', item.receipt],
      ['이름', item.name],
      ['이메일', item.email],
      ['연락처', item.phone || '-'],
      ['소속', item.affiliation || '-'],
      ['참가 유형', item.type || '(미선택)'],
      ['참가 동기', item.description],
      ['상태', item.status],
      ['접수일', item.createdAt ? new Date(item.createdAt).toLocaleString('ko-KR') : '-'],
      ['백엔드 전송 여부', item.sentToBackend ? '전송됨' : '로컬 대기열에만 저장됨']
    ];
    rows.forEach(function (row) {
      var p = document.createElement('p');
      var b = document.createElement('strong');
      b.textContent = row[0] + ': ';
      p.appendChild(b);
      p.appendChild(document.createTextNode(row[1] || ''));
      detailBody.appendChild(p);
    });
    detailStatus.value = item.status || '접수';
    dialog.showModal();
  }

  document.getElementById('detail-close').addEventListener('click', function () {
    dialog.close();
  });
  document.getElementById('detail-save').addEventListener('click', function () {
    var list = loadApplications();
    var item = list.find(function (x) { return x.receipt === currentReceipt; });
    if (item) {
      item.status = detailStatus.value;
      saveApplications(list);
      render();
    }
    dialog.close();
  });
  document.getElementById('detail-delete').addEventListener('click', function () {
    if (!currentReceipt) return;
    if (!window.confirm('접수번호 ' + currentReceipt + ' 신청을 삭제할까요? 삭제하면 되돌릴 수 없습니다.')) return;
    var list = loadApplications().filter(function (x) { return x.receipt !== currentReceipt; });
    saveApplications(list);
    dialog.close();
    render();
  });

  function csvEscape(value) {
    var s = String(value == null ? '' : value);
    if (/[",\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  document.getElementById('export-csv').addEventListener('click', function () {
    var list = filtered();
    var header = ['접수번호', '이름', '이메일', '연락처', '소속', '참가 유형', '참가 동기', '상태', '접수일', '백엔드 전송 여부'];
    var lines = [header.map(csvEscape).join(',')];
    list.forEach(function (item) {
      lines.push([
        item.receipt, item.name, item.email, item.phone, item.affiliation,
        item.type, item.description, item.status, item.createdAt,
        item.sentToBackend ? '전송됨' : '로컬 저장'
      ].map(csvEscape).join(','));
    });
    var blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'gocf27-applications.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  });

  [searchInput, filterType, filterStatus].forEach(function (el) {
    el.addEventListener('input', render);
    el.addEventListener('change', render);
  });
})();
