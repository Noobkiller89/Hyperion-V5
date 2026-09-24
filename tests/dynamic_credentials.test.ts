import { describe, it, expect } from 'vitest';
import { dynamicCredentialManager } from '../src/core/DynamicCredentialManager.js';
import { odooSuperpowers } from '../src/enterprise/OdooSuperpowers.js';

describe('Dynamic Credentials & Secret Vault Suite', () => {
  it('should set and retrieve dynamic credentials with proper masking', () => {
    dynamicCredentialManager.setCredential(
      'test_service',
      'api_token',
      'SuperSecretToken12345',
      true,
      'Test token for dynamic auth'
    );

    const raw = dynamicCredentialManager.getCredential('test_service', 'api_token');
    expect(raw).toBe('SuperSecretToken12345');

    const masked = dynamicCredentialManager.maskValue(raw!);
    expect(masked).toBe('Su****45');
    expect(masked).not.toContain('SecretToken');

    const list = dynamicCredentialManager.listMaskedCredentials();
    const found = list.find((c) => c.service === 'test_service' && c.key === 'api_token');
    expect(found).toBeDefined();
    expect(found?.maskedValue).toBe('Su****45');
  });

  it('should hot propagate credentials to OdooSuperpowers', async () => {
    dynamicCredentialManager.setCredential('odoo', 'username', 'dynamic_user@aera.ec', false);
    dynamicCredentialManager.setCredential('odoo', 'db', 'dynamic_test_db', false);

    // setCredential() fires propagateCredential() without awaiting it (a
    // dynamic import + live-instance update) — give that microtask a tick
    // to land before asserting against the real propagated state.
    await new Promise((resolve) => setTimeout(resolve, 10));

    expect(dynamicCredentialManager.getCredential('odoo', 'username')).toBe('dynamic_user@aera.ec');
    // The real assertion: OdooSuperpowers's own live credential state
    // actually changed — previously this test only re-read the vault's own
    // value back, which would have passed even if propagateCredential()
    // were deleted entirely.
    expect(odooSuperpowers.getCredentials().username).toBe('dynamic_user@aera.ec');
    expect(odooSuperpowers.getCredentials().db).toBe('dynamic_test_db');
  });

  it('should delete credentials and update encrypted vault', () => {
    dynamicCredentialManager.setCredential('temp_service', 'key_x', 'value_x', true);
    expect(dynamicCredentialManager.hasCredential('temp_service', 'key_x')).toBe(true);

    const deleted = dynamicCredentialManager.deleteCredential('temp_service', 'key_x');
    expect(deleted).toBe(true);
    expect(dynamicCredentialManager.hasCredential('temp_service', 'key_x')).toBe(false);
  });
});
