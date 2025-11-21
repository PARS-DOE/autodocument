import { OpenAI } from 'openai';
import { getConfig } from '../config.js';
import { ProviderRotationManager, createDefaultRotationManager } from '../providers/provider-rotation.js';

/**
 * Response from the LLM after generating documentation
 */
export interface DocumentationResponse {
  content: string;
  successful: boolean;
  error?: string;
}

/**
 * Client for communicating with AI providers using OpenAI SDK
 * Supports multiple providers: OpenRouter, Gemini, Groq, Ollama
 */
export class OpenRouterClient {
  private client: OpenAI;
  private config = getConfig();
  private rotationManager?: ProviderRotationManager;
  private useRotation: boolean;

  /**
   * Creates a new AI client with optional provider rotation
   * @param apiKey API key (overrides config and environment)
   * @param model LLM model to use (overrides config)
   * @param useRotation Enable provider rotation (default: true if ENABLE_ROTATION env is set)
   */
  constructor(apiKey?: string, model?: string, useRotation?: boolean) {
    this.useRotation = useRotation ?? (process.env.ENABLE_ROTATION === 'true');

    if (this.useRotation) {
      // Use rotation manager for automatic fallback
      this.rotationManager = createDefaultRotationManager();

      // Override with provided keys if available
      if (apiKey) {
        const provider = process.env.PRIMARY_PROVIDER || 'gemini';
        this.rotationManager.setApiKey(provider as any, apiKey);
      }
      if (model) {
        const provider = process.env.PRIMARY_PROVIDER || 'gemini';
        this.rotationManager.setModel(provider as any, model);
      }

      this.client = this.rotationManager.createClient();
    } else {
      // Legacy mode: use OpenRouter only
      if (apiKey) {
        this.config.openRouter.apiKey = apiKey;
      }

      if (model) {
        this.config.openRouter.model = model;
      }

      // Validate API key
      if (!this.config.openRouter.apiKey) {
        throw new Error(
          'OpenRouter API key is required. Set OPENROUTER_API_KEY environment variable or pass it to the constructor. ' +
          'Or enable rotation mode with ENABLE_ROTATION=true to use free providers.'
        );
      }

      // Initialize OpenAI client with OpenRouter base URL
      this.client = new OpenAI({
        apiKey: this.config.openRouter.apiKey,
        baseURL: this.config.openRouter.baseUrl,
        defaultHeaders: {
          'HTTP-Referer': 'https://github.com/PARS-DOE/autodocument',
        },
      });
    }
  }
  
  /**
   * Generate content with a custom system prompt
   * @param files Array of file content objects with path and content
   * @param systemPrompt Custom system prompt to use
   * @param existingContent Optional existing content to update
   * @param isTopLevel Whether this is the top level of the directory structure
   * @param childrenContent Optional content from child directories
   */
  async generateWithCustomPrompt(
    files: Array<{ path: string; content: string }>,
    systemPrompt: string,
    existingContent?: string,
    isTopLevel: boolean = false,
    childrenContent?: Array<{ path: string; content: string }>
  ): Promise<DocumentationResponse> {
    try {
      // Prepare file contents for the prompt
      const fileContents = files.map(file =>
        `File: ${file.path}\n\`\`\`\n${file.content}\n\`\`\``
      ).join('\n\n');

      // Prepare children content if available
      const childrenDocsContent = childrenContent ?
        childrenContent.map(doc =>
          `Sub-directory Content: ${doc.path}\n\`\`\`markdown\n${doc.content}\n\`\`\``
        ).join('\n\n') : '';

      // Prepare user message based on the inputs

      // Prepare user message
      let userMessage;
      
      if (files.length === 0 && childrenContent && childrenContent.length > 0) {
        userMessage = "Generate content that synthesizes and summarizes information from the following subdirectory files. This directory contains no code files itself, but needs content that aggregates information from its subdirectories:";
      } else {
        userMessage = "Generate comprehensive but concise content for the following code files:";
        
        if (fileContents) {
          userMessage += `\n\n${fileContents}`;
        }
      }
      
      if (childrenDocsContent) {
        userMessage += `\n\nAdditionally, incorporate information from these subdirectory files:\n\n${childrenDocsContent}`;
      }
      
      if (existingContent) {
        userMessage += `\n\nExisting content for reference:\n\`\`\`markdown\n${existingContent}\n\`\`\``;
      }
      userMessage += "\n\nThe output should be in Markdown format with appropriate headings and explanations. DO NOT INCLUDE CODE SAMPLES OR CODE BLOCKS.";

      // Determine model to use
      const modelToUse = this.rotationManager?.getCurrentModel() || this.config.openRouter.model;

      // Check limits before making request
      if (this.rotationManager) {
        const warning = this.rotationManager.checkLimits();
        if (warning) {
          console.warn(warning);
        }
      }

      // Make request to AI provider
      const completion = await this.client.chat.completions.create({
        model: modelToUse,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage }
        ],
        temperature: this.config.openRouter.temperature,
        max_tokens: this.config.openRouter.maxTokens,
      });

      // Extract generated documentation
      const choice = completion.choices?.[0];
      const generatedContent = choice?.message?.content || '';

      // Track usage if rotation is enabled
      if (this.rotationManager) {
        const inputTokens = completion.usage?.prompt_tokens || 0;
        const outputTokens = completion.usage?.completion_tokens || 0;
        this.rotationManager.recordSuccess(inputTokens, outputTokens);
      }

      return {
        content: generatedContent,
        successful: true
      };
    } catch (error: any) {
      console.error('Error generating documentation:', error.message);

      // Track error if rotation is enabled
      if (this.rotationManager) {
        this.rotationManager.recordError(error.message);
      }

      return {
        content: '',
        successful: false,
        error: error.message
      };
    }
  }
  
  /**
   * Generate documentation for a collection of files (for backward compatibility)
   * @param files Array of file content objects with path and content
   * @param existingDocumentation Optional existing documentation to update
   * @param isTopLevel Whether this is the top level of the directory structure
   * @param childrenDocs Optional documentation from child directories
   */
  async generateDocumentation(
    files: Array<{ path: string; content: string }>,
    existingDocumentation?: string,
    isTopLevel: boolean = false,
    childrenDocs?: Array<{ path: string; content: string }>
  ): Promise<DocumentationResponse> {
    // Determine prompt based on level
    let systemPrompt: string;
    
    if (isTopLevel) {
      systemPrompt = `You are a technical documentation expert. Create a high-level markdown documentation file that explains the functionality and architecture of a code project. This is the TOP-LEVEL directory, so provide a comprehensive overview of the entire project structure. DO NOT INCLUDE CODE SAMPLES. Keep your response concise and focused on explaining what each file does and how components relate.`;
    } else if (childrenDocs && childrenDocs.length > 0) {
      systemPrompt = `You are a technical documentation expert. Create a markdown documentation file that explains the functionality of the code files in this directory. Include a section that integrates information from subdirectory documentation to show how components relate. DO NOT INCLUDE CODE SAMPLES. Simply explain what each file in the directory does and recap key information from subdirectories.`;
    } else {
      systemPrompt = `You are a technical documentation expert. Create a concise markdown documentation file that explains the functionality of the code files in this directory. Focus on what the code does, key functions, and how the files are related. DO NOT INCLUDE CODE SAMPLES. Keep your response brief and clear.`;
    }

    // Add instruction about existing documentation
    if (existingDocumentation) {
      systemPrompt += ` There is existing documentation that may need updating. Review it and incorporate any still-relevant information, but update as needed to match the current code.`;
    }

    // Use the new method with the constructed prompt
    return this.generateWithCustomPrompt(
      files,
      systemPrompt,
      existingDocumentation,
      isTopLevel,
      childrenDocs
    );
  }

  /**
   * Print provider usage statistics (if rotation is enabled)
   */
  printUsageStats(): void {
    if (this.rotationManager) {
      this.rotationManager.printUsageStats();
    } else {
      console.error('Provider rotation is disabled. Enable with ENABLE_ROTATION=true');
    }
  }

  /**
   * Get current provider name (if rotation is enabled)
   */
  getCurrentProvider(): string | undefined {
    return this.rotationManager?.getCurrentProvider();
  }

  /**
   * Get current model name
   */
  getCurrentModel(): string {
    return this.rotationManager?.getCurrentModel() || this.config.openRouter.model;
  }
}