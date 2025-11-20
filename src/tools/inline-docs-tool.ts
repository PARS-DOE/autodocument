import * as fs from 'fs';
import * as path from 'path';
import { BaseTool, BaseToolConfig, AutoToolResult } from './base-tool.js';
import { OpenRouterClient } from '../openrouter/client.js';
import { AnalysisResult } from '../analyzer/index.js';
import { inlineDocsPrompts, getInlineDocsPrompt, formatCodeContext } from '../prompts/inline-docs-prompts.js';

/**
 * Configuration for inline documentation tool
 */
export interface InlineDocsToolConfig extends BaseToolConfig {
  systemPrompt: string;
  dryRun: boolean;
}

/**
 * Result of inline documentation generation for a single file
 */
export interface InlineDocsFileResult {
  filePath: string;
  success: boolean;
  symbolsDocumented: number;
  error?: string;
  changes?: Array<{
    symbolName: string;
    symbolType: 'function' | 'class' | 'interface' | 'type';
    documentation: string;
    lineNumber: number;
  }>;
}

/**
 * Tool for generating inline documentation (JSDoc/TSDoc/BSL comments)
 */
export class InlineDocsTool extends BaseTool<InlineDocsToolConfig> {
  readonly name = 'generate_inline_docs';
  readonly description = 'Generates inline documentation comments (JSDoc/TSDoc/BSL) for functions, classes, and interfaces';

  private openRouterClient: OpenRouterClient;
  private dryRun: boolean;

  constructor(apiKey?: string, model?: string, updateExisting?: boolean, dryRun: boolean = false) {
    const toolConfig: InlineDocsToolConfig = {
      outputFilename: 'inline-docs-result.json',
      fallbackFilename: 'inline-docs-result.json',
      updateExisting: updateExisting !== undefined ? updateExisting : true,
      systemPrompt: inlineDocsPrompts.jsdoc,
      dryRun,
    };

    super(toolConfig);
    this.openRouterClient = new OpenRouterClient(apiKey, model, true);
    this.dryRun = dryRun;
  }

  /**
   * Generate inline documentation for files
   * @param directoryPath Directory to process
   * @param analysisResult Analysis result from file analyzer
   * @param isTopLevel Whether this is the top-level directory
   * @returns Result of inline documentation generation
   */
  public async generate(
    directoryPath: string,
    analysisResult: AnalysisResult,
    isTopLevel: boolean = false
  ): Promise<AutoToolResult> {
    const results: InlineDocsFileResult[] = [];
    let totalSymbolsDocumented = 0;
    let totalFilesProcessed = 0;
    let totalErrors = 0;

    console.error(`\n📝 Generating inline documentation for ${directoryPath}...`);

    // Process each file in the analysis result
    for (const file of analysisResult.analyzedFiles) {
      const fileExt = path.extname(file.path);

      // Only process supported file types
      if (!this.isSupportedFileType(fileExt)) {
        continue;
      }

      try {
        console.error(`  Processing ${file.path}...`);
        const result = await this.generateForFile(file.path, file.content, fileExt);

        results.push(result);
        totalFilesProcessed++;

        if (result.success) {
          totalSymbolsDocumented += result.symbolsDocumented;
          console.error(`    ✅ Documented ${result.symbolsDocumented} symbols`);
        } else {
          totalErrors++;
          console.error(`    ❌ Error: ${result.error}`);
        }
      } catch (error: any) {
        totalErrors++;
        results.push({
          filePath: file.path,
          success: false,
          symbolsDocumented: 0,
          error: error.message,
        });
        console.error(`    ❌ Error: ${error.message}`);
      }
    }

    // Create summary
    const summary = this.createSummary(results, totalFilesProcessed, totalSymbolsDocumented, totalErrors);

    // Write results to JSON file
    const resultPath = path.join(directoryPath, this.config.outputFilename);
    await fs.promises.writeFile(
      resultPath,
      JSON.stringify({ summary, results }, null, 2),
      'utf8'
    );

    return {
      outputPath: resultPath,
      success: totalErrors === 0,
      content: summary,
      error: totalErrors > 0 ? `${totalErrors} errors occurred during generation` : undefined,
      isUpdate: false,
    };
  }

  /**
   * Create fallback content for inline documentation
   * Not applicable for inline docs since we modify files directly
   */
  public async createFallbackContent(
    directoryPath: string,
    analysisResult: AnalysisResult
  ): Promise<string> {
    return `Inline documentation generation fallback for ${directoryPath}`;
  }

  /**
   * Generate inline documentation for a single file
   * @param filePath Path to the file
   * @param content File content
   * @param fileExt File extension
   * @returns Result of documentation generation
   */
  private async generateForFile(
    filePath: string,
    content: string,
    fileExt: string
  ): Promise<InlineDocsFileResult> {
    // Extract symbols from file
    const symbols = this.extractSymbols(content, fileExt);

    if (symbols.length === 0) {
      return {
        filePath,
        success: true,
        symbolsDocumented: 0,
      };
    }

    const changes: InlineDocsFileResult['changes'] = [];

    // Generate documentation for each symbol
    for (const symbol of symbols) {
      try {
        const prompt = getInlineDocsPrompt(fileExt, symbol.type);
        const codeContext = formatCodeContext(symbol.code, filePath, symbol.name);

        // Check if symbol already has documentation
        const hasExistingDocs = this.hasExistingDocumentation(symbol.code, fileExt);

        if (hasExistingDocs && !this.config.updateExisting) {
          console.error(`      ⏭️  Skipping ${symbol.name} (already documented)`);
          continue;
        }

        // Generate documentation using LLM
        const genResult = await this.openRouterClient.generateWithCustomPrompt(
          [{ path: filePath, content: symbol.code }],
          prompt,
          hasExistingDocs ? symbol.code : undefined,
          false,
          undefined
        );

        if (!genResult.successful) {
          throw new Error(genResult.error || 'Failed to generate documentation');
        }

        changes.push({
          symbolName: symbol.name,
          symbolType: symbol.type,
          documentation: genResult.content,
          lineNumber: symbol.lineNumber,
        });

        console.error(`      ✅ ${symbol.name} (${symbol.type})`);
      } catch (error: any) {
        console.error(`      ❌ ${symbol.name}: ${error.message}`);
      }
    }

    // Apply changes to file if not in dry-run mode
    if (!this.dryRun && changes.length > 0) {
      const newContent = this.applyDocumentation(content, changes, fileExt);
      await fs.promises.writeFile(filePath, newContent, 'utf8');
    }

    return {
      filePath,
      success: true,
      symbolsDocumented: changes.length,
      changes,
    };
  }

  /**
   * Extract symbols (functions, classes, interfaces) from code
   * @param content File content
   * @param fileExt File extension
   * @returns Array of symbols
   */
  private extractSymbols(content: string, fileExt: string): Array<{
    name: string;
    type: 'function' | 'class' | 'interface' | 'type';
    code: string;
    lineNumber: number;
  }> {
    const symbols: Array<{
      name: string;
      type: 'function' | 'class' | 'interface' | 'type';
      code: string;
      lineNumber: number;
    }> = [];

    if (fileExt === '.bsl') {
      return this.extractBSLSymbols(content);
    } else if (['.ts', '.tsx', '.js', '.jsx'].includes(fileExt)) {
      return this.extractTSSymbols(content);
    }

    return symbols;
  }

  /**
   * Extract symbols from TypeScript/JavaScript code
   * Simple regex-based extraction for now
   * TODO: Use TypeScript Compiler API for more accurate parsing
   */
  private extractTSSymbols(content: string): Array<{
    name: string;
    type: 'function' | 'class' | 'interface' | 'type';
    code: string;
    lineNumber: number;
  }> {
    const symbols: Array<{
      name: string;
      type: 'function' | 'class' | 'interface' | 'type';
      code: string;
      lineNumber: number;
    }> = [];

    const lines = content.split('\n');

    // Extract exported functions
    const functionRegex = /export\s+(?:async\s+)?function\s+(\w+)\s*\(/g;
    let match;

    while ((match = functionRegex.exec(content)) !== null) {
      const lineNumber = content.substring(0, match.index).split('\n').length;
      symbols.push({
        name: match[1],
        type: 'function',
        code: this.extractFunctionBody(content, match.index),
        lineNumber,
      });
    }

    // Extract classes
    const classRegex = /export\s+class\s+(\w+)/g;
    while ((match = classRegex.exec(content)) !== null) {
      const lineNumber = content.substring(0, match.index).split('\n').length;
      symbols.push({
        name: match[1],
        type: 'class',
        code: this.extractClassBody(content, match.index),
        lineNumber,
      });
    }

    // Extract interfaces
    const interfaceRegex = /export\s+interface\s+(\w+)/g;
    while ((match = interfaceRegex.exec(content)) !== null) {
      const lineNumber = content.substring(0, match.index).split('\n').length;
      symbols.push({
        name: match[1],
        type: 'interface',
        code: this.extractInterfaceBody(content, match.index),
        lineNumber,
      });
    }

    // Extract type aliases
    const typeRegex = /export\s+type\s+(\w+)\s*=/g;
    while ((match = typeRegex.exec(content)) !== null) {
      const lineNumber = content.substring(0, match.index).split('\n').length;
      symbols.push({
        name: match[1],
        type: 'type',
        code: this.extractTypeLine(content, match.index),
        lineNumber,
      });
    }

    return symbols;
  }

  /**
   * Extract symbols from BSL code
   * Simple regex-based extraction for now
   * TODO: Use tree-sitter-bsl for more accurate parsing
   */
  private extractBSLSymbols(content: string): Array<{
    name: string;
    type: 'function' | 'class' | 'interface' | 'type';
    code: string;
    lineNumber: number;
  }> {
    const symbols: Array<{
      name: string;
      type: 'function' | 'class' | 'interface' | 'type';
      code: string;
      lineNumber: number;
    }> = [];

    // Extract procedures (Процедура)
    // Use [а-яА-ЯёЁa-zA-Z_][а-яА-ЯёЁa-zA-Z0-9_]* to match Cyrillic and Latin identifiers
    const procedureRegex = /(?:Процедура|Procedure)\s+([а-яА-ЯёЁa-zA-Z_][а-яА-ЯёЁa-zA-Z0-9_]*)\s*\(/gi;
    let match;

    while ((match = procedureRegex.exec(content)) !== null) {
      const lineNumber = content.substring(0, match.index).split('\n').length;
      symbols.push({
        name: match[1],
        type: 'function',
        code: this.extractBSLProcedure(content, match.index),
        lineNumber,
      });
    }

    // Extract functions (Функция)
    const functionRegex = /(?:Функция|Function)\s+([а-яА-ЯёЁa-zA-Z_][а-яА-ЯёЁa-zA-Z0-9_]*)\s*\(/gi;
    while ((match = functionRegex.exec(content)) !== null) {
      const lineNumber = content.substring(0, match.index).split('\n').length;
      symbols.push({
        name: match[1],
        type: 'function',
        code: this.extractBSLFunction(content, match.index),
        lineNumber,
      });
    }

    return symbols;
  }

  /**
   * Extract function body from TypeScript code
   */
  private extractFunctionBody(content: string, startIndex: number): string {
    let braceCount = 0;
    let inFunction = false;
    let endIndex = startIndex;

    for (let i = startIndex; i < content.length; i++) {
      if (content[i] === '{') {
        braceCount++;
        inFunction = true;
      } else if (content[i] === '}') {
        braceCount--;
        if (inFunction && braceCount === 0) {
          endIndex = i + 1;
          break;
        }
      }
    }

    return content.substring(startIndex, endIndex);
  }

  /**
   * Extract class body from TypeScript code
   */
  private extractClassBody(content: string, startIndex: number): string {
    // Similar to extractFunctionBody but handles class syntax
    return this.extractFunctionBody(content, startIndex);
  }

  /**
   * Extract interface body from TypeScript code
   */
  private extractInterfaceBody(content: string, startIndex: number): string {
    return this.extractFunctionBody(content, startIndex);
  }

  /**
   * Extract type definition line
   */
  private extractTypeLine(content: string, startIndex: number): string {
    const semicolonIndex = content.indexOf(';', startIndex);
    if (semicolonIndex === -1) {
      return content.substring(startIndex);
    }
    return content.substring(startIndex, semicolonIndex + 1);
  }

  /**
   * Extract BSL procedure body
   */
  private extractBSLProcedure(content: string, startIndex: number): string {
    const endRegex = /(?:КонецПроцедуры|EndProcedure)/gi;
    const match = endRegex.exec(content.substring(startIndex));
    if (!match) {
      return content.substring(startIndex);
    }
    return content.substring(startIndex, startIndex + match.index + match[0].length);
  }

  /**
   * Extract BSL function body
   */
  private extractBSLFunction(content: string, startIndex: number): string {
    const endRegex = /(?:КонецФункции|EndFunction)/gi;
    const match = endRegex.exec(content.substring(startIndex));
    if (!match) {
      return content.substring(startIndex);
    }
    return content.substring(startIndex, startIndex + match.index + match[0].length);
  }

  /**
   * Check if code already has documentation
   */
  private hasExistingDocumentation(code: string, fileExt: string): boolean {
    if (fileExt === '.bsl') {
      // Check for BSL comments (// or //)
      const lines = code.split('\n');
      for (let i = 0; i < Math.min(5, lines.length); i++) {
        if (lines[i].trim().startsWith('//')) {
          return true;
        }
      }
      return false;
    } else {
      // Check for JSDoc comments (/** */)
      return /\/\*\*[\s\S]*?\*\//.test(code);
    }
  }

  /**
   * Apply documentation to file content
   */
  private applyDocumentation(
    content: string,
    changes: NonNullable<InlineDocsFileResult['changes']>,
    fileExt: string
  ): string {
    const lines = content.split('\n');

    // Sort changes by line number in reverse order (to maintain line numbers)
    const sortedChanges = [...changes].sort((a, b) => b.lineNumber - a.lineNumber);

    for (const change of sortedChanges) {
      const docLines = change.documentation.split('\n');

      // Insert documentation before the symbol
      lines.splice(change.lineNumber - 1, 0, ...docLines);
    }

    return lines.join('\n');
  }

  /**
   * Check if file type is supported
   */
  private isSupportedFileType(fileExt: string): boolean {
    return ['.ts', '.tsx', '.js', '.jsx', '.bsl'].includes(fileExt);
  }

  /**
   * Create summary of results
   */
  private createSummary(
    results: InlineDocsFileResult[],
    totalFiles: number,
    totalSymbols: number,
    totalErrors: number
  ): string {
    const summary = `
📝 Inline Documentation Generation Summary

Files processed: ${totalFiles}
Symbols documented: ${totalSymbols}
Errors: ${totalErrors}

Status: ${totalErrors === 0 ? '✅ Success' : '⚠️  Completed with errors'}

${this.dryRun ? '⚠️  DRY RUN MODE - No files were modified\n' : ''}
`.trim();

    return summary;
  }
}
