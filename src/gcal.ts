import {google, calendar_v3} from 'googleapis';
import {OAuth2Client} from 'google-auth-library';

export function getCalendar(oauth: OAuth2Client) {
  return google.calendar({version: 'v3', auth: oauth});
}

// Helpers → normalize attendees field (string[] or [{email}])
function toAttendees(input?: string[] | {email: string}[]) {
  if (!input) return undefined;
  if (Array.isArray(input) && typeof input[0] === 'string') {
    return (input as string[]).map(e => ({email: e}));
  }
  return input as {email: string}[];
}

export async function listCalendars(cal: calendar_v3.Calendar) {
  const res = await cal.calendarList.list();
  return res.data.items ?? [];
}

export async function listEvents(cal: calendar_v3.Calendar, params: {
  calendarId: string,
  timeMin?: string,
  timeMax?: string,
  q?: string
}) {
  const res = await cal.events.list({
    calendarId: params.calendarId,
    singleEvents: true,
    orderBy: 'startTime',
    timeMin: params.timeMin,
    timeMax: params.timeMax,
    q: params.q
  });
  return res.data.items ?? [];
}

export async function getEvent(cal: calendar_v3.Calendar, calendarId: string, eventId: string) {
  const res = await cal.events.get({calendarId, eventId});
  return res.data;
}

export async function createEvent(cal: calendar_v3.Calendar, args: {
  calendarId: string,
  summary: string,
  startISO: string,
  endISO: string,
  location?: string,
  description?: string,
  attendees?: string[] | {email: string}[],
  timeZone?: string
}) {
  const body: calendar_v3.Schema$Event = {
    summary: args.summary,
    location: args.location,
    description: args.description,
    attendees: toAttendees(args.attendees),
    start: { dateTime: args.startISO, timeZone: args.timeZone },
    end:   { dateTime: args.endISO,   timeZone: args.timeZone }
  };
  const res = await cal.events.insert({
    calendarId: args.calendarId,
    requestBody: body,
    sendUpdates: 'all'
  });
  return res.data;
}

export async function updateEvent(cal: calendar_v3.Calendar, args: {
  calendarId: string,
  eventId: string,
  patch: Partial<calendar_v3.Schema$Event>
}) {
  const res = await cal.events.patch({
    calendarId: args.calendarId,
    eventId: args.eventId,
    requestBody: args.patch as calendar_v3.Schema$Event,
    sendUpdates: 'all'
  });
  return res.data;
}

export async function deleteEvent(cal: calendar_v3.Calendar, calendarId: string, eventId: string) {
  await cal.events.delete({calendarId, eventId, sendUpdates: 'all'});
  return { ok: true };
}
