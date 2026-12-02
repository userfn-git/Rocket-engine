import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*', 'database/**/*', 'src-tauri/**/*', 'src/src-tauri/**/*'],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
