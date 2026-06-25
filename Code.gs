const DEFAULT_SPREADSHEET_ID = 'YOUR_SPREADSHEET_ID';
const DEFAULT_SHEET_NAME = 'Sheet1';

function doGet(e) {
  return ContentService
    .createTextOutput(JSON.stringify({ success: true, message: 'GAS Web App is running' }))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    function parseRequestData(event) {
      if (event.postData && event.postData.contents) {
        const contentType = (event.postData.type || '').toLowerCase();
        const contents = event.postData.contents || '';
        if (contentType.indexOf('application/json') !== -1) {
          try {
            return JSON.parse(contents);
          } catch (err) {
            return null;
          }
        }
        if (contentType.indexOf('application/x-www-form-urlencoded') !== -1) {
          const params = contents.split('&').map((p) => p.split('='));
          const payloadParam = params.find((p) => p[0] === 'payload');
          const sheetIdParam = params.find((p) => p[0] === 'sheetId');
          const sheetNameParam = params.find((p) => p[0] === 'sheetName');
          return {
            payload: payloadParam ? decodeURIComponent(payloadParam[1] || '') : null,
            sheetId: sheetIdParam ? decodeURIComponent(sheetIdParam[1] || '') : null,
            sheetName: sheetNameParam ? decodeURIComponent(sheetNameParam[1] || '') : null,
          };
        }
      }
      return event.parameter || {};
    }

    const requestData = parseRequestData(e) || {};
    let payload = requestData.payload;
    if (typeof payload === 'string') {
      try {
        payload = JSON.parse(payload);
      } catch (err) {
        throw new Error('payload 格式不是有效 JSON');
      }
    }
    if (!payload) throw new Error('缺少 payload');

    const spreadsheetId = (requestData.sheetId || e.parameter.sheetId || DEFAULT_SPREADSHEET_ID).toString().trim();
    const sheetName = (requestData.sheetName || e.parameter.sheetName || DEFAULT_SHEET_NAME).toString().trim() || DEFAULT_SHEET_NAME;
    if (!spreadsheetId || spreadsheetId === 'YOUR_SPREADSHEET_ID') {
      throw new Error('請先設定 Google 試算表 ID');
    }

    const ss = SpreadsheetApp.openById(spreadsheetId);
    const sheet = ss.getSheetByName(sheetName) || ss.insertSheet(sheetName);

    const headers = ['類別', '備註', '類型', '金額', '建立時間', '同步時間'];
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(headers);
    }

    const row = [
      payload.category || '',
      payload.note || '',
      payload.type || '',
      Number(payload.amount) || 0,
      payload.created ? new Date(Number(payload.created)) : new Date(),
      new Date(),
    ];

    sheet.appendRow(row);

    return ContentService
      .createTextOutput(JSON.stringify({
        success: true,
        spreadsheetId,
        sheetName,
        rowWritten: row.length,
        message: '已成功寫入試算表'
      }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (error) {
    return ContentService
      .createTextOutput(JSON.stringify({ success: false, error: error.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
