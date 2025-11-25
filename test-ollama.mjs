// Comprehensive Ollama Integration Test
// Tests all utilities in ollama-utils.ts and local-llm-config.ts

import {
  checkOllamaAvailability,
  isModelAvailable,
  ensureModelAvailable,
  getSetupInstructions,
  printDiagnostics,
  testInference
} from './build/providers/ollama-utils.js';

import {
  OLLAMA_MODELS,
  DEFAULT_MODELS,
  getRecommendedModel,
  getModelInfo,
  formatModelList
} from './build/providers/local-llm-config.js';

console.log('=== Ollama Integration Test Suite ===\n');

async function runTests() {
  let testsRun = 0;
  let testsPassed = 0;
  let testsFailed = 0;

  // Helper function to run a test
  async function test(name, fn) {
    testsRun++;
    process.stdout.write(`${testsRun}. ${name}... `);
    try {
      await fn();
      testsPassed++;
      console.log('✅ PASSED');
    } catch (error) {
      testsFailed++;
      console.log(`❌ FAILED: ${error.message}`);
      if (process.env.VERBOSE) {
        console.error(error.stack);
      }
    }
  }

  // Test 1: Model configuration structure
  await test('OLLAMA_MODELS has all categories', () => {
    const categories = Object.keys(OLLAMA_MODELS);
    const required = ['fast', 'balanced', 'quality', 'general'];

    required.forEach(cat => {
      if (!categories.includes(cat)) {
        throw new Error(`Missing category: ${cat}`);
      }
    });

    if (Object.keys(OLLAMA_MODELS.balanced).length === 0) {
      throw new Error('Balanced category is empty');
    }
  });

  // Test 2: Default models are defined
  await test('DEFAULT_MODELS contains all task types', () => {
    const tasks = ['documentation', 'codeReview', 'testPlan', 'quickAnalysis', 'comprehensive'];
    tasks.forEach(task => {
      if (!DEFAULT_MODELS[task]) {
        throw new Error(`Missing default model for: ${task}`);
      }
    });
  });

  // Test 3: getRecommendedModel function
  await test('getRecommendedModel returns valid models', () => {
    const model1 = getRecommendedModel('documentation', 'fast');
    const model2 = getRecommendedModel('documentation', 'balanced');
    const model3 = getRecommendedModel('documentation', 'quality');

    if (!model1 || !model2 || !model3) {
      throw new Error('getRecommendedModel returned null/undefined');
    }

    if (model1 === model2 || model2 === model3) {
      throw new Error('Different quality levels should return different models');
    }
  });

  // Test 4: getModelInfo function
  await test('getModelInfo returns correct metadata', () => {
    const info = getModelInfo('qwen2.5-coder:14b');

    if (!info) {
      throw new Error('getModelInfo returned null for known model');
    }

    if (!info.description || !info.params || !info.context) {
      throw new Error('Model info missing required fields');
    }

    if (info.estimatedTokensPerSec <= 0) {
      throw new Error('Invalid tokens per second estimate');
    }
  });

  // Test 5: formatModelList generates output
  await test('formatModelList generates formatted output', () => {
    const output = formatModelList();

    if (!output || output.length === 0) {
      throw new Error('formatModelList returned empty string');
    }

    if (!output.includes('qwen2.5-coder:14b')) {
      throw new Error('Model list missing default model');
    }

    if (!output.includes('BALANCED MODELS')) {
      throw new Error('Model list missing category headers');
    }
  });

  // Test 6: getSetupInstructions generates guide
  await test('getSetupInstructions generates setup guide', () => {
    const withInstall = getSetupInstructions(true);
    const withoutInstall = getSetupInstructions(false);

    if (!withInstall.includes('Install Ollama')) {
      throw new Error('Setup guide missing installation instructions');
    }

    if (withoutInstall.includes('Install Ollama')) {
      throw new Error('Setup guide should not include installation when disabled');
    }

    if (!withInstall.includes('ollama pull')) {
      throw new Error('Setup guide missing pull command');
    }
  });

  // Test 7: Check Ollama availability (may fail if not running)
  await test('checkOllamaAvailability works (server may be offline)', async () => {
    const status = await checkOllamaAvailability();

    if (typeof status.available !== 'boolean') {
      throw new Error('Status.available is not boolean');
    }

    if (!Array.isArray(status.models)) {
      throw new Error('Status.models is not an array');
    }

    if (status.available) {
      console.log(`\n   ℹ️  Ollama server is running (version: ${status.version})`);
      console.log(`   ℹ️  Installed models: ${status.models.length}`);
    } else {
      console.log(`\n   ℹ️  Ollama server is NOT running: ${status.error}`);
    }
  });

  // Test 8: Model availability check (requires running server)
  await test('isModelAvailable works', async () => {
    const available = await isModelAvailable('qwen2.5-coder:14b');

    if (typeof available !== 'boolean') {
      throw new Error('isModelAvailable should return boolean');
    }

    console.log(`\n   ℹ️  qwen2.5-coder:14b available: ${available}`);
  });

  // Test 9: Print diagnostics (informational, always passes)
  await test('printDiagnostics outputs information', async () => {
    console.log('\n   --- Diagnostics Output ---');
    await printDiagnostics();
    console.log('   --- End Diagnostics ---\n');
  });

  // Test 10: Test inference (only if server is running and model exists)
  await test('testInference works (requires running server + model)', async () => {
    const status = await checkOllamaAvailability();

    if (!status.available) {
      console.log('\n   ⏭️  Skipped: Ollama server not running');
      return;
    }

    if (status.models.length === 0) {
      console.log('\n   ⏭️  Skipped: No models installed');
      return;
    }

    // Test with first available model
    const testModel = status.models[0];
    console.log(`\n   ℹ️  Testing inference with: ${testModel}`);

    const result = await testInference(testModel);

    if (!result.success) {
      throw new Error(`Inference failed: ${result.error}`);
    }

    console.log(`   ℹ️  Response time: ${result.timeMs}ms`);
    console.log(`   ℹ️  Response: ${result.response?.substring(0, 100)}...`);
  });

  // Summary
  console.log('\n=== Test Summary ===');
  console.log(`Total tests: ${testsRun}`);
  console.log(`✅ Passed: ${testsPassed}`);
  console.log(`❌ Failed: ${testsFailed}`);

  if (testsFailed === 0) {
    console.log('\n🎉 All tests passed!');
    console.log('\n📋 Next Steps:');
    console.log('1. Start Ollama server: ollama serve');
    console.log('2. Install recommended model: ollama pull qwen2.5-coder:14b');
    console.log('3. Test with Auto-Documenter: ENABLE_ROTATION=true PRIMARY_PROVIDER=ollama node build/index.js');
    return 0;
  } else {
    console.log('\n⚠️  Some tests failed. Review errors above.');
    return 1;
  }
}

// Run tests
runTests()
  .then(exitCode => process.exit(exitCode))
  .catch(error => {
    console.error('\n💥 Fatal error:', error.message);
    console.error(error.stack);
    process.exit(1);
  });
