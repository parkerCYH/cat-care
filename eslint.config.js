import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

const CHINESE = /[\p{Script=Han}\u3000-\u303f\uff01\uff08\uff09\uff0c\uff1a\uff1b\uff1f]/u;

const noChineseOutsideDictionary = {
  meta: {
    type: 'problem',
    schema: [{ type: 'array', items: { type: 'string' } }],
    messages: { chinese: '中文文字要放進 src/i18n/messages/ 字典' },
  },
  create(context) {
    const allowed = new Set(context.options[0]);
    const check = (node, text) => {
      if (CHINESE.test(text) && !allowed.has(text)) context.report({ node, messageId: 'chinese' });
    };
    return {
      Literal: (node) => {
        if (typeof node.value === 'string') check(node, node.value);
      },
      TemplateElement: (node) => check(node, node.value.raw),
      JSXText: (node) => check(node, node.value),
    };
  },
};

const local = { rules: { 'no-chinese-outside-dictionary': noChineseOutsideDictionary } };

export default tseslint.config(
  { ignores: ['dist', 'dist-e2e', 'test-results', 'playwright-report', 'dev-dist', 'src/api/generated', 'src/api/generated-zod'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    },
  },
  {
    files: ['**/*.{ts,tsx}'],
    ignores: ['src/hooks/useMountEffect.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'react', importNames: ['useEffect', 'useLayoutEffect'], message: 'useMountEffect 或其他寫法取代 useEffect' },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: "MemberExpression[object.name='React'][property.name=/^(useEffect|useLayoutEffect)$/]",
          message: 'useMountEffect 或其他寫法取代 useEffect',
        },
      ],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/i18n/messages/**', 'src/**/*.test.{ts,tsx}'],
    plugins: { local },
    rules: { 'local/no-chinese-outside-dictionary': 'error' },
  },
  {
    files: ['src/components/SettingsDialog.tsx', 'src/components/LanguageToggle.tsx'],
    rules: { 'local/no-chinese-outside-dictionary': ['error', ['中文']] },
  },
);
