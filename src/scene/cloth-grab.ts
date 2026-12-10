/** Settings of the viewport tool that shapes a frozen cloth by hand. */
export interface ClothGrabSettings {
  /** Size of the held patch, measured on the flat cloth. */
  radiusM: number;
}

export const CLOTH_GRAB_RADIUS_RANGE = { min: 0.01, max: 0.12, step: 0.01 } as const;

export const DEFAULT_CLOTH_GRAB_SETTINGS: ClothGrabSettings = { radiusM: 0.03 };
