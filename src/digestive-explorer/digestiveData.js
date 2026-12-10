export {
  buildDigestiveSystemGeometries,
  decodeGeometry,
  makeCmToViewerMatrix
} from '../smart-shopper/anatomyGeometry.js';

export const MODEL_SCALE = 3.0;
export const MODEL_OFFSET = [0, 0.08, -0.14];

/**
 * 8 clean focus views: Full View + the 7 digestive organs.
 * Camera & target coordinates are in world meters matching StudioEnvironment scale.
 */
export const ORGAN_VIEWS = [
  {
    id: 'all',
    label: 'Full View',
    title: 'Full Human Digestive System',
    description: 'Drag to rotate, scroll to zoom, or click any organ button below to inspect it up close.',
    cameraPos: [0.32, 0.14, 3.52],
    target: [0.0, -0.04, 0.0]
  },
  {
    id: 'mouth',
    label: 'Mouth',
    title: 'Mouth (Oral Cavity)',
    description: 'Entry point of the digestive tract where teeth break down food and saliva moistens it.',
    cameraPos: [0.46, 1.12, 0.88],
    target: [0.0, 1.03, 0.04]
  },
  {
    id: 'esophagus',
    label: 'Esophagus',
    title: 'Esophagus (Food Pipe)',
    description: 'Muscular tube connecting the throat and mouth cleanly down into the stomach.',
    cameraPos: [0.32, 0.60, 1.32],
    target: [0.0, 0.52, -0.09]
  },
  {
    id: 'stomach',
    label: 'Stomach',
    title: 'Stomach',
    description: 'J-shaped muscular organ below the esophagus that churns and breaks down food.',
    cameraPos: [0.38, 0.06, 1.04],
    target: [0.13, -0.02, 0.05]
  },
  {
    id: 'liver',
    label: 'Liver',
    title: 'Liver',
    description: 'Largest internal gland on the upper right side that produces bile and filters nutrients.',
    cameraPos: [-0.42, 0.08, 1.12],
    target: [-0.11, 0.0, 0.04]
  },
  {
    id: 'pancreas',
    label: 'Pancreas',
    title: 'Pancreas',
    description: 'Golden gland tucked right behind the stomach that supplies key digestive enzymes.',
    cameraPos: [0.18, -0.11, 1.0],
    target: [0.03, -0.20, 0.02]
  },
  {
    id: 'smallIntestine',
    label: 'Small Intestine',
    title: 'Small Intestine',
    description: 'Long coiled tube nestled in the center where nutrients pass into the bloodstream.',
    cameraPos: [0.24, -0.42, 1.22],
    target: [0.01, -0.50, 0.04]
  },
  {
    id: 'largeIntestine',
    label: 'Large Intestine',
    title: 'Large Intestine',
    description: 'Wider outer arch framing the small intestine that absorbs water before elimination.',
    cameraPos: [0.28, -0.44, 1.52],
    target: [0.0, -0.53, 0.0]
  }
];

/**
 * 7 clean textbook callouts matching the 7 digestive organs (in model local viewer meters).
 */
export const ORGAN_CALLOUTS = [
  { id: 'mouth', label: 'Mouth', anchorLocal: [0.0, 0.322, 0.064] },
  { id: 'esophagus', label: 'Esophagus', anchorLocal: [0.002, 0.155, 0.004] },
  { id: 'liver', label: 'Liver', anchorLocal: [-0.062, -0.015, 0.068] },
  { id: 'stomach', label: 'Stomach', anchorLocal: [0.056, -0.025, 0.072] },
  { id: 'pancreas', label: 'Pancreas', anchorLocal: [0.022, -0.088, 0.052] },
  { id: 'smallIntestine', label: 'Small Intestine', anchorLocal: [0.018, -0.192, 0.080] },
  { id: 'largeIntestine', label: 'Large Intestine', anchorLocal: [-0.088, -0.205, 0.048] }
];
