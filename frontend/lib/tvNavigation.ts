export type TvDirection = "up" | "down" | "left" | "right";

export type FocusRect = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

export type TvArrowKeyContext = {
  key: string;
  defaultPrevented?: boolean;
  isComposing?: boolean;
  targetTagName?: string;
  targetIsContentEditable?: boolean;
  targetDisabled?: boolean;
  targetIsNativeMediaControl?: boolean;
};

const ARROW_KEYS = new Set([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
]);
const TEXT_ENTRY_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);

export function shouldActivateTvCard(key: string, enabled: boolean): boolean {
  return enabled && (key === "Enter" || key === " ");
}

export function shouldHandleTvRemoteKey(
  rootVisible: boolean,
  targetInRoot: boolean,
  modalVisible: boolean,
): boolean {
  return rootVisible && (targetInRoot || modalVisible);
}

export function shouldIgnoreTvArrowKey({
  key,
  defaultPrevented = false,
  isComposing = false,
  targetTagName = "",
  targetIsContentEditable = false,
  targetDisabled = false,
  targetIsNativeMediaControl = false,
}: TvArrowKeyContext): boolean {
  return (
    !ARROW_KEYS.has(key) ||
    defaultPrevented ||
    isComposing ||
    TEXT_ENTRY_TAGS.has(targetTagName.toUpperCase()) ||
    targetIsContentEditable ||
    targetDisabled ||
    targetIsNativeMediaControl
  );
}

export function findNextTvFocusTarget(
  current: FocusRect,
  candidates: readonly FocusRect[],
  direction: TvDirection,
): number | null {
  const currentX = (current.left + current.right) / 2;
  const currentY = (current.top + current.bottom) / 2;
  let nearestIndex: number | null = null;
  let nearestDistance = Number.POSITIVE_INFINITY;

  candidates.forEach((candidate, index) => {
    const candidateX = (candidate.left + candidate.right) / 2;
    const candidateY = (candidate.top + candidate.bottom) / 2;
    const isInDirection =
      direction === "up"
        ? candidateY < currentY
        : direction === "down"
          ? candidateY > currentY
          : direction === "left"
            ? candidateX < currentX
            : candidateX > currentX;

    if (!isInDirection) return;

    const distance = Math.hypot(candidateX - currentX, candidateY - currentY);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestIndex = index;
    }
  });

  return nearestIndex;
}
