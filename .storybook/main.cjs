const path = require('path');
const webpack = require('webpack');

module.exports = {
  stories: ['../libs/documentation/**/*.stories.ts'],

  addons: ['@storybook/addon-links', path.join(__dirname, 'source-code-addon'), '@storybook/addon-docs'],

  staticDirs: [
    '../node_modules/accessible-html5-video-player/js',
    { from: '../apps/sam-design-system-site/src/assets/', to: '/assets' },
    { from: '../node_modules/@uswds/uswds/dist/fonts/', to: '/assets/uswds/fonts/' },
    { from: '../node_modules/@uswds/uswds/dist/img/', to: '/assets/uswds/img/' },
    { from: '../node_modules/@gsa-sam/sam-styles/sam-styles/packages/images/', to: '/assets/uswds/img/' },
  ],

  framework: {
    name: '@storybook/angular',
    options: {},
  },

  webpackFinal: async (config) => {
    config.plugins.push(
      new webpack.DefinePlugin({
        // PRs omit generated examples; StackBlitz always uses published master.
        __STACKBLITZ_MASTER_BASE__: JSON.stringify(
          process.env.GH_PAGES && (process.env.pr || process.env.PR) ? '/sam-design-system/' : '',
        ),
      }),
    );
    if (process.env.GH_PAGES) {
      const prNumber = process.env.pr || process.env.PR;
      const assetsPath = prNumber
        ? `/sam-design-system/pr-preview/pr-${prNumber}/assets/`
        : `/sam-design-system/assets/`;
      config.module.rules.push({
        test: /.scss$/,
        loader: 'string-replace-loader',
        options: {
          search: /\/assets\//g,
          replace: assetsPath,
        },
      });
    }
    return config;
  },
};
