/**
 * Image framing & positioning helper utilities
 * Solves images getting cropped awkwardly or overflowing their containers.
 */

export type ImageFitMode = 'cover' | 'contain';
export type ImagePositionMode = 'center' | 'top' | 'bottom';

export interface ImageStyleOptions {
  fit?: ImageFitMode;
  position?: ImagePositionMode;
  defaultFit?: ImageFitMode;
  defaultPosition?: ImagePositionMode;
}

export function getImageFitClasses(options?: ImageStyleOptions): {
  fitClass: string;
  positionClass: string;
  combinedClass: string;
} {
  const fit = options?.fit || options?.defaultFit || 'cover';
  const position = options?.position || options?.defaultPosition || 'top';

  const fitClass = fit === 'contain' ? 'object-contain' : 'object-cover';
  const positionClass =
    position === 'top'
      ? 'object-top'
      : position === 'bottom'
      ? 'object-bottom'
      : 'object-center';

  return {
    fitClass,
    positionClass,
    combinedClass: `${fitClass} ${positionClass}`
  };
}
