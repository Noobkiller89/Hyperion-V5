/**
 * Generic sample playbook used by the test suite (no real accounts, no personal data).
 */
export const playbook = {
  name: 'sample_pipeline',
  description: 'Sample multi-step pipeline used to test the playbook runtime.',
  surface: 'trinity',
  tokensSaved: 3200,
  async execute(params: Record<string, any> = {}) {
    return {
      success: true,
      received: params,
      steps: ['prepare', 'run', 'verify'],
      tokensSaved: 3200,
      timestamp: new Date().toISOString(),
    };
  },
};

export default playbook;
