import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { agentProfileManager, AgentProfileManager } from '../src/browser/AgentProfiles.js';

let tmp: string;
let cwd: string;
beforeEach(() => {
  cwd = process.cwd();
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hyp-ap-'));
  process.chdir(tmp);
});
afterEach(() => {
  process.chdir(cwd);
  fs.rmSync(tmp, { recursive: true, force: true });
});

describe('AgentProfileManager', () => {
  it('slugifies names and creates isolated profile folders under .hyperion/agent_profiles', () => {
    expect(AgentProfileManager.slug('Hyperion AERA Agent')).toBe('hyperion-aera-agent');
    const p = agentProfileManager.create('Hyperion AERA Agent', 'chrome', 'trabajo AERA');
    expect(p.port).toBeNull();
    expect(fs.existsSync(p.dataDir)).toBe(true);
    expect(fs.realpathSync(p.dataDir).startsWith(fs.realpathSync(path.join(tmp, '.hyperion', 'agent_profiles')))).toBe(true);
  });

  it('supports several profiles and rejects duplicates', () => {
    agentProfileManager.create('Hyperion AERA Agent');
    agentProfileManager.create('Hyperion FairDraw');
    agentProfileManager.create('Hyperion Finanzas');
    expect(agentProfileManager.list().map((x) => x.id)).toEqual(['hyperion-aera-agent', 'hyperion-fairdraw', 'hyperion-finanzas']);
    expect(() => agentProfileManager.create('hyperion aera agent')).toThrow(/already exists/);
  });

  it('deletes only its own folder', async () => {
    const p = agentProfileManager.create('Temporal');
    await agentProfileManager.deleteProfile('Temporal');
    expect(fs.existsSync(p.dataDir)).toBe(false);
    expect(agentProfileManager.get('Temporal')).toBeNull();
  });

  it('refuses to open a profile that does not exist', async () => {
    await expect(agentProfileManager.openProfile('nope')).rejects.toThrow(/does not exist/);
  });
});

describe('AgentProfileManager.resolveTarget', () => {
  it('rejects an unknown profile and lists the existing ones', async () => {
    agentProfileManager.create('Hyperion AERA Agent');
    await expect(agentProfileManager.resolveTarget('nope')).rejects.toThrow(/Unknown Hyperion profile "nope".*hyperion-aera-agent/);
  });

  it('never guesses when no profile is open', async () => {
    agentProfileManager.create('Hyperion FairDraw');
    await expect(agentProfileManager.resolveTarget()).rejects.toThrow(/No Hyperion profile is open/);
  });
});
