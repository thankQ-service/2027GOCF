/**
 * 2027GOCF 신청 백엔드 — Google Apps Script
 *
 * 연결된 시트: 2027GOCF 신청 목록
 * https://docs.google.com/spreadsheets/d/13mOMeBqBRAR93A6wKxR4E3Wtsq-4TPY_WV8S4tjg1Qg/edit
 * 시트 탭: 시트1
 * 헤더: 접수번호 | 이름 | 이메일 | 연락처 | 소속 | 참가유형 | 참가동기 | 상태 | 신청일시 | 비고
 *
 * 배포 방법:
 * 1. script.google.com → 새 프로젝트 → 이 파일 내용을 Code.gs에 붙여넣기
 * 2. 상수 SPREADSHEET_ID가 아래 시트 ID와 같은지 확인
 * 3. 배포 → 새 배포 → 유형: 웹 앱
 *    - 실행 사용자: 나
 *    - 액세스 권한: 모든 사용자 (Anyone)
 * 4. 배포 URL(https://script.google.com/macros/s/XXXX/exec)을
 *    config.js의 endpoint에 넣고 GitHub에 푸시
 *
 * 주의: 신청 폼(app.js)은 preflight를 피하기 위해
 * Content-Type: text/plain 으로 POST합니다. Apps Script는
 * e.postData.contents에서 JSON을 읽습니다.
 */

const SPREADSHEET_ID = '13mOMeBqBRAR93A6wKxR4E3Wtsq-4TPY_WV8S4tjg1Qg';
const SHEET_NAME = '시트1';

function doGet() {
  return jsonOut({ ok: true, service: '2027GOCF', message: 'OK' });
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonOut({ ok: false, error: 'empty body' });
    }
    const data = JSON.parse(e.postData.contents);

    const name = String(data.name || '').trim();
    const email = String(data.email || '').trim();
    const description = String(data.description || '').trim();
    if (!name || name.length > 50) return jsonOut({ ok: false, error: 'invalid name' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 100) {
      return jsonOut({ ok: false, error: 'invalid email' });
    }
    if (description.length < 10 || description.length > 1000) {
      return jsonOut({ ok: false, error: 'invalid description' });
    }

    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
    sheet.appendRow([
      String(data.receipt || ''),
      name,
      email,
      String(data.phone || '').slice(0, 20),
      String(data.affiliation || '').slice(0, 100),
      String(data.type || '일반 참가').slice(0, 20),
      description,
      String(data.status || '접수'),
      String(data.createdAt || new Date().toISOString()),
      'Apps Script로 접수됨'
    ]);

    return jsonOut({ ok: true, receipt: String(data.receipt || '') });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err && err.message || err) });
  }
}

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
