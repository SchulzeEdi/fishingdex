// Config dinâmica: parte do app.json e acrescenta o AdMob, cujo App ID vem do ambiente do build
// (eas.json). Sem ele, usa o App ID de TESTE do Google (anúncios de teste, nunca cobra/paga).
const ADMOB_TEST_ANDROID_APP_ID = 'ca-app-pub-3940256099942544~3347511713';

module.exports = ({ config }) => ({
  ...config,
  plugins: [
    ...(config.plugins ?? []),
    [
      'react-native-google-mobile-ads',
      {
        androidAppId: process.env.ADMOB_ANDROID_APP_ID || ADMOB_TEST_ANDROID_APP_ID,
        // Não coleta nada antes do consentimento (UMP) ser resolvido.
        delayAppMeasurementInit: true,
      },
    ],
  ],
});
