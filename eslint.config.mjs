import js from '@eslint/js';
import nextVitals from 'eslint-config-next/core-web-vitals';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import tseslint from 'typescript-eslint';

const config = [
  {
    ignores: ['.next', 'dist', 'coverage', 'playwright-report', 'test-results', 'design', 'next-env.d.ts', 'supabase/.temp', 'supabase/.branches',
      // Deno: інше середовище; поведінку перевіряють тести бази (account.test.ts).
      'supabase/functions', 'src/types/database.generated.ts'],
  },
  js.configs.recommended,
  { files: ['scripts/**/*.mjs'], languageOptions: { globals: { console: 'readonly', URL: 'readonly', process: 'readonly' } } },
  // Містить react, react-hooks і базовий jsx-a11y; нижче вмикаємо повний набір правил доступності.
  ...nextVitals,
  { files: ['src/**/*.{ts,tsx}'], rules: { ...jsxA11y.flatConfigs.recommended.rules, '@next/next/no-img-element': 'off' } },
  ...tseslint.configs.recommendedTypeChecked.map((entry) => ({ ...entry, files: ['**/*.{ts,tsx}'] })),
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      parserOptions: { project: ['./tsconfig.json', './tsconfig.node.json'], tsconfigRootDir: import.meta.dirname },
    },
  },
];

export default config;
