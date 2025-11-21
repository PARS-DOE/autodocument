#!/usr/bin/env node

/**
 * Cost Tracking System Tests
 *
 * Validates:
 * - Cost calculation for different providers and models
 * - Budget limit enforcement (warnings and hard limits)
 * - Token counting and aggregation
 * - Provider statistics tracking
 * - JSON export functionality
 * - Integration with ProviderRotationManager
 */

import { CostTracker } from './build/cost/cost-tracker.js';
import {
  calculateCost,
  getModelPricing,
  isFreeModel,
  getDailyLimits,
  formatCost,
  printPricingInfo
} from './build/cost/pricing-config.js';
import { ProviderRotationManager } from './build/providers/provider-rotation.js';

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

function logSuccess(message) {
  console.log(`${colors.green}✅ ${message}${colors.reset}`);
}

function logError(message) {
  console.log(`${colors.red}❌ ${message}${colors.reset}`);
}

function logInfo(message) {
  console.log(`${colors.cyan}ℹ️  ${message}${colors.reset}`);
}

function logWarning(message) {
  console.log(`${colors.yellow}⚠️  ${message}${colors.reset}`);
}

function logSection(message) {
  console.log(`\n${colors.blue}${'='.repeat(60)}${colors.reset}`);
  console.log(`${colors.blue}${message}${colors.reset}`);
  console.log(`${colors.blue}${'='.repeat(60)}${colors.reset}\n`);
}

let passedTests = 0;
let failedTests = 0;

function assert(condition, testName) {
  if (condition) {
    logSuccess(testName);
    passedTests++;
  } else {
    logError(testName);
    failedTests++;
  }
}

// ============================================================================
// Test 1: Pricing Configuration Tests
// ============================================================================
logSection('Test 1: Pricing Configuration');

// Test 1.1: Get model pricing for paid provider (OpenRouter)
const openrouterPricing = getModelPricing('openrouter', 'anthropic/claude-3.7-sonnet');
assert(
  openrouterPricing &&
  openrouterPricing.inputPrice === 3.0 &&
  openrouterPricing.outputPrice === 15.0 &&
  !openrouterPricing.isFree,
  'Test 1.1: OpenRouter Claude 3.7 Sonnet pricing is correct ($3/$15 per 1M tokens)'
);

// Test 1.2: Get model pricing for free provider (Gemini)
const geminiPricing = getModelPricing('gemini', 'gemini-2.5-flash-lite');
assert(
  geminiPricing &&
  geminiPricing.inputPrice === 0.0 &&
  geminiPricing.outputPrice === 0.0 &&
  geminiPricing.isFree &&
  geminiPricing.dailyLimit?.requests === 1500,
  'Test 1.2: Gemini 2.5 Flash-Lite pricing is FREE with 1500 daily requests limit'
);

// Test 1.3: Get model pricing for Groq
const groqPricing = getModelPricing('groq', 'llama-3.3-70b-versatile');
assert(
  groqPricing &&
  groqPricing.isFree &&
  groqPricing.dailyLimit?.requests === 14400 &&
  groqPricing.dailyLimit?.tokens === 500000,
  'Test 1.3: Groq Llama 3.3 70B pricing is FREE with 14400 requests and 500K tokens daily limits'
);

// Test 1.4: Get model pricing for Ollama (local)
const ollamaPricing = getModelPricing('ollama', 'qwen2.5-coder:14b');
assert(
  ollamaPricing &&
  ollamaPricing.isFree &&
  !ollamaPricing.dailyLimit,
  'Test 1.4: Ollama Qwen2.5-Coder 14B pricing is FREE with no limits (local)'
);

// Test 1.5: Default model pricing
const defaultGemini = getModelPricing('gemini');
assert(
  defaultGemini && defaultGemini.isFree,
  'Test 1.5: Default Gemini model is free'
);

// ============================================================================
// Test 2: Cost Calculation Tests
// ============================================================================
logSection('Test 2: Cost Calculation');

// Test 2.1: Calculate cost for paid provider
const cost1 = calculateCost('openrouter', 'anthropic/claude-3.7-sonnet', 1000000, 500000);
assert(
  Math.abs(cost1 - 10.5) < 0.001, // $3 * 1M input + $15 * 0.5M output = $10.50
  'Test 2.1: OpenRouter cost calculation is correct ($10.50 for 1M input + 500K output)'
);

// Test 2.2: Calculate cost for free provider (should be $0)
const cost2 = calculateCost('gemini', 'gemini-2.5-flash-lite', 1000000, 500000);
assert(
  cost2 === 0.0,
  'Test 2.2: Gemini cost is $0 (free tier)'
);

// Test 2.3: Calculate cost for Groq (should be $0)
const cost3 = calculateCost('groq', 'llama-3.3-70b-versatile', 1000000, 500000);
assert(
  cost3 === 0.0,
  'Test 2.3: Groq cost is $0 (free tier)'
);

// Test 2.4: Calculate cost for Ollama (should be $0)
const cost4 = calculateCost('ollama', 'qwen2.5-coder:14b', 1000000, 500000);
assert(
  cost4 === 0.0,
  'Test 2.4: Ollama cost is $0 (local inference)'
);

// Test 2.5: Small token counts
const cost5 = calculateCost('openrouter', 'anthropic/claude-3.7-sonnet', 1000, 500);
assert(
  Math.abs(cost5 - 0.0105) < 0.0001, // $3 * 0.001M + $15 * 0.0005M = $0.0105
  'Test 2.5: Small token count cost calculation is correct ($0.0105)'
);

// ============================================================================
// Test 3: Free Model Checks
// ============================================================================
logSection('Test 3: Free Model Identification');

assert(
  isFreeModel('gemini', 'gemini-2.5-flash-lite') === true,
  'Test 3.1: Gemini is identified as free'
);

assert(
  isFreeModel('groq', 'llama-3.3-70b-versatile') === true,
  'Test 3.2: Groq is identified as free'
);

assert(
  isFreeModel('ollama', 'qwen2.5-coder:14b') === true,
  'Test 3.3: Ollama is identified as free'
);

assert(
  isFreeModel('openrouter', 'anthropic/claude-3.7-sonnet') === false,
  'Test 3.4: OpenRouter is identified as paid'
);

// ============================================================================
// Test 4: Daily Limits
// ============================================================================
logSection('Test 4: Daily Limits');

const geminiLimits = getDailyLimits('gemini', 'gemini-2.5-flash-lite');
assert(
  geminiLimits?.requests === 1500,
  'Test 4.1: Gemini daily request limit is 1500'
);

const groqLimits = getDailyLimits('groq', 'llama-3.3-70b-versatile');
assert(
  groqLimits?.requests === 14400 && groqLimits?.tokens === 500000,
  'Test 4.2: Groq daily limits are 14400 requests and 500K tokens'
);

const ollamaLimits = getDailyLimits('ollama', 'qwen2.5-coder:14b');
assert(
  ollamaLimits === undefined,
  'Test 4.3: Ollama has no daily limits (local)'
);

// ============================================================================
// Test 5: Cost Formatting
// ============================================================================
logSection('Test 5: Cost Formatting');

assert(
  formatCost(0) === 'FREE',
  'Test 5.1: Zero cost formats as FREE'
);

assert(
  formatCost(0.0001).includes('$'),
  'Test 5.2: Very small cost includes dollar sign'
);

assert(
  formatCost(10.5) === '$10.50',
  'Test 5.3: Regular cost formats with 2 decimals'
);

assert(
  formatCost(0.005).startsWith('$0.00'),
  'Test 5.4: Small cost formats correctly (4 decimals)'
);

// ============================================================================
// Test 6: CostTracker - Basic Operations
// ============================================================================
logSection('Test 6: CostTracker - Basic Operations');

const tracker = new CostTracker();

// Test 6.1: Record a paid request
const request1 = tracker.recordRequest('openrouter', 'anthropic/claude-3.7-sonnet', 1000, 500);
assert(
  request1.inputTokens === 1000 &&
  request1.outputTokens === 500 &&
  request1.totalTokens === 1500 &&
  request1.cost > 0 &&
  !request1.isFree,
  'Test 6.1: CostTracker records paid request correctly'
);

// Test 6.2: Record a free request
const request2 = tracker.recordRequest('gemini', 'gemini-2.5-flash-lite', 2000, 1000);
assert(
  request2.inputTokens === 2000 &&
  request2.outputTokens === 1000 &&
  request2.totalTokens === 3000 &&
  request2.cost === 0 &&
  request2.isFree,
  'Test 6.2: CostTracker records free request correctly'
);

// Test 6.3: Get summary
const summary = tracker.getSummary();
assert(
  summary.totalRequests === 2 &&
  summary.freeRequests === 1 &&
  summary.paidRequests === 1 &&
  summary.totalTokens === 4500 &&
  summary.totalCost > 0,
  'Test 6.3: CostTracker summary is accurate'
);

// Test 6.4: Get provider stats
const openrouterStats = tracker.getProviderStats('openrouter');
assert(
  openrouterStats &&
  openrouterStats.requests === 1 &&
  openrouterStats.totalTokens === 1500 &&
  openrouterStats.totalCost > 0 &&
  !openrouterStats.isFree,
  'Test 6.4: Provider statistics are correct for OpenRouter'
);

const geminiStats = tracker.getProviderStats('gemini');
assert(
  geminiStats &&
  geminiStats.requests === 1 &&
  geminiStats.totalTokens === 3000 &&
  geminiStats.totalCost === 0 &&
  geminiStats.isFree,
  'Test 6.5: Provider statistics are correct for Gemini'
);

// ============================================================================
// Test 7: CostTracker - Budget Limits
// ============================================================================
logSection('Test 7: CostTracker - Budget Limits');

// Test 7.1: Budget with cost limit
const budgetTracker1 = new CostTracker({
  maxCost: 1.0, // $1.00 limit
  warningThreshold: 0.8, // 80% warning
});

// Add request totaling $0.50 (150K input @ $3/1M = $0.45, 3.3K output @ $15/1M = $0.05)
budgetTracker1.recordRequest('openrouter', 'anthropic/claude-3.7-sonnet', 150000, 3333);
let budgetStatus1 = budgetTracker1.checkBudget();
assert(
  !budgetStatus1.exceeded && !budgetStatus1.warningTriggered,
  'Test 7.1: Budget status OK at 50% of limit'
);

// Add more requests to trigger warning (total ~$0.85: 100K input @ $3/1M = $0.30, 3.3K output @ $15/1M = $0.05)
budgetTracker1.recordRequest('openrouter', 'anthropic/claude-3.7-sonnet', 100000, 3333);
budgetStatus1 = budgetTracker1.checkBudget();
assert(
  !budgetStatus1.exceeded && budgetStatus1.warningTriggered,
  'Test 7.2: Budget warning triggers at 80%+'
);

// Add more to exceed limit (50K input @ $3/1M = $0.15, 1.6K output @ $15/1M = $0.024)
budgetTracker1.recordRequest('openrouter', 'anthropic/claude-3.7-sonnet', 50000, 1666);
budgetStatus1 = budgetTracker1.checkBudget();
assert(
  budgetStatus1.exceeded,
  'Test 7.3: Budget limit exceeded'
);

// Test 7.4: Budget with token limit
const budgetTracker2 = new CostTracker({
  maxTokens: 10000,
  warningThreshold: 0.8,
});

budgetTracker2.recordRequest('gemini', 'gemini-2.5-flash-lite', 8000, 1000);
let budgetStatus2 = budgetTracker2.checkBudget();
assert(
  !budgetStatus2.exceeded && budgetStatus2.warningTriggered,
  'Test 7.4: Token budget warning triggers at 80%+'
);

budgetTracker2.recordRequest('gemini', 'gemini-2.5-flash-lite', 2000, 1000);
budgetStatus2 = budgetTracker2.checkBudget();
assert(
  budgetStatus2.exceeded,
  'Test 7.5: Token budget limit exceeded'
);

// Test 7.6: Budget with request limit
const budgetTracker3 = new CostTracker({
  maxRequests: 5,
  warningThreshold: 0.8,
});

for (let i = 0; i < 4; i++) {
  budgetTracker3.recordRequest('gemini', 'gemini-2.5-flash-lite', 1000, 500);
}
let budgetStatus3 = budgetTracker3.checkBudget();
assert(
  !budgetStatus3.exceeded && budgetStatus3.warningTriggered,
  'Test 7.6: Request budget warning triggers at 80%+'
);

budgetTracker3.recordRequest('gemini', 'gemini-2.5-flash-lite', 1000, 500);
budgetStatus3 = budgetTracker3.checkBudget();
assert(
  budgetStatus3.exceeded,
  'Test 7.7: Request budget limit exceeded'
);

// ============================================================================
// Test 8: CostTracker - Reset and Export
// ============================================================================
logSection('Test 8: CostTracker - Reset and Export');

const tracker2 = new CostTracker();
tracker2.recordRequest('gemini', 'gemini-2.5-flash-lite', 1000, 500);
tracker2.recordRequest('groq', 'llama-3.3-70b-versatile', 2000, 1000);

// Test 8.1: Export to JSON
const jsonExport = tracker2.exportToJSON();
const exportData = JSON.parse(jsonExport);
assert(
  exportData.summary &&
  exportData.summary.totalRequests === 2 &&
  exportData.providerStats &&
  exportData.providerStats.length === 2 &&
  exportData.requests &&
  exportData.requests.length === 2,
  'Test 8.1: JSON export contains all data'
);

// Test 8.2: Reset tracker
tracker2.reset();
const summaryAfterReset = tracker2.getSummary();
assert(
  summaryAfterReset.totalRequests === 0 &&
  summaryAfterReset.totalTokens === 0 &&
  summaryAfterReset.totalCost === 0,
  'Test 8.2: CostTracker reset clears all data'
);

// ============================================================================
// Test 9: ProviderRotationManager Integration
// ============================================================================
logSection('Test 9: ProviderRotationManager Integration');

// Set API keys from environment (if available)
const manager = new ProviderRotationManager({
  primaryProvider: 'gemini',
  fallbackProviders: ['groq', 'ollama'],
  enableAutoRotation: true,
});

if (process.env.GEMINI_API_KEY) {
  manager.setApiKey('gemini', process.env.GEMINI_API_KEY);
  logInfo('Using GEMINI_API_KEY from environment');
}

if (process.env.GROQ_API_KEY) {
  manager.setApiKey('groq', process.env.GROQ_API_KEY);
  logInfo('Using GROQ_API_KEY from environment');
}

// Test 9.1: Record success with tokens
manager.recordSuccess(1000, 500);
const usageStats = manager.getUsageStats();
const geminiUsage = usageStats.get('gemini');
assert(
  geminiUsage &&
  geminiUsage.requests === 1 &&
  geminiUsage.tokens === 1500,
  'Test 9.1: ProviderRotationManager records token usage'
);

// Test 9.2: Get cost summary
const costSummary = manager.getCostSummary();
assert(
  costSummary.totalRequests === 1 &&
  costSummary.totalTokens === 1500 &&
  costSummary.freeRequests === 1,
  'Test 9.2: ProviderRotationManager cost summary is correct'
);

// Test 9.3: Set and get budget limit
manager.setBudgetLimit({ maxCost: 10.0, maxTokens: 100000 });
const budgetLimit = manager.getBudgetLimit();
assert(
  budgetLimit &&
  budgetLimit.maxCost === 10.0 &&
  budgetLimit.maxTokens === 100000,
  'Test 9.3: Budget limit can be set and retrieved'
);

// Test 9.4: Export cost data
const costData = manager.exportCostData();
const costDataParsed = JSON.parse(costData);
assert(
  costDataParsed.summary &&
  costDataParsed.budgetLimit &&
  costDataParsed.budgetStatus,
  'Test 9.4: Cost data export includes budget information'
);

// ============================================================================
// Test 10: Edge Cases
// ============================================================================
logSection('Test 10: Edge Cases');

// Test 10.1: Zero tokens
const tracker3 = new CostTracker();
const request3 = tracker3.recordRequest('gemini', 'gemini-2.5-flash-lite', 0, 0);
assert(
  request3.totalTokens === 0 && request3.cost === 0,
  'Test 10.1: Handles zero tokens correctly'
);

// Test 10.2: Very large token counts
const request4 = tracker3.recordRequest('openrouter', 'anthropic/claude-3.7-sonnet', 10000000, 5000000);
assert(
  request4.totalTokens === 15000000 &&
  request4.cost > 0,
  'Test 10.2: Handles large token counts correctly'
);

// Test 10.3: Unknown model (should use default)
const unknownPricing = getModelPricing('gemini', 'unknown-model');
assert(
  unknownPricing === undefined,
  'Test 10.3: Unknown model returns undefined'
);

// Test 10.4: Budget with no limits set
const noLimitTracker = new CostTracker();
noLimitTracker.recordRequest('openrouter', 'anthropic/claude-3.7-sonnet', 100000, 50000);
const noLimitStatus = noLimitTracker.checkBudget();
assert(
  !noLimitStatus.exceeded && !noLimitStatus.warningTriggered,
  'Test 10.4: No budget limits means never exceeded'
);

// ============================================================================
// Final Results
// ============================================================================
logSection('Test Results Summary');

const totalTests = passedTests + failedTests;
const passRate = ((passedTests / totalTests) * 100).toFixed(1);

console.log(`${colors.cyan}Total Tests:${colors.reset} ${totalTests}`);
console.log(`${colors.green}Passed:${colors.reset} ${passedTests}`);
console.log(`${colors.red}Failed:${colors.reset} ${failedTests}`);
console.log(`${colors.blue}Pass Rate:${colors.reset} ${passRate}%\n`);

if (failedTests === 0) {
  logSuccess(`All ${totalTests} tests passed! 🎉`);
  console.log(`\n${colors.cyan}${'='.repeat(60)}${colors.reset}`);
  console.log(`${colors.cyan}Cost Tracking System: ✅ FULLY TESTED${colors.reset}`);
  console.log(`${colors.cyan}${'='.repeat(60)}${colors.reset}\n`);

  // Print pricing info as bonus
  console.log(`\n${colors.blue}Bonus: Pricing Information${colors.reset}\n`);
  printPricingInfo();

  process.exit(0);
} else {
  logError(`${failedTests} test(s) failed`);
  process.exit(1);
}
