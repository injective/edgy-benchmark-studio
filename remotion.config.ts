import { Config } from '@remotion/cli/config';

// The Studio and command-line renderer share models with the compiled Node backend.
Config.overrideWebpackConfig((config) => ({
  ...config,
  resolve: {
    ...config.resolve,
    extensionAlias: { ...config.resolve?.extensionAlias, '.js': ['.js', '.ts', '.tsx'] },
  },
}));
