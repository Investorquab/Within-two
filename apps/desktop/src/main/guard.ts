/** The two signals this app measures, CHEST_BREATHING and BREATHING_RATE, by the SDK's numbers for them. */
export const SIGNALS = [0, 2];

export interface PortMessage {
  data?: { kind?: string; options?: unknown };
}

/**
 * What reaches the SDK from the screens.
 *
 * The screens configure the SDK over a message port. Here the main process puts in the key, which the
 * screens never have, and fixes the rest: only breathing is measured and extra reports stay off.
 * Free text for Presage's AI is dropped, because this app has nothing to ask it.
 */
export function guarded(message: PortMessage, key: string | null): PortMessage | null {
  const { data } = message;
  if (data?.kind === 'requestInsight') return null;
  if (data?.kind !== 'configure') return message;
  const options = {
    apiKey: key ?? '',
    requestedMetrics: SIGNALS,
    enableTelemetry: false,
    enableAccumulatedOutput: false,
  };
  return { ...message, data: { kind: 'configure', options } };
}
