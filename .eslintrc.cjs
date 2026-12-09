// ESLint — gates da constitution + fronteiras do Feature-Sliced Design.
// Regra FSD: uma camada só importa de camadas ABAIXO (via alias @/<camada>).
// Ordem (alta -> baixa): app-init > views > widgets > features > entities > shared.

// BUG-001: o Alert do React Native não abre nada no site (react-native-web) e o erro some sem aviso.
// Avisos e confirmações passam por @/shared/device (showAlert / confirmAction), que tratam o web.
const NO_RN_ALERT = {
  name: 'react-native',
  importNames: ['Alert'],
  message: 'O Alert do React Native não abre nada no site. Use showAlert/confirmAction de @/shared/device.',
};

/** Bloqueia imports de camadas iguais/acima para a camada informada (e o Alert do RN, salvo em shared/device). */
const forbid = (layers, { allowAlert = false } = {}) => ({
  'no-restricted-imports': [
    'error',
    {
      paths: allowAlert ? [] : [NO_RN_ALERT],
      patterns: layers.map((l) => ({
        group: [`@/${l}`, `@/${l}/*`],
        message: `Violação FSD: esta camada não pode importar de "${l}" (só de camadas abaixo, via index.ts da slice).`,
      })),
    },
  ],
});

module.exports = {
  root: true,
  extends: ['expo', 'prettier'],
  ignorePatterns: [
    'node_modules/',
    'dist/',
    '.expo/',
    'coverage/',
    'docs/design/prototype/**',
    'scripts/**',
    // Edge Functions do Supabase rodam em Deno (imports npm: e global Deno).
    'supabase/functions/*/index.ts',
    'supabase/functions/_shared/admin.ts',
  ],
  overrides: [
    { files: ['src/shared/**/*.{ts,tsx}'], rules: forbid(['app-init', 'views', 'widgets', 'features', 'entities']) },
    {
      files: ['src/shared/device/**/*.{ts,tsx}'],
      rules: forbid(['app-init', 'views', 'widgets', 'features', 'entities'], { allowAlert: true }),
    },
    { files: ['src/entities/**/*.{ts,tsx}'], rules: forbid(['app-init', 'views', 'widgets', 'features']) },
    { files: ['src/features/**/*.{ts,tsx}'], rules: forbid(['app-init', 'views', 'widgets']) },
    { files: ['src/widgets/**/*.{ts,tsx}'], rules: forbid(['app-init', 'views']) },
    { files: ['src/views/**/*.{ts,tsx}'], rules: forbid(['app-init']) },
    { files: ['src/app-init/**/*.{ts,tsx}', 'app/**/*.{ts,tsx}'], rules: forbid([]) },
  ],
};
