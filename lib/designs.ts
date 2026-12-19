export const maxDesignImageBytes = 8 * 1024 * 1024;
export const maxDesignDimension = 2048;
export const designIdPattern = /^[a-f0-9-]{36}$/;

export type SavedDesign = {
  id: string;
  name: string;
  createdAt: string;
  bytes: number;
  width: number;
  height: number;
};

export function isSavedDesign(value: unknown): value is SavedDesign {
  if (!value || typeof value !== "object") return false;
  const design = value as Record<string, unknown>;
  return (
    typeof design.id === "string" &&
    designIdPattern.test(design.id) &&
    typeof design.name === "string" &&
    typeof design.createdAt === "string" &&
    typeof design.bytes === "number" &&
    typeof design.width === "number" &&
    typeof design.height === "number"
  );
}

export function isSavedDesignList(value: unknown): value is SavedDesign[] {
  return Array.isArray(value) && value.every(isSavedDesign);
}
