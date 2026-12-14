import { DAYS } from '../constants/schedule.js';

const TABLE_HEADER = /^Course Code Course Name Course Type Credits Section Class Schedule\s*/i;
const COURSE_FIELDS = /^([\w-]+) (.+?) (?:Lecture and Laboratory|Lecture|Laboratory|Seminar\s*\/\s*Workshop) \d+(?:\.\d+)? ([\w-]+)$/i;

// Convert the LMS clock to the grid's 24-hour format, including noon and midnight.
const parseTime = (value, code) => {
  const match = value.match(/^(0?[1-9]|1[0-2]):([0-5]\d)\s*(AM|PM)$/i);
  if (!match) {
    throw new Error(`Invalid time for ${code}. Expected a time like 02:15 PM.`);
  }

  let hour = Number(match[1]) % 12;
  if (match[3].toUpperCase() === 'PM') {
    hour += 12;
  }
  return `${String(hour).padStart(2, '0')}:${match[2]}`;
};

// Each bracket has its own hours. The final room field may be empty or contain hyphens.
const parseMeeting = (value, code) => {
  if (!/^\[[^[\]]+\]$/.test(value)) {
    throw new Error(`Check the class schedule for ${code}. Copy each time slot with its brackets.`);
  }

  const parts = value.slice(1, -1).split(/[-–—]/);
  const weekday = parts[0].trim().toUpperCase();
  const day = DAYS.find(name => name.toUpperCase() === weekday);
  if (!day) {
    throw new Error(`Invalid weekday for ${code}.`);
  }

  const start = parseTime(parts[1]?.trim() || '', code);
  const end = parseTime(parts[2]?.trim() || '', code);
  const room = parts.slice(3).join('-').trim();
  if (start >= end) {
    throw new Error(`${code} must end after it starts.`);
  }
  return { day, start, end, room };
};

// Browsers may separate table cells with tabs or newlines. Only a closing bracket
// followed by another course starts a new row, so wrapped meetings stay together.
export const parseDlsuSchedule = (rawText) => {
  const data = rawText.trim()
    .replace(/\s+/g, ' ')
    .replace(/^Registered Courses\s+/i, '')
    .replace(TABLE_HEADER, '');

  if (!data) {
    throw new Error('Paste your DLSU Registered Courses before importing.');
  }

  const rows = data.split(/(?<=\]) +(?=\w)/);
  return rows.flatMap(row => {
    const firstMeeting = row.indexOf('[');
    const metadata = row.slice(0, firstMeeting).trim();
    const fields = metadata.match(COURSE_FIELDS);
    // A missing schedule can merge two rows. Reject it before replacing saved events.
    const containsAnotherCourse = fields && / (?:Lecture|Laboratory|Workshop) \d+(?:\.\d+)? [\w-]+\b/i.test(fields[2]);
    if (firstMeeting === -1 || !fields || containsAnotherCourse) {
      throw new Error(`Check the DLSU row starting with "${row.slice(0, 30)}". Copy all six columns from Registered Courses.`);
    }

    const [, code, description, section] = fields;
    const meetings = row.slice(firstMeeting).split(/(?<=\])\s*\|?\s*(?=\[)/);
    return meetings.map(meeting => ({
      subject: `${code} / ${section}`,
      description,
      ...parseMeeting(meeting, code),
    }));
  });
};
