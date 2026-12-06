/**
 * Web Storybook: stories from the on-device one in `.rnstorybook/`, rendered
 * through react-native-web so they open in a browser and can run as tests
 * (`npm run test:stories`).
 *
 * Only stories whose imports bundle for the web are listed. Anything that
 * reaches File City (Skia, GL) or the Shiki native engine does not, and stays
 * on `npm run storybook:native`.
 */
import type { StorybookConfig } from '@storybook/react-native-web-vite';

const config: StorybookConfig = {
  stories: [
    '../src/screens/openbot/*.stories.tsx',
    '../src/components/@(FileCityLogo|Logo|DailyActivityHeatmap|HourlyActivityHeatmap).stories.tsx',
    '../src/components/Collections/*.stories.tsx',
    '../src/components/SubsystemGraph/*.stories.tsx',
    '../src/components/ActivityFeed/RepoCard.stories.tsx',
  ],
  addons: ['@storybook/addon-vitest'],
  framework: '@storybook/react-native-web-vite',
};

export default config;
