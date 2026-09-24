import { describe, it, expect } from 'vitest';
import { UiAutomatorBridge } from '../src/mobile/UiAutomatorBridge.js';
import { xiaomiBypassEngine } from '../src/mobile/XiaomiBypassEngine.js';

describe('🌲 UiAutomatorBridge & XiaomiBypassEngine Suite (Phase 6)', () => {
  const sampleXml = `<?xml version='1.0' encoding='UTF-8' standalone='yes' ?>
<hierarchy rotation="0">
  <node index="0" text="" resource-id="" class="android.widget.FrameLayout" package="com.android.systemui" content-desc="" clickable="false" enabled="true" focused="false" bounds="[0,0][1080,2400]">
    <node index="0" text="Banco Guayaquil" resource-id="com.bancoguayaquil.mobile:id/txt_title" class="android.widget.TextView" package="com.bancoguayaquil.mobile" content-desc="Header Title" clickable="false" enabled="true" focused="false" bounds="[100,200][980,300]" />
    <node index="1" text="Transferir Dinero" resource-id="com.bancoguayaquil.mobile:id/btn_transfer" class="android.widget.Button" package="com.bancoguayaquil.mobile" content-desc="Transferir Boton" clickable="true" enabled="true" focused="true" bounds="[100,500][980,650]" />
    <node index="2" text="" resource-id="com.bancoguayaquil.mobile:id/btn_close" class="android.widget.ImageView" package="com.bancoguayaquil.mobile" content-desc="Cerrar sesion" clickable="true" enabled="true" focused="false" bounds="[900,100][1000,200]" />
  </node>
</hierarchy>`;

  it('TEST-6.3.1: should accurately parse XML hierarchy and calculate bounding box centroids', () => {
    const bridge = UiAutomatorBridge.getInstance();
    const nodes = bridge.parseXmlNodes(sampleXml);

    expect(nodes.length).toBe(4);

    // Verify Title Node (index 1 after root FrameLayout)
    const titleNode = nodes[1];
    expect(titleNode.text).toBe('Banco Guayaquil');
    expect(titleNode.resourceId).toBe('com.bancoguayaquil.mobile:id/txt_title');
    expect(titleNode.bounds.left).toBe(100);
    expect(titleNode.bounds.top).toBe(200);
    expect(titleNode.bounds.right).toBe(980);
    expect(titleNode.bounds.bottom).toBe(300);
    expect(titleNode.bounds.width).toBe(880);
    expect(titleNode.bounds.height).toBe(100);
    expect(titleNode.bounds.centerX).toBe(540);
    expect(titleNode.bounds.centerY).toBe(250);

    // Verify Button Node (index 2)
    const btnNode = nodes[2];
    expect(btnNode.text).toBe('Transferir Dinero');
    expect(btnNode.clickable).toBe(true);
    expect(btnNode.bounds.centerX).toBe(540);
    expect(btnNode.bounds.centerY).toBe(575);
  });

  it('TEST-6.3.2: should locate elements dynamically by resourceId, text or contentDesc', () => {
    const bridge = UiAutomatorBridge.getInstance();
    const nodes = bridge.parseXmlNodes(sampleXml);

    const byId = bridge.findElement(nodes, { resourceId: 'com.bancoguayaquil.mobile:id/btn_transfer' });
    expect(byId).not.toBeNull();
    expect(byId?.text).toBe('Transferir Dinero');

    const byText = bridge.findElement(nodes, { text: 'Transferir' });
    expect(byText).not.toBeNull();
    expect(byText?.resourceId).toBe('com.bancoguayaquil.mobile:id/btn_transfer');

    const byDesc = bridge.findElement(nodes, { contentDesc: 'Cerrar' });
    expect(byDesc).not.toBeNull();
    expect(byDesc?.resourceId).toBe('com.bancoguayaquil.mobile:id/btn_close');
  });

  it('TEST-6.3.3: should map parsed UiNodes to SOM-V VectorElement objects with normalized bounds', () => {
    const bridge = UiAutomatorBridge.getInstance();
    const nodes = bridge.parseXmlNodes(sampleXml);
    const vectorElements = bridge.toVectorElements(nodes, 1080, 2400);

    expect(vectorElements.length).toBe(3);
    const firstVec = vectorElements[0];
    expect(firstVec.id).toBeDefined();
    expect(firstVec.normalizedBbox.u).toBeCloseTo(100 / 1080, 2);
    expect(firstVec.normalizedBbox.v).toBeCloseTo(200 / 2400, 2);
    expect(firstVec.color).toMatch(/^#[0-9A-F]{6}$/i);
    expect(firstVec.surface).toBe('mobile');
  });

  it('TEST-6.4: should safely handle biomechanical input and recovery via XiaomiBypassEngine', async () => {
    // Should execute simulated or real tap without unhandled exception
    const tapResult = await xiaomiBypassEngine.tap(500, 500, 'mock_device_serial');
    expect(typeof tapResult).toBe('boolean');

    const swipeResult = await xiaomiBypassEngine.swipe(100, 100, 200, 200, 100, 'mock_device_serial');
    expect(typeof swipeResult).toBe('boolean');

    const keyResult = await xiaomiBypassEngine.sendKeyEvent(4, 'mock_device_serial'); // KEYCODE_BACK
    expect(typeof keyResult).toBe('boolean');
  });
});
