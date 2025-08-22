import 'dotenv/config';
import { getOAuth2Client } from './auth.js';
import { getCalendar, listCalendars, listEvents, getEvent, createEvent, updateEvent, deleteEvent } from './gcal.js';
import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { calendar_v3 } from 'googleapis';
import { title } from 'process';

// Create MCP server
const server = new McpServer({
    name: "my-app",
    version: "1.0.0"
});
// Lazy auth/client
let ready: Promise<void> | null = null;
let cal: ReturnType<typeof getCalendar>;

function ensureReady() {
    if (!ready) {
        ready = (async () => {
            const oauth = await getOAuth2Client();
            cal = getCalendar(oauth);
        })();
    }
    return ready;
}

/** Tools **/


server.registerTool(
    "list_calendars",
    {
        title: 'list_calendars',
        description: 'List calendars available to the authenticated user',
        inputSchema: {},
    },
    async (args, extra) => {
        await ensureReady();
        const items = await listCalendars(cal);
        return { content: [{ type: 'text', text: JSON.stringify(items) }] };
    }
);

server.registerTool(
    "list_events",
    {
        title: 'list_events',
        description: 'List events in a calendar between optional timeMin/timeMax (ISO 8601), optional text search q',
        inputSchema: {
            calendarId: z.string(),
            timeMin: z.string().optional(),
            timeMax: z.string().optional(),
            q: z.string().optional()
        }
    },
    async (args, extra) => {
        await ensureReady();
        const items = await listEvents(cal, {
            calendarId: args.calendarId,
            timeMin: args.timeMin,
            timeMax: args.timeMax,
            q: args.q
        });
        return { content: [{ type: 'text', text: JSON.stringify(items) }] };
    }
);
server.registerTool(
    "get_event",
    {
        title: 'get_event',
        description: 'Get a single event by ID',
        inputSchema: {
            calendarId: z.string(),
            eventId: z.string()
        }
    },
    async (args, extra) => {
        await ensureReady();
        const ev = await getEvent(cal, args.calendarId, args.eventId);
        return { content: [{ type: 'text', text: JSON.stringify(ev) }] };
    }
);

server.registerTool(
    "create_event",
    {
        title: 'create_event',
        description: 'Create an event (dateTime ISO strings). Set timeZone when needed.',
        inputSchema: {
            calendarId: z.string(),
            summary: z.string(),
            startISO: z.string(),
            endISO: z.string(),
            location: z.string().optional(),
            description: z.string().optional(),
            attendees: z.array(z.union([z.string(), z.object({ email: z.string() })])).optional(),
            timeZone: z.string().optional()
        }
    },
    async (args, extra) => {
        await ensureReady();
        // Normalize attendees to array of objects with email property if present
        let attendees: { email: string }[] | string[] | undefined = undefined;
        if (args.attendees) {
            if (args.attendees.every(a => typeof a === "string")) {
                attendees = args.attendees as string[];
            } else if (args.attendees.every(a => typeof a === "object" && a && "email" in a)) {
                attendees = args.attendees as { email: string }[];
            } else {
                attendees = args.attendees.map(a =>
                    typeof a === "string" ? { email: a } : a
                );
            }
        }
        const ev = await createEvent(cal, {
            calendarId: args.calendarId,
            summary: args.summary,
            startISO: args.startISO,
            endISO: args.endISO,
            location: args.location,
            description: args.description,
            attendees,
            timeZone: args.timeZone
        });
        return { content: [{ type: 'text', text: JSON.stringify(ev) }] };
    }
);


server.registerTool(
    "update_event",
    {
        title: "update_event",
        description: 'Patch an event by ID with any Event fields',
        inputSchema: {
            calendarId: z.string(),
            eventId: z.string(),
            patch: z.record(z.any())
        },
    },
    async (args, extra) => {
        await ensureReady();
        const ev = await updateEvent(cal, { calendarId: args.calendarId, eventId: args.eventId, patch: args.patch });
        return { content: [{ type: 'text', text: JSON.stringify(ev) }] };
    }
);


server.registerTool(
    "delete_event",
    {
        title: "delete_event",
        description: "Delete an event by ID",
        inputSchema: {
            calendarId: z.string(),
            eventId: z.string()
        }
    },
    async (args, extra) => {
        await ensureReady();
        const res = await deleteEvent(cal, args.calendarId, args.eventId);
        return { content: [{ type: 'text', text: JSON.stringify(res) }] };
    }
);


// Start the MCP server over stdio
await server.connect(new StdioServerTransport());
