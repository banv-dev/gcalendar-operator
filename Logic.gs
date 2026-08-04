/** Search criteria, filtering, pagination, and deletion business rules. */

var PAGE_SIZE = 25;

function findEvents(criteria) {
  if (hasClientFilters(criteria)) return findClientFilteredEvents(criteria);

  var response = listCalendarEvents(criteria.calendarId, createListRequest(criteria, criteria.pageToken, PAGE_SIZE));
  return {
    events: response.items || [],
    nextPageToken: response.nextPageToken || '',
    hasNextPage: Boolean(response.nextPageToken)
  };
}

function findClientFilteredEvents(criteria) {
  var matchingEvents = [];
  var pageToken = '';
  var pageNumber = 0;
  do {
    pageNumber++;
    var response = listCalendarEvents(criteria.calendarId, createListRequest(criteria, pageToken, 2500));
    (response.items || []).forEach(function(event) {
      if (matchesClientFilters(event, criteria)) matchingEvents.push(event);
    });
    pageToken = response.nextPageToken || '';
  } while (pageToken);

  var pageIndex = Number(criteria.pageIndex || 0);
  var start = pageIndex * PAGE_SIZE;
  var end = start + PAGE_SIZE;
  logInfo('search.clientFiltered', {
    pageIndex: pageIndex,
    matchingEvents: matchingEvents.length,
    apiPagesRead: pageNumber
  });
  return {
    events: matchingEvents.slice(start, end),
    nextPageToken: '',
    hasNextPage: end < matchingEvents.length
  };
}

function deleteEventsMatchingCriteria(criteria) {
  logInfo('delete.start', criteriaLogContext(criteria));
  var eventIds = [];
  var pageToken = '';
  var pageNumber = 0;
  do {
    pageNumber++;
    var response = listCalendarEvents(criteria.calendarId, createListRequest(criteria, pageToken, 2500));
    var events = response.items || [];
    events.forEach(function(event) {
      if (matchesClientFilters(event, criteria)) eventIds.push(event.id);
    });
    pageToken = response.nextPageToken || '';
    logInfo('delete.pageLoaded', {
      pageNumber: pageNumber,
      receivedEvents: events.length,
      matchedEvents: eventIds.length,
      hasNextPage: Boolean(pageToken)
    });
  } while (pageToken);

  logInfo('delete.eventsCollected', {count: eventIds.length});
  eventIds.forEach(function(eventId) {
    deleteCalendarEvent(criteria.calendarId, eventId);
  });
  logInfo('delete.completed', {count: eventIds.length});
  return eventIds.length;
}

function criteriaLogContext(criteria) {
  criteria = criteria || {};
  return {
    calendarId: criteria.calendarId || '',
    startDate: criteria.startDate || '',
    endDate: criteria.endDate || '',
    hasTitleFilter: Boolean(criteria.title),
    hasIcalUidFilter: Boolean(criteria.icalUid)
  };
}

function logInfo(operation, context) {
  writeLog('INFO', operation, context || {});
}

function logError(operation, error, context) {
  var traceId = Utilities.getUuid().slice(0, 8);
  writeLog('ERROR', operation, {
    traceId: traceId,
    context: context || {},
    error: error && error.message ? error.message : String(error),
    stack: error && error.stack ? error.stack : ''
  });
  return traceId;
}

function writeLog(level, operation, data) {
  var entry = '[CalendarOperator] ' + level + ' ' + operation + ' ' + JSON.stringify(data);
  console.log(entry);
  Logger.log(entry);
}

function criteriaFromEvent(e) {
  var inputs = (e && e.commonEventObject && e.commonEventObject.formInputs) || {};
  var params = (e && e.parameters) || {};
  return {
    calendarId: formValue(inputs, 'calendarId') || params.calendarId || '',
    startDate: formValue(inputs, 'startDate') || params.startDate || '',
    endDate: formValue(inputs, 'endDate') || params.endDate || '',
    title: formValue(inputs, 'title') || params.title || '',
    icalUid: formValue(inputs, 'icalUid') || params.icalUid || '',
    pageToken: params.pageToken || '',
    pageIndex: Number(params.pageIndex || 0)
  };
}

function criteriaToParameters(criteria) {
  return {
    calendarId: criteria.calendarId || '',
    startDate: criteria.startDate || '',
    endDate: criteria.endDate || '',
    title: criteria.title || '',
    icalUid: criteria.icalUid || '',
    pageIndex: String(criteria.pageIndex || 0)
  };
}

function createListRequest(criteria, pageToken, maxResults) {
  var request = {
    maxResults: maxResults,
    singleEvents: true,
    orderBy: 'startTime',
    showDeleted: false
  };
  if (pageToken) request.pageToken = pageToken;
  if (criteria.startDate) request.timeMin = startOfDay(criteria.startDate);
  if (criteria.endDate) request.timeMax = startOfNextDay(criteria.endDate);
  if (criteria.title) request.q = criteria.title;
  return request;
}

function matchesClientFilters(event, criteria) {
  var uid = (event.iCalUID || '').toLowerCase();
  return !criteria.icalUid || uid.indexOf(criteria.icalUid.toLowerCase()) !== -1;
}

function hasClientFilters(criteria) {
  return Boolean(criteria.icalUid);
}

function formValue(inputs, fieldName) {
  var input = inputs[fieldName];
  if (!input) return '';
  if (input.stringInputs && input.stringInputs.value) return input.stringInputs.value[0] || '';
  // DatePicker sends a date-only epoch. Keep this UI conversion in UTC so the
  // displayed day does not change when the script and user time zones differ.
  if (input.dateInput) return Utilities.formatDate(new Date(Number(input.dateInput.msSinceEpoch)), 'UTC', 'yyyy-MM-dd');
  return '';
}

function startOfDay(value) {
  return Utilities.parseDate(value + ' 00:00:00', Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss').toISOString();
}

function startOfNextDay(value) {
  var parts = value.split('-').map(Number);
  var nextDay = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + 1));
  var formatted = Utilities.formatDate(nextDay, 'UTC', 'yyyy-MM-dd');
  return startOfDay(formatted);
}

function dateToMillis(value) {
  var parts = value.split('-').map(Number);
  return Date.UTC(parts[0], parts[1] - 1, parts[2]);
}

function formatEventTime(value) {
  if (!value) return '';
  if (value.length === 10) return value;
  return Utilities.formatDate(new Date(value), Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm');
}
