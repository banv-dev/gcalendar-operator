/** UI cards and CardService action handlers. */

function buildHomePage() {
  try {
    return [buildSearchCard({})];
  } catch (error) {
    var traceId = logError('buildHomePage', error, {});
    return [buildErrorCard(traceId)];
  }
}

function filterEvents(e) {
  try {
    return updateSearchCard(criteriaFromEvent(e));
  } catch (error) {
    return actionErrorResponse('filterEvents', error, {});
  }
}

function changePage(e) {
  try {
    var criteria = criteriaFromEvent(e);
    if (hasClientFilters(criteria)) {
      criteria.pageIndex = Number(e.parameters.pageIndex || 0);
      criteria.pageToken = '';
    } else {
      criteria.pageToken = e.parameters.pageToken || '';
    }
    return updateSearchCard(criteria);
  } catch (error) {
    return actionErrorResponse('changePage', error, {});
  }
}

function showDeleteConfirmation(e) {
  try {
    var criteria = criteriaFromEvent(e);
    if (!criteria.calendarId) return notificationResponse('Hãy chọn một lịch trước khi xóa.');

    return CardService.newActionResponseBuilder()
      .setNavigation(CardService.newNavigation().pushCard(buildDeleteConfirmationCard(criteria)))
      .build();
  } catch (error) {
    return actionErrorResponse('showDeleteConfirmation', error, {});
  }
}

function deleteMatchingEvents(e) {
  var criteria = {};
  try {
    criteria = criteriaFromEvent(e);
    logInfo('action.deleteMatchingEvents', criteriaLogContext(criteria));
    if (!criteria.calendarId) return notificationResponse('Không tìm thấy lịch cần xóa.');

    var deletedCount = deleteEventsMatchingCriteria(criteria);
    criteria.pageToken = '';
    return CardService.newActionResponseBuilder()
      .setNotification(CardService.newNotification().setText('Đã xóa ' + deletedCount + ' sự kiện.'))
      .setNavigation(CardService.newNavigation().updateCard(buildSearchCard(criteria)))
      .build();
  } catch (error) {
    return actionErrorResponse('deleteMatchingEvents', error, criteriaLogContext(criteria));
  }
}

function updateSearchCard(criteria) {
  return CardService.newActionResponseBuilder()
    .setNavigation(CardService.newNavigation().updateCard(buildSearchCard(criteria)))
    .build();
}

function notificationResponse(message) {
  return CardService.newActionResponseBuilder()
    .setNotification(CardService.newNotification().setText(message))
    .build();
}

function actionErrorResponse(operation, error, context) {
  var traceId = logError(operation, error, context);
  return notificationResponse('Thao tác thất bại. Mã lỗi: ' + traceId + '.');
}

function buildErrorCard(traceId) {
  return CardService.newCardBuilder()
    .setHeader(CardService.newCardHeader().setTitle('Calendar Operator'))
    .addSection(CardService.newCardSection().addWidget(
      CardService.newTextParagraph().setText('Không thể tải add-on. Mã lỗi: ' + traceId + '.')))
    .build();
}

function buildSearchCard(criteria) {
  var card = CardService.newCardBuilder()
    .setHeader(CardService.newCardHeader()
      .setTitle('Calendar Operator')
      .setSubtitle('Lọc và xóa sự kiện trong lịch bạn có quyền chỉnh sửa'));

  var filter = CardService.newCardSection().setHeader('Bộ lọc');
  filter.addWidget(calendarSelector(criteria.calendarId));
  filter.addWidget(datePicker('startDate', 'Từ ngày', criteria.startDate));
  filter.addWidget(datePicker('endDate', 'Đến ngày', criteria.endDate));
  filter.addWidget(CardService.newTextInput()
    .setFieldName('title')
    .setTitle('Tiêu đề chứa')
    .setValue(criteria.title || ''));
  filter.addWidget(CardService.newTextInput()
    .setFieldName('icalUid')
    .setTitle('iCal UID chứa')
    .setValue(criteria.icalUid || ''));
  filter.addWidget(CardService.newButtonSet().addButton(
    CardService.newTextButton()
      .setText('LỌC SỰ KIỆN')
      .setTextButtonStyle(CardService.TextButtonStyle.FILLED)
      .setOnClickAction(CardService.newAction().setFunctionName('filterEvents'))));
  card.addSection(filter);

  if (!criteria.calendarId) {
    card.addSection(CardService.newCardSection().addWidget(
      CardService.newTextParagraph().setText('Chọn một lịch rồi nhấn LỌC SỰ KIỆN để bắt đầu.')));
    return card.build();
  }

  var searchResult = findEvents(criteria);
  var results = CardService.newCardSection()
    .setHeader('Kết quả: ' + searchResult.events.length + (searchResult.hasNextPage ? '+' : '') + ' sự kiện');

  if (!searchResult.events.length) {
    results.addWidget(CardService.newTextParagraph().setText('Không có sự kiện nào khớp với bộ lọc trên trang này.'));
  } else {
    searchResult.events.forEach(function(event) {
      results.addWidget(eventWidget(event));
    });
  }
  results.addWidget(deleteButton(criteria));
  card.addSection(results);

  if (searchResult.hasNextPage || criteria.pageToken || criteria.pageIndex > 0) {
    var paging = CardService.newCardSection();
    if (criteria.pageToken || criteria.pageIndex > 0) paging.addWidget(pagingButton('TRANG ĐẦU', criteria, ''));
    if (searchResult.hasNextPage) paging.addWidget(pagingButton('TRANG TIẾP', criteria, searchResult.nextPageToken));
    card.addSection(paging);
  }
  return card.build();
}

function buildDeleteConfirmationCard(criteria) {
  var section = CardService.newCardSection()
    .addWidget(CardService.newTextParagraph().setText(
      'Bạn sắp xóa vĩnh viễn <b>tất cả</b> sự kiện khớp với bộ lọc, bao gồm những trang chưa hiển thị.'))
    .addWidget(CardService.newButtonSet().addButton(
      CardService.newTextButton()
        .setText('XÓA VĨNH VIỄN')
        .setTextButtonStyle(CardService.TextButtonStyle.FILLED)
        .setOnClickAction(CardService.newAction()
          .setFunctionName('deleteMatchingEvents')
          .setParameters(criteriaToParameters(criteria)))));
  return CardService.newCardBuilder()
    .setHeader(CardService.newCardHeader().setTitle('Xác nhận xóa'))
    .addSection(section)
    .build();
}

function calendarSelector(selectedId) {
  var input = CardService.newSelectionInput()
    .setType(CardService.SelectionInputType.DROPDOWN)
    .setFieldName('calendarId')
    .setTitle('Lịch cần thao tác');
  listEditableCalendars().forEach(function(calendar) {
    input.addItem(calendar.summaryOverride || calendar.summary, calendar.id, calendar.id === selectedId);
  });
  return input;
}

function datePicker(fieldName, title, value) {
  var picker = CardService.newDatePicker().setFieldName(fieldName).setTitle(title);
  if (value) picker.setValueInMsSinceEpoch(dateToMillis(value));
  return picker;
}

function eventWidget(event) {
  var start = event.start.dateTime || event.start.date || '';
  var end = event.end.dateTime || event.end.date || '';
  return CardService.newKeyValue()
    .setTopLabel(formatEventTime(start) + ' - ' + formatEventTime(end))
    .setContent(event.summary || '(Không có tiêu đề)')
    .setBottomLabel('iCal UID: ' + (event.iCalUID || 'Không có'))
    .setMultiline(true);
}

function deleteButton(criteria) {
  return CardService.newButtonSet().addButton(
    CardService.newTextButton()
      .setText('XÓA TẤT CẢ KẾT QUẢ')
      .setTextButtonStyle(CardService.TextButtonStyle.FILLED)
      .setOnClickAction(CardService.newAction()
        .setFunctionName('showDeleteConfirmation')
        .setParameters(criteriaToParameters(criteria))));
}

function pagingButton(label, criteria, pageToken) {
  var parameters = criteriaToParameters(criteria);
  if (hasClientFilters(criteria)) {
    parameters.pageIndex = label === 'TRANG ĐẦU' ? '0' : String((criteria.pageIndex || 0) + 1);
  } else {
    parameters.pageToken = pageToken;
  }
  return CardService.newTextButton()
    .setText(label)
    .setOnClickAction(CardService.newAction().setFunctionName('changePage').setParameters(parameters));
}
