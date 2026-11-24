import {createContext, useContext, type FC, type ReactNode} from 'react';

/**
 * Camera for flat 2D stages in the 1024×576 frame. `x`, `y` is the stage
 * point the camera looks at, `zoom` 1 shows the full frame, `roll` tilts the
 * horizon in degrees. Drive it with keyframes (motion.ts `keys`) for
 * push-ins, pans and shakes instead of scaling each layer by hand.
 */
export type CameraShot = {x: number; y: number; zoom: number; roll: number};

export const restingCamera: CameraShot = {x: 512, y: 288, zoom: 1, roll: 0};

const CameraContext = createContext<CameraShot>(restingCamera);

export type CameraRigProps = {camera: CameraShot; children: ReactNode};

/** Provides the camera to every `DepthLayer` inside one SVG stage. */
export const CameraRig: FC<CameraRigProps> = ({camera, children}) => (
	<CameraContext.Provider value={camera}>{children}</CameraContext.Provider>
);

export type DepthLayerProps = {
	/**
	 * 0 = infinitely far (sky: does not move), 1 = the subject plane (moves
	 * exactly with the camera), > 1 = foreground between camera and subject
	 * (moves and grows faster: branches, door frames, a shoulder).
	 */
	depth: number;
	children: ReactNode;
};

/** A stage layer that pans and zooms by its depth, giving parallax. */
export const DepthLayer: FC<DepthLayerProps> = ({depth, children}) => {
	const camera = useContext(CameraContext);
	const zoom = Math.max(0.05, 1 + (camera.zoom - 1) * depth);
	const fx = 512 + (camera.x - 512) * depth;
	const fy = 288 + (camera.y - 288) * depth;
	if (zoom === 1 && fx === 512 && fy === 288 && camera.roll === 0)
		return <g>{children}</g>;
	return (
		<g
			transform={`translate(512 288) rotate(${camera.roll}) scale(${zoom}) translate(${-fx} ${-fy})`}
		>
			{children}
		</g>
	);
};

/**
 * Position of a stage point on screen for a given depth: use it to keep HTML
 * labels or subtitles-safe checks attached to something inside the rig.
 */
export const projectPoint = (
	camera: CameraShot,
	depth: number,
	point: readonly [number, number],
): [number, number] => {
	const zoom = Math.max(0.05, 1 + (camera.zoom - 1) * depth);
	const fx = 512 + (camera.x - 512) * depth;
	const fy = 288 + (camera.y - 288) * depth;
	const dx = (point[0] - fx) * zoom;
	const dy = (point[1] - fy) * zoom;
	const r = (camera.roll * Math.PI) / 180;
	return [
		512 + dx * Math.cos(r) - dy * Math.sin(r),
		288 + dx * Math.sin(r) + dy * Math.cos(r),
	];
};
