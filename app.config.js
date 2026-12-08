// Config dinâmica: parte do app.json e acrescenta o AdMob, cujo App ID vem do ambiente do build
// (eas.json). Sem ele, usa o App ID de TESTE do Google (anúncios de teste, nunca cobra/paga).
const ADMOB_TEST_ANDROID_APP_ID = 'ca-app-pub-3940256099942544~3347511713';
const ADMOB_TEST_IOS_APP_ID = 'ca-app-pub-3940256099942544~1458002511';

// O SDK do AdMob traz o WorkManager, que cria o banco do Room por reflexão. Sem estas regras o R8
// apaga o construtor de WorkDatabase_Impl e o app fecha ao abrir ("Failed to create an instance
// of androidx.work.impl.WorkDatabase").
const PROGUARD_RULES = [
  '-keep class * extends androidx.room.RoomDatabase { <init>(); }',
  '-keep class androidx.work.impl.WorkDatabase_Impl { <init>(); }',
].join('\n');

module.exports = ({ config }) => ({
  ...config,
  plugins: [
    ...(config.plugins ?? []),
    [
      'react-native-google-mobile-ads',
      {
        androidAppId: process.env.ADMOB_ANDROID_APP_ID || ADMOB_TEST_ANDROID_APP_ID,
        iosAppId: process.env.ADMOB_IOS_APP_ID || ADMOB_TEST_IOS_APP_ID,
        // Não coleta nada antes do consentimento (UMP) ser resolvido.
        delayAppMeasurementInit: true,
      },
    ],
    ['expo-build-properties', { android: { extraProguardRules: PROGUARD_RULES } }],
  ],
});
