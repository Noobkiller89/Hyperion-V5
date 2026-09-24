import { getPluginService } from '../../core/PluginLoader.js';
import { Request, Response } from 'express';
import { artemisSuperpowers } from '../../mobile/ArtemisSuperpowers.js';
import { AdbClient } from '../../mobile/AdbClient.js';
import { logger } from '../../core/Logger.js';

export class MobileController {
  public static async getDevices(_req: Request, res: Response): Promise<void> {
    try {
      const devices = await artemisSuperpowers.listDevices();
      res.json({ success: true, count: devices.length, devices });
    } catch (err: any) {
      logger.error('MOBILE_CONTROLLER', `Failed to list devices: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }

  public static async getShieldStatus(req: Request, res: Response): Promise<void> {
    try {
      const targetDevice = req.query.device as string | undefined;
      const shield = await getPluginService('bankingShield');
      if (!shield) {
        res.status(501).json({ error: 'Not available in this build (no plugin provides bankingShield).' });
        return;
      }
      const status = await shield.getMaskStatus(targetDevice);
      res.json({ success: true, status });
    } catch (err: any) {
      logger.error('MOBILE_CONTROLLER', `Failed to get shield status: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }

  public static async setShield(req: Request, res: Response): Promise<void> {
    const { enable, targetDevice } = req.body;
    try {
      const shield = await getPluginService('bankingShield');
      if (!shield) {
        res.status(501).json({ error: 'Not available in this build (no plugin provides bankingShield).' });
        return;
      }
      const ok = enable ? await shield.enableStealthMask(targetDevice) : await shield.disableStealthMask(targetDevice);
      res.json({ success: ok, maskActive: Boolean(enable) });
    } catch (err: any) {
      logger.error('MOBILE_CONTROLLER', `Failed to set shield: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }

  /**
   * Wireless Debugging (Android 11+): pair with the one-time code, then connect on the fixed
   * debugging port. Both ports and the code come from the phone's own "Depuracion inalambrica" screen.
   */
  public static async pairDevice(req: Request, res: Response): Promise<void> {
    try {
      const { pairIp, pairPort, code, connectIp, connectPort } = req.body || {};
      const adb = AdbClient.getInstance();
      const pairResult = await adb.pairWireless(pairIp, Number(pairPort), String(code || ''));
      if (!pairResult.ok) {
        res.status(400).json({ success: false, stage: 'pair', message: pairResult.message });
        return;
      }
      const connected = await adb.connectWireless(connectIp || pairIp, Number(connectPort));
      res.json({ success: connected, stage: connected ? 'connected' : 'connect', pairMessage: pairResult.message });
    } catch (err: any) {
      logger.error('MOBILE_CONTROLLER', `Failed to pair device: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }

  public static async pullLatestVoucher(req: Request, res: Response): Promise<void> {
    try {
      const targetDevice = req.body.targetDevice as string | undefined;
      const voucher = await artemisSuperpowers.pullLatestVoucher(targetDevice);
      res.json({ success: Boolean(voucher), voucher });
    } catch (err: any) {
      logger.error('MOBILE_CONTROLLER', `Failed to pull voucher: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }

  public static async getLatestOtp(req: Request, res: Response): Promise<void> {
    try {
      const targetDevice = req.query.device as string | undefined;
      const otp = await artemisSuperpowers.getFullOtpInfo(targetDevice);
      res.json({ success: Boolean(otp), otp });
    } catch (err: any) {
      logger.error('MOBILE_CONTROLLER', `Failed to fetch OTP: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }
}
