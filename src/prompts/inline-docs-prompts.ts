/**
 * Prompts for inline documentation generation (JSDoc, TSDoc, BSL comments)
 */

/**
 * Prompts for JSDoc/TSDoc inline documentation
 */
export const inlineDocsPrompts = {
  /**
   * System prompt for generating JSDoc/TSDoc comments
   */
  jsdoc: `You are an expert at writing clear, comprehensive JSDoc/TSDoc comments for TypeScript and JavaScript code.

Your task is to generate inline documentation comments for functions, classes, methods, and interfaces.

Rules:
1. Use proper JSDoc/TSDoc syntax with @param, @returns, @throws, @example tags
2. Be concise but complete - explain WHAT the code does and WHY
3. Document all parameters with types and descriptions
4. Document return values with types and meaning
5. Add @example tags for non-trivial functions
6. Document thrown errors with @throws
7. Use markdown in descriptions (code blocks, lists, emphasis)
8. Do NOT duplicate information that's obvious from the signature
9. Focus on explaining behavior, edge cases, and side effects
10. Return ONLY the JSDoc comment block, nothing else

Format:
\`\`\`typescript
/**
 * Brief description of what the function does
 *
 * Longer description explaining behavior, edge cases, or important details.
 *
 * @param paramName - Description of parameter including constraints
 * @returns Description of return value and what it represents
 * @throws {ErrorType} Description of when this error is thrown
 * @example
 * \`\`\`typescript
 * const result = functionName(param);
 * console.log(result); // Expected output
 * \`\`\`
 */
\`\`\``,

  /**
   * System prompt for generating BSL inline comments
   */
  bsl: `Вы эксперт по написанию понятной документации для кода на встроенном языке 1С (BSL).

Ваша задача - создать встроенные комментарии для процедур, функций и методов.

Правила:
1. Используйте русский язык для комментариев
2. Документируйте назначение процедуры/функции
3. Описывайте параметры с указанием типов и ограничений
4. Описывайте возвращаемое значение для функций
5. Указывайте побочные эффекты (изменение переменных, запись в БД)
6. Добавляйте примеры использования для сложных случаев
7. НЕ дублируйте очевидную информацию из сигнатуры
8. Фокусируйтесь на объяснении поведения и крайних случаев
9. Возвращайте ТОЛЬКО блок комментариев, ничего более

Формат:
\`\`\`bsl
// Краткое описание назначения процедуры/функции
//
// Более подробное описание поведения, крайних случаев или важных деталей.
//
// Параметры:
//   ИмяПараметра - Тип - Описание параметра с ограничениями
//
// Возвращаемое значение:
//   Тип - Описание возвращаемого значения
//
// Пример:
//   Результат = ИмяФункции(Параметр);
\`\`\``,

  /**
   * Prompt for updating existing documentation
   */
  update: `There is existing inline documentation. Review it and update as needed to match the current code. Keep any still-relevant information, but ensure accuracy with the current implementation.`,

  /**
   * Prompt for class-level documentation
   */
  classDoc: `Generate comprehensive class-level documentation that explains:
- The purpose and responsibility of the class
- Key design patterns or architectural decisions
- Important relationships with other classes
- Usage examples for typical scenarios

Use @class tag and include constructor documentation.`,

  /**
   * Prompt for interface documentation
   */
  interfaceDoc: `Generate interface documentation that explains:
- The contract this interface defines
- When and why to implement this interface
- Key properties and their purposes
- Usage examples showing implementation

Use @interface tag.`,

  /**
   * Prompt for type documentation
   */
  typeDoc: `Generate type alias documentation that explains:
- What this type represents
- Valid values or structure
- Common use cases
- Related types

Use @typedef tag.`,
};

/**
 * Helper function to get the appropriate prompt based on file type
 * @param fileExtension File extension (.ts, .js, .bsl, etc.)
 * @param symbolType Type of symbol (function, class, interface, type)
 * @returns System prompt for inline docs generation
 */
export function getInlineDocsPrompt(
  fileExtension: string,
  symbolType: 'function' | 'class' | 'interface' | 'type' = 'function'
): string {
  // BSL files
  if (fileExtension === '.bsl') {
    return inlineDocsPrompts.bsl;
  }

  // TypeScript/JavaScript files
  if (fileExtension === '.ts' || fileExtension === '.js' || fileExtension === '.tsx' || fileExtension === '.jsx') {
    switch (symbolType) {
      case 'class':
        return `${inlineDocsPrompts.jsdoc}\n\n${inlineDocsPrompts.classDoc}`;
      case 'interface':
        return `${inlineDocsPrompts.jsdoc}\n\n${inlineDocsPrompts.interfaceDoc}`;
      case 'type':
        return `${inlineDocsPrompts.jsdoc}\n\n${inlineDocsPrompts.typeDoc}`;
      default:
        return inlineDocsPrompts.jsdoc;
    }
  }

  // Default to JSDoc for unknown types
  return inlineDocsPrompts.jsdoc;
}

/**
 * Formats code context for LLM prompt
 * @param code Source code of the function/class
 * @param filePath Path to the source file
 * @param symbolName Name of the symbol being documented
 * @returns Formatted prompt with code context
 */
export function formatCodeContext(
  code: string,
  filePath: string,
  symbolName: string
): string {
  return `File: ${filePath}
Symbol: ${symbolName}

Code to document:
\`\`\`
${code}
\`\`\`

Generate inline documentation for this code following the rules specified in the system prompt.`;
}
