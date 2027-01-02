// app.json を土台に、ビルドの種類（APP_VARIANT）ごとにアプリ名・パッケージ名・更新の取り方を変える。
// 普段使い（preview）が元のパッケージ名 com.takng.fitroutine を使い、記録もそこにある。
// 開発版は .dev を付けた別アプリにして、並べて入れられるようにする。
// APP_VARIANT は eas.json の各プロファイルの env で渡す。未指定（ローカルの expo start）は開発版扱い。
//
// 更新（EAS Update、2027-01-02）：画面や計算の変更は、ビルドし直さずに `eas update` で送る。
// 送り先のチャンネルは eas.json の各プロファイルの channel（development / preview）で分かれる。
// runtimeVersion は fingerprint：ネイティブの構成が同じ APK にだけ届く（部品を足したらビルドし直し）。
const PROJECT_ID = 'a1b46501-1834-46a6-9a39-ab57901959b5';

const VARIANTS = {
  // 開発版は、起動時に最大10秒待って新しい更新があれば、それで開く（開き直すだけで反映させるため）
  development: { name: 'FR Dev', suffix: '.dev', scheme: 'fitroutine-dev', waitMs: 10000 },
  // 普段使いは起動を待たせない。新しい更新は裏で受け取り、次に開いたときに反映される
  preview: { name: 'FitRoutine', suffix: '', scheme: 'fitroutine', waitMs: 0 },
};

module.exports = ({ config }) => {
  const key = process.env.APP_VARIANT === 'preview' ? 'preview' : 'development';
  const v = VARIANTS[key];
  return {
    ...config,
    name: v.name,
    scheme: v.scheme,
    android: { ...config.android, package: `com.takng.fitroutine${v.suffix}` },
    ios: { ...config.ios, bundleIdentifier: `com.takng.fitroutine${v.suffix}` },
    runtimeVersion: { policy: 'fingerprint' },
    updates: {
      url: `https://u.expo.dev/${PROJECT_ID}`,
      checkAutomatically: 'ON_LOAD',
      fallbackToCacheTimeout: v.waitMs,
    },
    extra: { ...config.extra, variant: key },
  };
};
