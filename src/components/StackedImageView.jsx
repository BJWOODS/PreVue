import React, { useRef, useEffect } from 'react';

const stackedImageUrl = "/images/stacked_image_region.jpeg";

export default function StackedImageView({ selectedRegion, crosshairPosition, magnifier }) {
  const canvasRef = useRef(null);
  const imageRef = useRef(null);
  const offscreenCanvasRef = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = stackedImageUrl;
    img.onload = () => {
      imageRef.current = img;
      // Create and draw to offscreen canvas once
      const offscreenCanvas = document.createElement('canvas');
      offscreenCanvas.width = img.width;
      offscreenCanvas.height = img.height;
      const offscreenCtx = offscreenCanvas.getContext('2d');
      offscreenCtx.drawImage(img, 0, 0);
      offscreenCanvasRef.current = offscreenCanvas;
      draw();
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    draw();
  }, [selectedRegion, crosshairPosition, magnifier]);

  const getFluxAtPosition = (ctx, x, y) => {
    if (!ctx || x < 0 || y < 0 || x >= ctx.canvas.width || y >= ctx.canvas.height) {
      return 0;
    }
    const pixelData = ctx.getImageData(x, y, 1, 1).data;
    // Simple grayscale brightness calculation
    return (0.299 * pixelData[0] + 0.587 * pixelData[1] + 0.114 * pixelData[2]).toFixed(2);
  };

  const draw = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    const image = imageRef.current;
    const offscreenCanvas = offscreenCanvasRef.current;

    if (!ctx || !canvas || !image || !offscreenCanvas) return;

    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;

    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    let sx = 0, sy = 0, sWidth = image.width, sHeight = image.height;

    if (selectedRegion) {
      sx = (selectedRegion.ra_min / 360) * image.width;
      sy = ((90 - selectedRegion.dec_max) / 180) * image.height;
      sWidth = ((selectedRegion.ra_max - selectedRegion.ra_min) / 360) * image.width;
      sHeight = ((selectedRegion.dec_max - selectedRegion.dec_min) / 180) * image.height;
      if (sWidth <= 0 || sHeight <= 0) return;
    }
    
    ctx.drawImage(offscreenCanvas, sx, sy, sWidth, sHeight, 0, 0, canvas.width, canvas.height);
    
    if (crosshairPosition) {
        const crosshairX = crosshairPosition.x * canvas.width;
        const crosshairY = crosshairPosition.y * canvas.height;

        // Draw crosshair
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(0, crosshairY);
        ctx.lineTo(canvas.width, crosshairY);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(crosshairX, 0);
        ctx.lineTo(crosshairX, canvas.height);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(255, 100, 255, 0.8)';
        ctx.beginPath();
        ctx.arc(crosshairX, crosshairY, 4, 0, 2 * Math.PI);
        ctx.fill();

        // Calculate and draw flux
        const sourcePixelX = Math.floor(sx + crosshairPosition.x * sWidth);
        const sourcePixelY = Math.floor(sy + crosshairPosition.y * sHeight);
        const flux = getFluxAtPosition(offscreenCanvas.getContext('2d'), sourcePixelX, sourcePixelY);
        ctx.fillStyle = "white";
        ctx.font = "11px sans-serif";
        ctx.fillText(`Flux: ${flux}`, crosshairX + 10, crosshairY - 10);
    }

    if (magnifier && magnifier.active && crosshairPosition) {
        const lensX = crosshairPosition.x * canvas.width;
        const lensY = crosshairPosition.y * canvas.height;
        const lensRadius = 75;

        ctx.save();
        ctx.beginPath();
        ctx.arc(lensX, lensY, lensRadius, 0, Math.PI * 2);
        ctx.clip();
        
        const sourceZoomWidth = sWidth / magnifier.zoom;
        const sourceZoomHeight = sHeight / magnifier.zoom;
        const magSx = sx + (crosshairPosition.x * sWidth) - (sourceZoomWidth / 2);
        const magSy = sy + (crosshairPosition.y * sHeight) - (sourceZoomHeight / 2);

        ctx.drawImage(offscreenCanvas, magSx, magSy, sourceZoomWidth, sourceZoomHeight, lensX - lensRadius, lensY - lensRadius, lensRadius * 2, lensRadius * 2);
        ctx.restore();

        ctx.strokeStyle = '#fef08a'; // Pastel yellow color
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(lensX, lensY, lensRadius, 0, Math.PI * 2);
        ctx.stroke();
    }
  };

  return (
    <div className="w-full h-full bg-black">
      <canvas ref={canvasRef} className="w-full h-full" />
    </div>
  );
}
