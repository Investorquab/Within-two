import { MetricType } from '@smartspectra/node-sdk';
import { expect, it } from 'vitest';
import { guarded, SIGNALS } from '../src/main/guard.ts';

it('measures the chest movement and the breathing rate, and nothing else', () => {
  expect(SIGNALS).toEqual([MetricType.CHEST_BREATHING, MetricType.BREATHING_RATE]);
});

it('puts the key in on the way to the SDK, and fixes what is measured', () => {
  const asked = {
    apiKey: '',
    requestedMetrics: [0, 2, 5, 9],
    enableTelemetry: true,
    enableAccumulatedOutput: true,
  };
  const message = guarded({ data: { kind: 'configure', options: asked } }, 'the-key');
  expect(message?.data?.options).toEqual({
    apiKey: 'the-key',
    requestedMetrics: [0, 2],
    enableTelemetry: false,
    enableAccumulatedOutput: false,
  });
});

it('gives the SDK an empty key when there is none, so it says so', () => {
  expect(guarded({ data: { kind: 'configure' } }, null)?.data?.options).toMatchObject({ apiKey: '' });
});

it("drops free text for Presage's AI", () => {
  expect(guarded({ data: { kind: 'requestInsight' } }, 'the-key')).toBeNull();
});

it.each(['start', 'stop', 'reset', 'frame', 'destroy'])('lets %s through untouched', (kind) => {
  const message = { data: { kind }, ports: [] };
  expect(guarded(message, 'the-key')).toBe(message);
});
