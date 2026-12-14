import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SCHEDULE_STORAGE_KEY } from '../constants/schedule.js';
import { useSchedule } from './useSchedule.js';

const ScheduleProbe = ({ storage }) => {
  const schedule = useSchedule({ storage, track: () => {} });
  return createElement('output', null, JSON.stringify({
    actionCount: [
      schedule.deleteEvent,
      schedule.importSchedule,
      schedule.resetSchedule,
      schedule.saveEvent,
      schedule.saveSchedule,
    ].filter(action => typeof action === 'function').length,
    events: schedule.events,
  }));
};

test('initializes schedule state from the configured storage and exposes its actions', () => {
  const savedEvents = [{ id: 'stored', day: 'Friday' }];
  const storage = {
    getItem: key => (key === SCHEDULE_STORAGE_KEY ? JSON.stringify(savedEvents) : null),
    setItem: () => {},
    removeItem: () => {},
  };

  const markup = renderToStaticMarkup(createElement(ScheduleProbe, { storage }));
  assert.match(markup, /&quot;id&quot;:&quot;stored&quot;/);
  assert.match(markup, /&quot;actionCount&quot;:5/);
});

test('imports the selected school and leaves saved events intact on a parsing error', (context) => {
  const capture = context.mock.fn();
  let saved;
  const storage = {
    getItem: () => null,
    setItem: (key, value) => {
      assert.equal(key, SCHEDULE_STORAGE_KEY);
      saved = JSON.parse(value);
    },
  };
  const Probe = () => {
    capture(useSchedule({ storage, track: () => {} }));
    return null;
  };
  renderToStaticMarkup(createElement(Probe));
  const actions = capture.mock.calls[0].arguments[0];
  const row = 'BASCHEM BASIC CHEMISTRY Lecture 3 XA4A [ MONDAY - 02:15 PM - 04:15 PM - ]';
  actions.importSchedule(row, 'DLSU');
  assert.equal(saved[0].subject, 'BASCHEM / XA4A');
  const previous = saved;
  assert.throws(() => actions.importSchedule(row, 'ADU'));
  assert.equal(saved, previous);
});
