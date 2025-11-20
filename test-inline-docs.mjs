// Comprehensive Inline Docs Tool Test Suite
// Tests InlineDocsTool functionality for JSDoc/TSDoc/BSL

import { InlineDocsTool } from './build/tools/inline-docs-tool.js';
import { inlineDocsPrompts, getInlineDocsPrompt, formatCodeContext } from './build/prompts/inline-docs-prompts.js';
import * as fs from 'fs';
import * as path from 'path';

console.log('=== Inline Docs Tool Test Suite ===\n');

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

  // Test 1: Prompt configuration structure
  await test('inlineDocsPrompts has all required prompts', () => {
    const required = ['jsdoc', 'bsl', 'update', 'classDoc', 'interfaceDoc', 'typeDoc'];

    required.forEach(key => {
      if (!inlineDocsPrompts[key]) {
        throw new Error(`Missing prompt: ${key}`);
      }
    });

    if (!inlineDocsPrompts.jsdoc.includes('@param')) {
      throw new Error('JSDoc prompt missing @param tag');
    }

    if (!inlineDocsPrompts.bsl.includes('Параметры')) {
      throw new Error('BSL prompt missing Russian parameters section');
    }
  });

  // Test 2: getInlineDocsPrompt function
  await test('getInlineDocsPrompt returns correct prompts', () => {
    const bslPrompt = getInlineDocsPrompt('.bsl', 'function');
    if (!bslPrompt.includes('Параметры')) {
      throw new Error('BSL prompt not returned for .bsl extension');
    }

    const tsPrompt = getInlineDocsPrompt('.ts', 'function');
    if (!tsPrompt.includes('@param')) {
      throw new Error('JSDoc prompt not returned for .ts extension');
    }

    const classPrompt = getInlineDocsPrompt('.ts', 'class');
    if (!classPrompt.includes('@class')) {
      throw new Error('Class prompt not included for class symbol type');
    }

    const interfacePrompt = getInlineDocsPrompt('.ts', 'interface');
    if (!interfacePrompt.includes('@interface')) {
      throw new Error('Interface prompt not included for interface symbol type');
    }
  });

  // Test 3: formatCodeContext function
  await test('formatCodeContext formats correctly', () => {
    const code = 'function test() {}';
    const filePath = 'test.ts';
    const symbolName = 'test';

    const formatted = formatCodeContext(code, filePath, symbolName);

    if (!formatted.includes(filePath)) {
      throw new Error('Formatted context missing file path');
    }

    if (!formatted.includes(symbolName)) {
      throw new Error('Formatted context missing symbol name');
    }

    if (!formatted.includes(code)) {
      throw new Error('Formatted context missing code');
    }
  });

  // Test 4: InlineDocsTool instantiation
  await test('InlineDocsTool can be instantiated', () => {
    const tool = new InlineDocsTool(undefined, undefined, true, true);

    if (tool.name !== 'generate_inline_docs') {
      throw new Error('Tool name incorrect');
    }

    if (!tool.description.includes('inline documentation')) {
      throw new Error('Tool description missing key phrase');
    }
  });

  // Test 5: Create test TypeScript file
  const testDir = './test-inline-docs-temp';
  const testTsFile = path.join(testDir, 'test.ts');

  await test('Create test TypeScript file', async () => {
    await fs.promises.mkdir(testDir, { recursive: true });

    const testCode = `export function calculateSum(a: number, b: number): number {
  return a + b;
}

export class Calculator {
  add(a: number, b: number): number {
    return a + b;
  }
}

export interface MathOperation {
  execute(a: number, b: number): number;
}

export type Operation = 'add' | 'subtract' | 'multiply' | 'divide';
`;

    await fs.promises.writeFile(testTsFile, testCode, 'utf8');

    const exists = fs.existsSync(testTsFile);
    if (!exists) {
      throw new Error('Test file was not created');
    }
  });

  // Test 6: Create test BSL file
  const testBslFile = path.join(testDir, 'test.bsl');

  await test('Create test BSL file', async () => {
    const testCode = `Функция СложитьЧисла(Число1, Число2)
    Возврат Число1 + Число2;
КонецФункции

Процедура ВывестиСообщение(Текст)
    Сообщить(Текст);
КонецПроцедуры
`;

    await fs.promises.writeFile(testBslFile, testCode, 'utf8');

    const exists = fs.existsSync(testBslFile);
    if (!exists) {
      throw new Error('Test BSL file was not created');
    }
  });

  // Test 7: Symbol extraction (TypeScript)
  await test('InlineDocsTool extracts TypeScript symbols correctly', async () => {
    const tool = new InlineDocsTool(undefined, undefined, true, true);
    const content = await fs.promises.readFile(testTsFile, 'utf8');

    // Access private method via reflection (for testing only)
    const symbols = tool['extractSymbols'](content, '.ts');

    if (symbols.length === 0) {
      throw new Error('No symbols extracted');
    }

    const functionSymbol = symbols.find(s => s.name === 'calculateSum');
    if (!functionSymbol || functionSymbol.type !== 'function') {
      throw new Error('Function symbol not extracted correctly');
    }

    const classSymbol = symbols.find(s => s.name === 'Calculator');
    if (!classSymbol || classSymbol.type !== 'class') {
      throw new Error('Class symbol not extracted correctly');
    }

    const interfaceSymbol = symbols.find(s => s.name === 'MathOperation');
    if (!interfaceSymbol || interfaceSymbol.type !== 'interface') {
      throw new Error('Interface symbol not extracted correctly');
    }

    const typeSymbol = symbols.find(s => s.name === 'Operation');
    if (!typeSymbol || typeSymbol.type !== 'type') {
      throw new Error('Type symbol not extracted correctly');
    }

    console.log(`\n   ℹ️  Extracted ${symbols.length} symbols from TypeScript`);
  });

  // Test 8: Symbol extraction (BSL)
  await test('InlineDocsTool extracts BSL symbols correctly', async () => {
    const tool = new InlineDocsTool(undefined, undefined, true, true);
    const content = await fs.promises.readFile(testBslFile, 'utf8');

    const symbols = tool['extractSymbols'](content, '.bsl');

    if (symbols.length === 0) {
      throw new Error('No BSL symbols extracted');
    }

    const functionSymbol = symbols.find(s => s.name === 'СложитьЧисла');
    if (!functionSymbol || functionSymbol.type !== 'function') {
      throw new Error('BSL function symbol not extracted correctly');
    }

    const procedureSymbol = symbols.find(s => s.name === 'ВывестиСообщение');
    if (!procedureSymbol || procedureSymbol.type !== 'function') {
      throw new Error('BSL procedure symbol not extracted correctly');
    }

    console.log(`\n   ℹ️  Extracted ${symbols.length} symbols from BSL`);
  });

  // Test 9: File type support
  await test('InlineDocsTool supports correct file types', async () => {
    const tool = new InlineDocsTool(undefined, undefined, true, true);

    const supportedTypes = ['.ts', '.tsx', '.js', '.jsx', '.bsl'];
    const unsupportedTypes = ['.py', '.java', '.md', '.txt'];

    supportedTypes.forEach(ext => {
      if (!tool['isSupportedFileType'](ext)) {
        throw new Error(`${ext} should be supported`);
      }
    });

    unsupportedTypes.forEach(ext => {
      if (tool['isSupportedFileType'](ext)) {
        throw new Error(`${ext} should not be supported`);
      }
    });
  });

  // Test 10: Existing documentation detection
  await test('InlineDocsTool detects existing documentation', async () => {
    const tool = new InlineDocsTool(undefined, undefined, true, true);

    const tsWithDocs = `/**
 * Test function
 * @param a First number
 */
function test(a: number) {}`;

    const tsWithoutDocs = `function test(a: number) {}`;

    if (!tool['hasExistingDocumentation'](tsWithDocs, '.ts')) {
      throw new Error('Should detect existing JSDoc');
    }

    if (tool['hasExistingDocumentation'](tsWithoutDocs, '.ts')) {
      throw new Error('Should not detect JSDoc when none present');
    }

    const bslWithDocs = `// Тестовая функция
// Параметры:
//   Число - Тип: Число
Функция Тест(Число)
КонецФункции`;

    const bslWithoutDocs = `Функция Тест(Число)
КонецФункции`;

    if (!tool['hasExistingDocumentation'](bslWithDocs, '.bsl')) {
      throw new Error('Should detect existing BSL comments');
    }

    if (tool['hasExistingDocumentation'](bslWithoutDocs, '.bsl')) {
      throw new Error('Should not detect BSL comments when none present');
    }
  });

  // Test 11: Cleanup test files
  await test('Cleanup test files', async () => {
    await fs.promises.rm(testDir, { recursive: true, force: true });

    const exists = fs.existsSync(testDir);
    if (exists) {
      throw new Error('Test directory was not removed');
    }
  });

  // Summary
  console.log('\n=== Test Summary ===');
  console.log(`Total tests: ${testsRun}`);
  console.log(`✅ Passed: ${testsPassed}`);
  console.log(`❌ Failed: ${testsFailed}`);

  if (testsFailed === 0) {
    console.log('\n🎉 All tests passed!');
    console.log('\n📋 Next Steps:');
    console.log('1. Build the project: npm run build');
    console.log('2. Test with real code: ENABLE_ROTATION=true PRIMARY_PROVIDER=ollama node build/index.js --tool=generate_inline_docs /path/to/code');
    console.log('3. Review generated inline documentation');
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
