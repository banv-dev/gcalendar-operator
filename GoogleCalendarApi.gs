/** Thin adapter around the Advanced Google Calendar API v3 service. */

function listEditableCalendars() {
  var calendars = [];
  var pageToken = '';
  do {
    var request = {minAccessRole: 'writer', showHidden: false, maxResults: 250};
    if (pageToken) request.pageToken = pageToken;
    logInfo('calendar.calendarList.list', {hasPageToken: Boolean(pageToken)});
    var response = Calendar.CalendarList.list(request);
    calendars = calendars.concat(response.items || []);
    pageToken = response.nextPageToken || '';
  } while (pageToken);
  return calendars;
}

function listCalendarEvents(calendarId, request) {
  logInfo('calendar.events.list', {
    calendarId: calendarId,
    maxResults: request.maxResults,
    pageToken: request.pageToken,
    timeMin: request.timeMin,
    timeMax: request.timeMax,
    q: request.q,
  });
  return Calendar.Events.list(calendarId, request);
}

function deleteCalendarEvent(calendarId, eventId) {
  logInfo('calendar.events.remove', {calendarId: calendarId, eventId: eventId});
  Calendar.Events.remove(calendarId, eventId, {sendUpdates: 'none'});
}
