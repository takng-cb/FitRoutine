// app.json を土台に、ビルドの種類（APP_VARIANT）ごとにアプリ名・パッケージ名を変える。
// preview は開発版と別アプリとして並べて入れられるよう、パッケージ名を分ける。
// APP_VARIANT は eas.json の各プロファイルの env で渡す。未指定（ローカルの expo start）は開発版扱い。
const VARIANTS = {
  development: { name: 'FR Dev', suffix: '', scheme: 'fitroutine' },
  preview: { name: 'FitRoutine', suffix: '.preview', scheme: 'fitroutine-preview' },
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
