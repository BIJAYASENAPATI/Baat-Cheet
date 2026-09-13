export const normalizeWhiteboardOperation = (operation) => {
    if (!operation) {
        return null;
    }

    return {
        chat_id: operation.chat_id,
        userId: operation.userId ?? null,
        ts: operation.ts ?? null,
        strokeId: operation.strokeId ?? null,
        type: operation.type,
        x1: Number(operation.x1),
        y1: Number(operation.y1),
        x2: operation.x2 == null ? null : Number(operation.x2),
        y2: operation.y2 == null ? null : Number(operation.y2),
        text: operation.text ?? null,
        color: operation.color ?? "#111827",
        width: Number.isFinite(Number(operation.width))
            ? Number(operation.width)
            : 3,
        opacity: Number.isFinite(Number(operation.opacity))
            ? Number(operation.opacity)
            : 1,
    };
};

export const toNormalizedCoords = (pxX, pxY, canvasWidth, canvasHeight) => {
    if (!canvasWidth || !canvasHeight) {
        return { x: 0, y: 0 };
    }
    return {
        x: pxX / canvasWidth,
        y: pxY / canvasHeight,
    };
};

export const fromNormalizedCoords = (normX, normY, canvasWidth, canvasHeight) => {
    return {
        x: normX * canvasWidth,
        y: normY * canvasHeight,
    };
};
