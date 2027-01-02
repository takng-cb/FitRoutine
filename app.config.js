// app.json を土台に、ビルドの種類（APP_VARIANT）ごとにアプリ名・パッケージ名を変える。
// 普段使い（preview）が元のパッケージ名 com.takng.fitroutine を使い、記録もそこにある。
// 開発版は .dev を付けた別アプリにして、並べて入れられるようにする。
// APP_VARIANT は eas.json の各プロファイルの env で渡す。未指定（ローカルの expo start）は開発版扱い。
const VARIANTS = {
  development: { name: 'FR Dev', suffix: '.dev', scheme: 'fitroutine-dev' },
  preview: { name: 'FitRoutine', suffix: '', scheme: 'fitroutine' },
};

module.exports = ({ config }) => {
  const v = VARIANTS[process.env.APP_VARIANT] ?? VARIANTS.development;
  return {
    ...config,
    name: v.name,
    scheme: v.scheme,
    android: { ...config.android, package: `com.takng.fitroutine${v.suffix}` },
    ios: { ...config.ios, bundleIdentifier: `com.takng.fitroutine${v.suffix}` },
  };
};
