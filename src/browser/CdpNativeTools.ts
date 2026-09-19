import { browserNavigationTools } from './tools/BrowserNavigationTools.js';
import { browserInputTools } from './tools/BrowserInputTools.js';
import { browserInspectionTools, ScreenshotOptions } from './tools/BrowserInspectionTools.js';
import { browserOverlayTools } from './tools/BrowserOverlayTools.js';
import { browserMediaTools } from './tools/BrowserMediaTools.js';
import { browserEmulationTools, DeviceMetrics } from './tools/BrowserEmulationTools.js';
import { screencastEngine } from './ScreencastEngine.js';
import { b2bAutomationEngine } from './b2b/B2bAutomationEngine.js';

export class CdpNativeTools {
  // Navigation
  public navigate = (url: string, timeoutMs?: number) => browserNavigationTools.navigate(url, timeoutMs);
  public getUrl = () => browserNavigationTools.getUrl();
  public reload = (ignoreCache?: boolean) => browserNavigationTools.reload(ignoreCache);
  public goBack = () => browserNavigationTools.goBack();
  public wait = (ms: number) => browserNavigationTools.wait(ms);
  public waitForSelector = (selector: string, timeoutMs?: number) => browserNavigationTools.waitForSelector(selector, timeoutMs);

  // Input
  public click = (x: number, y: number, button?: 'left' | 'right' | 'middle', clickCount?: number) =>
    browserInputTools.click(x, y, button, clickCount);
  public type = (text: string, selector?: string, clearFirst?: boolean) =>
    browserInputTools.type(text, selector, clearFirst);
  public hover = (x: number, y: number) => browserInputTools.hover(x, y);
  public scroll = (deltaX: number, deltaY: number, x?: number, y?: number) =>
    browserInputTools.scroll(deltaX, deltaY, x, y);
  public select = (selector: string, value: string) => browserInputTools.select(selector, value);
  public dragAndDrop = (fromX: number, fromY: number, toX: number, toY: number) =>
    browserInputTools.dragAndDrop(fromX, fromY, toX, toY);

  // Inspection
  public screenshot = (options?: ScreenshotOptions) => browserInspectionTools.screenshot(options);
  public getText = (selector?: string) => browserInspectionTools.getText(selector);
  public evaluate = (expression: string, returnByValue?: boolean) =>
    browserInspectionTools.evaluate(expression, returnByValue);
  public printToPdf = () => browserInspectionTools.printToPdf();
  public getCookies = (urls?: string[]) => browserInspectionTools.getCookies(urls);
  public setCookie = (cookie: { name: string; value: string; domain: string; path?: string }) =>
    browserInspectionTools.setCookie(cookie);
  public clearCookies = () => browserInspectionTools.clearCookies();
  public extract = (targetType?: 'tables' | 'forms' | 'text') => browserInspectionTools.extract(targetType);

  // Overlays
  public overlayInject = () => browserOverlayTools.injectOverlay();
  public overlayGet = () => browserOverlayTools.getBadges();
  public overlayClear = () => browserOverlayTools.clearOverlay();
  public overlayClick = (badgeId: number) => browserOverlayTools.clickBadge(badgeId);
  public layerDetect = (x: number, y: number) => browserOverlayTools.detectLayer(x, y);

  // Media
  public uploadFile = (filePath: string, selector?: string) =>
    browserMediaTools.uploadFileZeroPopup(filePath, selector);
  public handleDialog = (accept: boolean, promptText?: string) =>
    browserMediaTools.handleDialog(accept, promptText);
  public getConsoleLogs = (limit?: number) => browserMediaTools.getConsoleLogs(limit);

  // Emulation
  public emulateDevice = (metrics: DeviceMetrics) => browserEmulationTools.emulateDevice(metrics);
  public setColorScheme = (scheme: 'dark' | 'light' | 'none') => browserEmulationTools.setColorScheme(scheme);
  public getNetworkRequests = (limit?: number) => browserEmulationTools.getNetworkRequests(limit);
  public getPerformanceMetrics = () => browserEmulationTools.getPerformanceMetrics();

  // Screencast (Hyperion Legacy vision-start / vision-stop)
  public visionStart = (format?: 'jpeg' | 'png', quality?: number) =>
    screencastEngine.startScreencast(format, quality);
  public visionStop = () => screencastEngine.stopScreencast();
  public getVisionFrame = () => screencastEngine.getLatestFrame();

  // B2B
  public b2bWhatsApp = (recipient: string, messageText: string, attachmentPath?: string) =>
    b2bAutomationEngine.sendWhatsApp(recipient, messageText, attachmentPath);
  public b2bGmail = (recipient: string, subject: string, bodyText: string, attachmentPath?: string) =>
    b2bAutomationEngine.sendGmail(recipient, subject, bodyText, attachmentPath);
  public b2bGemini = (promptText: string) => b2bAutomationEngine.promptGemini(promptText);
  public b2bSocial = (platform: 'facebook' | 'instagram' | 'tiktok', caption: string, mediaPath?: string) =>
    b2bAutomationEngine.postSocial(platform, caption, mediaPath);
}

export const cdpNativeTools = new CdpNativeTools();
