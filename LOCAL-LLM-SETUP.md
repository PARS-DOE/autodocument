# Local LLM Setup Guide for Auto-Documenter

**Version:** 1.0
**Date:** 2025-11-20
**Status:** Production Ready

## Overview

Auto-Documenter now supports **local LLM inference** using Ollama, providing:

- ✅ **Free unlimited usage** - No API costs
- ✅ **Full privacy** - Code never leaves your machine
- ✅ **Offline capability** - Works without internet
- ✅ **Fast inference** - Especially for smaller models
- ✅ **Automatic fallback** - Seamlessly switches to cloud providers if local fails

## Quick Start (5 Minutes)

### 1. Install Ollama

**Windows/macOS:**
```bash
# Download installer from https://ollama.com/download
# Run the installer and follow prompts
```

**Linux:**
```bash
curl -fsSL https://ollama.com/install.sh | sh
```

### 2. Start Ollama Server

```bash
ollama serve
```

Leave this running in a separate terminal.

### 3. Install Recommended Model

```bash
# Balanced model (recommended) - 8.5GB download
ollama pull qwen2.5-coder:14b

# OR fast alternative - 4.7GB download
ollama pull qwen2.5-coder:7b
```

### 4. Configure Auto-Documenter

```bash
# Enable provider rotation with Ollama as primary
export ENABLE_ROTATION=true
export PRIMARY_PROVIDER=ollama
export OLLAMA_MODEL=qwen2.5-coder:14b

# Windows (PowerShell):
$env:ENABLE_ROTATION="true"
$env:PRIMARY_PROVIDER="ollama"
$env:OLLAMA_MODEL="qwen2.5-coder:14b"
```

### 5. Test the Setup

```bash
npm run build
node build/test-ollama.js
```

You should see:
```
✅ Ollama server is running
✅ Model qwen2.5-coder:14b available
✅ All tests passed!
```

### 6. Generate Documentation

```bash
# Same command as before, now using local LLM!
node build/index.js /path/to/your/code
```

## Detailed Configuration

### Recommended Models by Use Case

#### 🚀 Fast & Efficient (Good for large codebases)

| Model | Size | Speed | Best For |
|-------|------|-------|----------|
| **qwen2.5-coder:7b** | 4.7GB | ~50 tok/s | Quick documentation, code reviews |
| codellama:7b | 3.8GB | ~45 tok/s | Simple documentation tasks |
| deepseek-coder:6.7b | 3.8GB | ~48 tok/s | Code explanation |

**Install:**
```bash
ollama pull qwen2.5-coder:7b
```

#### ⚖️ Balanced (Best overall choice) ⭐ RECOMMENDED

| Model | Size | Speed | Best For |
|-------|------|-------|----------|
| **qwen2.5-coder:14b** ⭐ | 8.5GB | ~30 tok/s | General documentation, code review |
| codellama:13b | 7.3GB | ~28 tok/s | Code generation |
| deepseek-coder-v2:16b | 9.0GB | ~25 tok/s | Complex code analysis |

**Install:**
```bash
ollama pull qwen2.5-coder:14b  # Default
```

#### 💎 High Quality (Best for critical docs)

| Model | Size | Speed | Best For |
|-------|------|-------|----------|
| **qwen2.5-coder:32b** | 19GB | ~15 tok/s | Critical documentation, architecture |
| codellama:34b | 19GB | ~12 tok/s | Comprehensive documentation |
| deepseek-coder:33b | 18GB | ~14 tok/s | Detailed analysis |

**Install:**
```bash
ollama pull qwen2.5-coder:32b
```

#### 🌐 General Purpose (Not code-specific)

| Model | Size | Speed | Best For |
|-------|------|-------|----------|
| llama3.2:3b | 2.0GB | ~80 tok/s | Simple summaries |
| mistral:7b | 4.1GB | ~45 tok/s | General documentation |
| phi3:3.8b | 2.3GB | ~70 tok/s | Quick docs |

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `ENABLE_ROTATION` | `false` | Enable provider rotation system |
| `PRIMARY_PROVIDER` | `openrouter` | Primary provider (`ollama`, `gemini`, `groq`) |
| `OLLAMA_MODEL` | `qwen2.5-coder:14b` | Model to use for Ollama |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | Ollama server URL |
| `OLLAMA_TIMEOUT` | `120000` | Request timeout in ms |
| `OLLAMA_AUTO_PULL` | `true` | Auto-download missing models |

### Provider Rotation Setup

Auto-Documenter can automatically fall back to cloud providers if local inference fails:

```bash
# Priority: Ollama → Gemini → Groq → OpenRouter
export ENABLE_ROTATION=true
export PRIMARY_PROVIDER=ollama
export OLLAMA_MODEL=qwen2.5-coder:14b

# Fallback providers (optional)
export GEMINI_API_KEY=your_gemini_key
export GROQ_API_KEY=your_groq_key
```

**Benefits:**
- Uses free local LLM when available
- Falls back to cloud when local fails
- Automatic model selection per task
- No manual intervention needed

## Usage Examples

### Basic Usage (Local Only)

```bash
export ENABLE_ROTATION=true
export PRIMARY_PROVIDER=ollama
export OLLAMA_MODEL=qwen2.5-coder:14b

node build/index.js /path/to/code
```

### With Auto-Pull (Downloads Model If Missing)

```bash
export ENABLE_ROTATION=true
export PRIMARY_PROVIDER=ollama
export OLLAMA_MODEL=qwen2.5-coder:14b
export OLLAMA_AUTO_PULL=true

node build/index.js /path/to/code
```

### Fast Mode (Small Model)

```bash
export ENABLE_ROTATION=true
export PRIMARY_PROVIDER=ollama
export OLLAMA_MODEL=qwen2.5-coder:7b

node build/index.js /path/to/large/codebase
```

### Quality Mode (Large Model)

```bash
export ENABLE_ROTATION=true
export PRIMARY_PROVIDER=ollama
export OLLAMA_MODEL=qwen2.5-coder:32b

node build/index.js /path/to/critical/code
```

### With Fallback to Cloud

```bash
export ENABLE_ROTATION=true
export PRIMARY_PROVIDER=ollama
export OLLAMA_MODEL=qwen2.5-coder:14b
export GEMINI_API_KEY=your_key_here

# Will use Ollama if available, Gemini as fallback
node build/index.js /path/to/code
```

## Advanced Configuration

### Custom Ollama Server

If running Ollama on a different machine or port:

```bash
export OLLAMA_BASE_URL=http://192.168.1.100:11434
export OLLAMA_MODEL=qwen2.5-coder:14b
```

### Performance Tuning

For faster inference on powerful hardware:

```bash
# Use smaller context window (faster)
export OLLAMA_MAX_TOKENS=4096

# Increase timeout for slow machines
export OLLAMA_TIMEOUT=300000  # 5 minutes
```

### Multiple Models Strategy

```bash
# Install multiple models for different tasks
ollama pull qwen2.5-coder:7b   # Fast tasks
ollama pull qwen2.5-coder:14b  # General tasks
ollama pull qwen2.5-coder:32b  # Critical tasks

# Auto-Documenter will automatically select best model per task
```

## Diagnostics

### Check Ollama Status

```bash
node build/test-ollama.js
```

Expected output:
```
=== Ollama Integration Test Suite ===

1. OLLAMA_MODELS has all categories... ✅ PASSED
2. DEFAULT_MODELS contains all task types... ✅ PASSED
...
9. printDiagnostics outputs information...
   --- Diagnostics Output ---

🔍 Ollama Diagnostics

Server URL: http://localhost:11434

✅ Status: AVAILABLE
Version: 0.1.17

Installed models (3):
   ✅ qwen2.5-coder:14b - Alibaba Qwen2.5-Coder 14B - Excellent quality, reasonable speed
   ✅ qwen2.5-coder:7b - Alibaba Qwen2.5-Coder 7B - Excellent code understanding, very fast
   • llama3.2:3b

   --- End Diagnostics ---

✅ PASSED
10. testInference works... ✅ PASSED

=== Test Summary ===
Total tests: 10
✅ Passed: 10
❌ Failed: 0

🎉 All tests passed!
```

### Manual Server Check

```bash
# Check if Ollama is running
curl http://localhost:11434/api/version

# List installed models
curl http://localhost:11434/api/tags

# Test inference
curl http://localhost:11434/api/generate -d '{
  "model": "qwen2.5-coder:14b",
  "prompt": "Explain what documentation is in one sentence.",
  "stream": false
}'
```

## Troubleshooting

### Problem: "Ollama server is not running"

**Solution:**
```bash
# Start Ollama server
ollama serve

# Or check if it's already running
ps aux | grep ollama  # Linux/macOS
tasklist | findstr ollama  # Windows
```

### Problem: "Model not found"

**Solution:**
```bash
# List installed models
ollama list

# Pull the required model
ollama pull qwen2.5-coder:14b
```

### Problem: Slow inference on laptop

**Solution:**
```bash
# Use a smaller, faster model
export OLLAMA_MODEL=qwen2.5-coder:7b

# Or use llama3.2:3b for maximum speed
export OLLAMA_MODEL=llama3.2:3b
```

### Problem: Out of memory

**Solution:**
```bash
# Close other applications
# Use smaller model
ollama pull qwen2.5-coder:7b

# Or set memory limits (if supported by Ollama)
```

### Problem: Network errors

**Solution:**
```bash
# Check server URL
export OLLAMA_BASE_URL=http://localhost:11434

# Increase timeout
export OLLAMA_TIMEOUT=300000

# Check firewall settings
```

## Performance Comparison

### Local LLM vs Cloud

| Metric | Ollama (Local) | Gemini (Cloud) |
|--------|----------------|----------------|
| **Cost** | Free | ~$0.001/1K tokens |
| **Privacy** | 100% private | Data sent to cloud |
| **Speed (small files)** | 2-5s | 3-8s |
| **Speed (large files)** | 10-30s | 5-15s |
| **Quality** | Good-Excellent | Excellent |
| **Setup** | One-time install | API key only |
| **Offline** | ✅ Yes | ❌ No |

### Model Performance (Documentation Task)

| Model | Tokens/Sec | Quality | Best For |
|-------|-----------|---------|----------|
| qwen2.5-coder:7b | ~50 | ⭐⭐⭐ | Large codebases |
| qwen2.5-coder:14b ⭐ | ~30 | ⭐⭐⭐⭐ | General use |
| qwen2.5-coder:32b | ~15 | ⭐⭐⭐⭐⭐ | Critical docs |
| Gemini Flash | ~40 | ⭐⭐⭐⭐ | Fast cloud |
| Gemini Pro | ~30 | ⭐⭐⭐⭐⭐ | Best cloud |

## Integration with Auto-Documenter

### Provider Selection Logic

```typescript
// Auto-Documenter automatically:
1. Checks if ENABLE_ROTATION=true
2. Uses PRIMARY_PROVIDER (ollama, gemini, groq)
3. Falls back to next available provider on error
4. Retries with exponential backoff
5. Records success/failure for future decisions
```

### Automatic Model Selection

```typescript
// Based on task type:
- Documentation: qwen2.5-coder:14b
- Code Review: qwen2.5-coder:14b
- Test Plans: qwen2.5-coder:14b
- Quick Analysis: qwen2.5-coder:7b
- Comprehensive: qwen2.5-coder:32b
```

## Best Practices

1. **Start with balanced model** - `qwen2.5-coder:14b` is the sweet spot
2. **Install multiple models** - Have fast (7b) and quality (32b) options
3. **Enable rotation** - Always set `ENABLE_ROTATION=true` for reliability
4. **Keep Ollama updated** - `ollama update` regularly
5. **Monitor performance** - Use `test-ollama.js` to check health
6. **Use cloud fallback** - Set `GEMINI_API_KEY` as backup

## Migration from Cloud-Only

### Before (Cloud only)

```bash
export GEMINI_API_KEY=your_key
node build/index.js /path/to/code
```

### After (Local with fallback)

```bash
# Install Ollama and model
ollama pull qwen2.5-coder:14b

# Configure
export ENABLE_ROTATION=true
export PRIMARY_PROVIDER=ollama
export OLLAMA_MODEL=qwen2.5-coder:14b
export GEMINI_API_KEY=your_key  # Fallback

# Run (now using local LLM!)
node build/index.js /path/to/code
```

**Benefits:**
- ✅ No more API costs for most operations
- ✅ Faster for small files
- ✅ Works offline
- ✅ Still has cloud fallback for reliability

## Resources

- **Ollama Documentation:** https://ollama.com/docs
- **Model Library:** https://ollama.com/library
- **Qwen2.5-Coder Info:** https://ollama.com/library/qwen2.5-coder
- **GitHub Issues:** https://github.com/ollama/ollama/issues

## Support

For issues or questions:

1. Run diagnostics: `node build/test-ollama.js`
2. Check Ollama logs: `ollama logs`
3. Verify configuration: `echo $OLLAMA_MODEL`
4. Test inference manually: `curl http://localhost:11434/api/generate ...`

---

**Version:** 1.0
**Last Updated:** 2025-11-20
**Status:** ✅ Production Ready
