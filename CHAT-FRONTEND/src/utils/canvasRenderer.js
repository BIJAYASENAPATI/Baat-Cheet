import { fromNormalizedCoords } from "./whiteboard";

export const renderOperation = (
    ctx,
    operation,
    canvasWidth,
    canvasHeight,
    zoom = 1,
    panX = 0,
    panY = 0
) => {
    if (!ctx || !operation || !canvasWidth || !canvasHeight) {
        return;
    }

    ctx.save();

    if (zoom !== 1 || panX !== 0 || panY !== 0) {
        const centerX = canvasWidth / 2;
        const centerY = canvasHeight / 2;
        ctx.translate(centerX + panX, centerY + panY);
        ctx.scale(zoom, zoom);
        ctx.translate(-centerX, -centerY);
    }

    const { x: x1, y: y1 } = fromNormalizedCoords(
        operation.x1,
        operation.y1,
        canvasWidth,
        canvasHeight
    );

    let x2 = x1;
    let y2 = y1;
    if (operation.x2 != null && operation.y2 != null) {
        const pt2 = fromNormalizedCoords(
            operation.x2,
            operation.y2,
            canvasWidth,
            canvasHeight
        );
        x2 = pt2.x;
        y2 = pt2.y;
    }

    const color = operation.color || "#111827";
    const width = Number.isFinite(Number(operation.width))
        ? Number(operation.width)
        : 3;
    const opacity = Number.isFinite(Number(operation.opacity))
        ? Number(operation.opacity)
        : 1;

    ctx.globalAlpha = opacity;
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    switch (operation.type) {
        case "DRAW": {
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
            break;
        }

        case "ERASE": {
            ctx.globalCompositeOperation = "destination-out";
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
            break;
        }

        case "LINE": {
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
            break;
        }

        case "RECTANGLE": {
            ctx.beginPath();
            const rectX = Math.min(x1, x2);
            const rectY = Math.min(y1, y2);
            const rectW = Math.abs(x2 - x1);
            const rectH = Math.abs(y2 - y1);
            ctx.strokeRect(rectX, rectY, rectW, rectH);
            break;
        }

        case "CIRCLE": {
            ctx.beginPath();
            const radiusX = Math.abs(x2 - x1) / 2;
            const radiusY = Math.abs(y2 - y1) / 2;
            const centerX = Math.min(x1, x2) + radiusX;
            const centerY = Math.min(y1, y2) + radiusY;
            ctx.ellipse(
                centerX,
                centerY,
                Math.max(radiusX, 0.1),
                Math.max(radiusY, 0.1),
                0,
                0,
                2 * Math.PI
            );
            ctx.stroke();
            break;
        }

        case "ARROW": {
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();

            // Draw arrowhead at (x2, y2)
            const angle = Math.atan2(y2 - y1, x2 - x1);
            const headLength = Math.max(12, width * 3);

            ctx.beginPath();
            ctx.moveTo(x2, y2);
            ctx.lineTo(
                x2 - headLength * Math.cos(angle - Math.PI / 6),
                y2 - headLength * Math.sin(angle - Math.PI / 6)
            );
            ctx.lineTo(
                x2 - headLength * Math.cos(angle + Math.PI / 6),
                y2 - headLength * Math.sin(angle + Math.PI / 6)
            );
            ctx.closePath();
            ctx.fill();
            break;
        }

        case "TEXT": {
            if (operation.text) {
                const fontSize = Math.max(16, width * 4);
                ctx.font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`;
                ctx.textBaseline = "top";
                ctx.fillText(operation.text, x1, y1);
            }
            break;
        }

        default:
            break;
    }

    ctx.restore();
};

export const renderOperationsHistory = (
    ctx,
    operations,
    canvasWidth,
    canvasHeight,
    zoom = 1,
    panX = 0,
    panY = 0
) => {
    if (!ctx || !canvasWidth || !canvasHeight) {
        return;
    }

    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    if (!Array.isArray(operations)) {
        return;
    }

    ctx.save();
    if (zoom !== 1 || panX !== 0 || panY !== 0) {
        const centerX = canvasWidth / 2;
        const centerY = canvasHeight / 2;
        ctx.translate(centerX + panX, centerY + panY);
        ctx.scale(zoom, zoom);
        ctx.translate(-centerX, -centerY);
    }

    operations.forEach((op) => {
        // Pass zoom = 1, panX = 0, panY = 0 inside because outer ctx is already transformed
        renderOperation(ctx, op, canvasWidth, canvasHeight, 1, 0, 0);
    });

    ctx.restore();
};
