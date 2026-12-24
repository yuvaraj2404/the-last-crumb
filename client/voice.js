// The real telephone line from a browser: Twilio's Voice SDK. Loaded only when somebody presses the button, because it is big.
import { Device } from '@twilio/voice-sdk';

/** Rings our own app. on = { ringing, open, close, error }. Returns { hangUp, key, mute }. */
export async function ring({ token, room, lang, on }) {
  const device = new Device(token, { codecPreferences: ['opus', 'pcmu'], logLevel: 'error' });
  device.on('error', (e) => on.error(e.message));
  const call = await device.connect({ params: { room, lang } });
  call.on('ringing', () => on.ringing());
  call.on('accept', () => on.open());
  call.on('disconnect', () => (device.destroy(), on.close()));
  call.on('cancel', () => (device.destroy(), on.close()));
  call.on('error', (e) => on.error(e.message));
  return { hangUp: () => call.disconnect(), key: (digit) => call.sendDigits(digit), mute: (on) => call.mute(on) };
}
