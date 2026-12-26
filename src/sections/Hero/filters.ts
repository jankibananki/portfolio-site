export const modes = ['signal', 'crt', 'characters', 'edges', 'threshold'] as const;
export type Mode = typeof modes[number];

/** Lets the command line at the bottom of the page change the image filter. */
export const FILTER_EVENT = 'image-filter';
