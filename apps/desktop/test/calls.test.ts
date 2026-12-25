import { beforeEach, expect, it, vi } from 'vitest';
import { easeCalls } from '../src/main/calls.ts';

/** What the C library was asked to do, in order. */
let asked: string[];
/** Ends the call that is running on a helper thread, and lets everything that waited for it go on. */
let done: () => Promise<void>;
let create: (...args: unknown[]) => unknown;
let send: (...args: unknown[]) => unknown;
let destroy: { async: (...args: unknown[]) => void };
let sessionsOver: () => Promise<void>;

beforeEach(() => {
  asked = [];
  const running: (() => void)[] = [];
  done = async () => {
    running.shift()?.();
    await new Promise(setImmediate);
  };
  const func = (definition: unknown) => {
    const name = /smartspectra_session_(\w+)\(/.exec(String(definition))?.[1];
    const call = (...args: unknown[]) => {
      asked.push(`${name} ${args[0]} on the main thread`);
      return args[0];
    };
    const async = (...args: unknown[]) => {
      asked.push(`${name} ${args[0]}`);
      running.push(args.at(-1) as () => void);
    };
    return Object.assign(call, { async });
  };
  const koffi = { load: () => ({ func }) };
  sessionsOver = easeCalls(koffi);
  const library = koffi.load();
  create = library.func('void *smartspectra_session_create(const void *config)');
  send = library.func('int smartspectra_session_send_frame(void *session)');
  destroy = library.func('void smartspectra_session_destroy(void *session)');
  expect(library.func('int smartspectra_session_reset(void *session)')('it')).toBe('it');
  expect(asked.splice(0)).toEqual(['reset it on the main thread']);
});

it('sends one picture after the other, and never makes the main thread wait', async () => {
  for (const picture of [1, 2, 3]) expect(send(picture)).toBe(0);
  expect(asked).toEqual(['send_frame 1']);
  await done();
  await done();
  await done();
  send(4);
  expect(asked).toEqual(['send_frame 1', 'send_frame 2', 'send_frame 3', 'send_frame 4']);
});

it('loses nothing in a short rush, and the oldest pictures in a long one', async () => {
  for (let i = 0; i < 40; i++) send(i);
  for (let i = 0; i < 40; i++) await done();
  expect(asked).toEqual([0, ...Array.from({ length: 15 }, (_, i) => i + 25)].map((i) => `send_frame ${i}`));
});

it('ends a session only when no picture is on its way in, and drops the ones that wait', async () => {
  send(1);
  send(2);
  const ended = vi.fn();
  destroy.async('it', ended);
  await new Promise(setImmediate);
  expect(asked).toEqual(['send_frame 1']);
  await done();
  expect(asked).toEqual(['send_frame 1', 'destroy it']);
  await done();
  expect(ended).toHaveBeenCalledOnce();
});

it('says when every session is over', async () => {
  const over = vi.fn();
  await sessionsOver();
  // One that couldn't be opened never has to end.
  create(null);
  await sessionsOver();
  create('first');
  create('second');
  void sessionsOver().then(over);
  destroy.async('first', () => {});
  await done();
  destroy.async('second', () => {});
  await new Promise(setImmediate);
  expect(over).not.toHaveBeenCalled();
  await done();
  await done();
  expect(over).toHaveBeenCalledOnce();
});
