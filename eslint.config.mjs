import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: ['**/dist/**', '**/node_modules/**', '**/playwright-report/**', '**/test-results/**']
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx,js,mjs}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@google/generative-ai', '@google/genai', 'openai', '@anthropic-ai/*'],
              message: 'R-011: Direct model-provider SDKs are forbidden. Use Firebase AI Logic via apps/web/src/services/aiService.ts.'
            }
          ],
          paths: [
            {
              name: 'firebase/ai',
              message: 'R-011: firebase/ai may only be imported inside apps/web/src/services/aiService.ts.'
            },
            {
              name: '@firebase/ai',
              message: 'R-011: @firebase/ai may only be imported inside apps/web/src/services/aiService.ts.'
            }
          ]
        }
      ]
    }
  },
  {
    files: ['apps/web/src/services/aiService.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@google/generative-ai', '@google/genai', 'openai', '@anthropic-ai/*'],
              message: 'R-011: Direct model-provider SDKs are forbidden even in aiService.ts.'
            }
          ]
        }
      ]
    }
  }
);
