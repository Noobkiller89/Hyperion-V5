import { describe, it, expect } from 'vitest';
import { OtpSniffer, otpSniffer } from '../src/mobile/OtpSniffer.js';

describe('🔑 OtpSniffer — Real-Time 2FA & Banking Token Sniffer Suite (Phase 6)', () => {
  it('TEST-6.6.1: should extract 6-digit OTP from Banco Guayaquil SMS format', () => {
    const bgSms = 'Banco Guayaquil: Tu codigo de seguridad para autorizar la transferencia es 839201. Valido por 5 minutos.';
    const code = OtpSniffer.extractCodeFromText(bgSms);
    expect(code).toBe('839201');
  });

  it('TEST-6.6.2: should extract OTP from Banco Pichincha and Produbanco SMS formats', () => {
    const bpSms = 'Pichincha Informa: Clave temporal 491204 para confirmar pago de servicios en Banca Web.';
    expect(OtpSniffer.extractCodeFromText(bpSms)).toBe('491204');

    const produbancoSms = 'Produbanco: Tu token digital es 731059. No compartas esta clave con nadie.';
    expect(OtpSniffer.extractCodeFromText(produbancoSms)).toBe('731059');

    const shortOtp = 'Tu codigo de verificacion es 5291.';
    expect(OtpSniffer.extractCodeFromText(shortOtp)).toBe('5291');
  });

  it('TEST-6.6.3: should return null when no code or token is present', () => {
    const promoSms = 'Aprovecha las mejores ofertas en supermercados pagando con tu tarjeta.';
    expect(OtpSniffer.extractCodeFromText(promoSms)).toBeNull();
  });

  it('TEST-6.6.4: should safely attempt universal fetch without unhandled exceptions', async () => {
    // Should fallback cleanly when device is not attached
    const res = await otpSniffer.fetchLatestOtp('mock_unattached_device');
    expect(res === null || typeof res === 'object').toBe(true);
  });
});
