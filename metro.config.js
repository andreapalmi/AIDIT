const path = require('path');
const {
  getDefaultConfig,
} = require('expo/metro-config');

const config =
  getDefaultConfig(
    __dirname,
  );

const expoSymbolsWeb =
  path.resolve(
    __dirname,
    'src/components/web/ExpoSymbolsWeb.tsx',
  );

config.resolver.resolveRequest =
  (
    context,
    moduleName,
    platform,
  ) => {
    /*
     * SOLO WEB.
     *
     * Su iOS/Android expo-symbols rimane
     * esattamente quello originale.
     *
     * Sul browser sostituiamo SymbolView
     * con una versione SVG: niente font,
     * quindi niente quadratini/tofu.
     */
    if (
      platform === 'web' &&
      moduleName ===
        'expo-symbols'
    ) {
      return {
        filePath:
          expoSymbolsWeb,

        type:
          'sourceFile',
      };
    }

    return context.resolveRequest(
      context,
      moduleName,
      platform,
    );
  };

module.exports =
  config;