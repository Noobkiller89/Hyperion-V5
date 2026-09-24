import { describe, it, expect } from 'vitest';
import {
  ScancodeTranslator,
  KEYEVENTF_SCANCODE,
  KEYEVENTF_EXTENDEDKEY,
  KEYEVENTF_KEYUP,
} from '../src/desktop/ScancodeTranslator.js';

describe('🎮 ScancodeTranslator — Hardware DirectInput Engine', () => {
  it('TEST-5.5.1: should accurately translate standard alphanumeric keys', () => {
    const keyW = ScancodeTranslator.translateKey('w');
    expect(keyW.scancode).toBe(0x11);
    expect(keyW.isExtended).toBe(false);

    const keySpace = ScancodeTranslator.translateKey('space');
    expect(keySpace.scancode).toBe(0x39);

    const keyEnter = ScancodeTranslator.translateKey('enter');
    expect(keyEnter.scancode).toBe(0x1c);

    const keyEsc = ScancodeTranslator.translateKey('esc');
    expect(keyEsc.scancode).toBe(0x01);
  });

  it('TEST-5.5.2: should handle extended keys with 0xE0 flag', () => {
    const keyUp = ScancodeTranslator.translateKey('up');
    expect(keyUp.scancode).toBe(0x48);
    expect(keyUp.isExtended).toBe(true);

    const keyRight = ScancodeTranslator.translateKey('right');
    expect(keyRight.scancode).toBe(0x4d);
    expect(keyRight.isExtended).toBe(true);

    const keyDelete = ScancodeTranslator.translateKey('delete');
    expect(keyDelete.scancode).toBe(0x53);
    expect(keyDelete.isExtended).toBe(true);
  });

  it('TEST-5.5.3: should parse multi-key chords seamlessly', () => {
    const chord = ScancodeTranslator.parseChord('Ctrl + Alt + Del');
    expect(chord).toHaveLength(3);
    expect(chord[0].key).toBe('ctrl');
    expect(chord[0].scancode).toBe(0x1d);
    expect(chord[1].key).toBe('alt');
    expect(chord[1].scancode).toBe(0x38);
    expect(chord[2].key).toBe('del');
    expect(chord[2].scancode).toBe(0x53);
  });

  it('TEST-5.5.4: should generate valid SendInput payloads', () => {
    const payloadDown = ScancodeTranslator.toSendInputPayload('w', 'down');
    expect(payloadDown.scancode).toBe(0x11);
    expect(payloadDown.flags & KEYEVENTF_SCANCODE).toBeTruthy();
    expect(payloadDown.flags & KEYEVENTF_EXTENDEDKEY).toBeFalsy();
    expect(payloadDown.flags & KEYEVENTF_KEYUP).toBeFalsy();

    const payloadUpExt = ScancodeTranslator.toSendInputPayload('up', 'up');
    expect(payloadUpExt.scancode).toBe(0x48);
    expect(payloadUpExt.flags & KEYEVENTF_SCANCODE).toBeTruthy();
    expect(payloadUpExt.flags & KEYEVENTF_EXTENDEDKEY).toBeTruthy();
    expect(payloadUpExt.flags & KEYEVENTF_KEYUP).toBeTruthy();
  });

  it('TEST-5.5.5: should perform reverse lookup by scancode and extended flag', () => {
    const entryW = ScancodeTranslator.findByScancode(0x11, false);
    expect(entryW?.key).toBe('w');

    const entryUp = ScancodeTranslator.findByScancode(0x48, true);
    expect(entryUp?.key).toBe('up');

    const notFound = ScancodeTranslator.findByScancode(0x999, false);
    expect(notFound).toBeNull();
  });
});
