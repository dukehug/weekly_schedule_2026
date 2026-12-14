import assert from 'node:assert/strict';
import test from 'node:test';
import { parseImportedSchedule } from './importSchedule.js';

test('parses copied enrollment data into one event per day', () => {
  const rawText = [
    'Section',
    'Subject',
    'Units',
    '29082',
    'IT327L : APPLICATIONS DEVT LAB (290048)',
    'MTH 14:00-17:00 CL10',
    '1',
  ].join('\n');

  const events = parseImportedSchedule(rawText, 500);
  assert.deepEqual(events.map(event => event.day), ['Monday', 'Thursday']);
  assert.equal(events[0].subject, '29082');
  assert.equal(events[0].description, 'APPLICATIONS DEVT - LAB');
});

test('rejects schedules that end before they start', () => {
  const rawText = '29082\nIT327 : APPLICATIONS DEVT (290048)\nM 17:00-14:00 CL10\n3';
  assert.throws(() => parseImportedSchedule(rawText, 500), /must end after it starts/i);
});

const registeredCourses = [
  'Registered Courses',
  'Course Code\tCourse Name\tCourse Type\tCredits\tSection\tClass Schedule',
  'BASCHEM\tBASIC CHEMISTRY\tLecture\t3\tXA4A\t[ MONDAY - 02:15 PM - 04:15 PM - ] | [ THURSDAY - 02:15 PM - 04:15 PM - ]',
  'LASARE1\tLASALLIAN RECOLLECTION 1\tSeminar / Workshop\t0\tXB2A\t[ WEDNESDAY - 08:30 AM - 10:00 AM - ]',
  'LBBBIO1\tZOOLOGY LABORATORY 1\tLaboratory\t2\tXS2A\t[ FRIDAY - 02:30 PM - 05:30 PM - ] | [ TUESDAY - 02:30 PM - 05:30 PM - ]',
  'LCLSONE\tLASALLIAN STUDIES 1\tLecture\t1\tXS2A\t[ TUESDAY - 08:00 AM - 10:00 AM - ]',
  'MTH101A\tFOUNDATION COURSE IN MATHEMATICS\tLecture\t5\tXS2A\t[ FRIDAY - 11:00 AM - 12:00 PM - ] | [ MONDAY - 11:00 AM - 12:30 PM - ] | [ THURSDAY - 11:00 AM - 12:00 PM - ] | [ TUESDAY - 11:00 AM - 12:30 PM - ]',
  'NSTP101\tNATIONAL SERVICE TRAINING PROGRAM - GENERAL ORIENTATION\tLecture\t0\tXB2A\t[ SATURDAY - 09:00 AM - 12:00 PM - ]',
  'STT101A\tFOUNDATION COURSE IN STATISTICS\tLecture and Laboratory\t3\tXS2A\t[ MONDAY - 09:15 AM - 10:45 AM - ] | [ THURSDAY - 09:15 AM - 10:45 AM - ]',
  'ZOOLONE\tGENERAL ZOOLOGY\tLecture\t3\tXS2A\t[ MONDAY - 04:15 PM - 05:45 PM - ] | [ THURSDAY - 04:15 PM - 05:45 PM - ]',
].join('\n');

test('imports all eight DLSU courses including zero-credit classes and varying meeting lengths', () => {
  const events = parseImportedSchedule(registeredCourses, 500, 'DLSU');
  assert.equal(events.length, 15);
  assert.equal(new Set(events.map(event => event.id)).size, 15);
  assert.equal(new Set(events.map(event => event.subject)).size, 8);
  assert.equal(events[0].subject, 'BASCHEM / XA4A');
  assert.equal(events[0].description, 'BASIC CHEMISTRY');
  assert.equal(events[0].room, '');
  assert.equal(events[0].start, '14:15');
  assert.equal(events[0].end, '16:15');
  assert.equal(events[0].color, events[1].color);
  assert.equal(events[2].start, '08:30');
  assert.equal(events[10].day, 'Saturday');
  assert.equal(events[11].description, 'FOUNDATION COURSE IN STATISTICS');
  const math = events.filter(event => event.subject === 'MTH101A / XS2A');
  assert.deepEqual(math.map(event => [event.day, event.end]), [
    ['Friday', '12:00'], ['Monday', '12:30'], ['Thursday', '12:00'], ['Tuesday', '12:30'],
  ]);
});

test('reads wrapped DLSU cells without headers and keeps room numbers', () => {
  const text = 'ABC123\nCourse Name\nLecture\n3\nA1\n[ Monday - 9:00 AM - 10:30 AM - R-101 ]\n|\n[ Friday - 12:15 PM - 1:30 PM - ]';
  const events = parseImportedSchedule(text, 500, 'DLSU');
  assert.equal(events[0].room, 'R-101');
  assert.equal(events[1].end, '13:30');
});

test('rejects wrong schools, incomplete rows and invalid DLSU meetings', () => {
  assert.throws(() => parseImportedSchedule(registeredCourses, 500, 'ADU'));
  for (const text of [
    '', '29082\nIT327 : APPLICATIONS DEVT\nM 14:00-17:00 CL10\n3',
    registeredCourses.replace('MONDAY', 'HOLIDAY'),
    registeredCourses.replace('02:15 PM', '12:60 PM'),
    registeredCourses.replace('02:15 PM', '05:00 PM'),
    registeredCourses.replace('04:15 PM - ]', '04:15 PM - '),
    'ABC123 Course Lecture 3 A1 TBA\n' + registeredCourses.split('\n')[2],
  ]) {
    assert.throws(() => parseImportedSchedule(text, 500, 'DLSU'));
  }
});
