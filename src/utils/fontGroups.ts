export const fontGroups = {
  channel: 'Channel link font',
  title: 'Game title font',
  subtitle: 'Resolution / settings font',
  headings: 'Column headings font',
  gpuNames: 'GPU names font',
  legend: 'Average FPS / 1% Low FPS font',
} as const;
export type FontGroup = keyof typeof fontGroups;
