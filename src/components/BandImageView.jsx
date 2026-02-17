import React, { useRef, useEffect } from 'react';

const bandImageUrls = {
  'g': "/images/fits_g.jpeg",
  'r': "/images/fits_r.jpeg", 
  'i': "/images/fits_i.jpeg",
  'z': "/images/fits_z.jpeg",
  'y': "/images/fits_y.jpeg"
};

// Standard astronomical colors for grizy bands - kept for reference, not used for tinting the image directly anymore
const bandColors = {
  'g': [100, 255, 100],  // Green (468nm)
  'r': [255, 100, 100],  // Red (617nm) 
  'i': [255, 200, 100],  // Orange-Red (752nm)
  'z': [255, 150, 150],  // Deep Red (866nm)
  'y': [200, 100, 255]   // Near-IR Purple (962nm)
};

export default function BandImageView({ band, selectedRegion, crosshairPosition, magnifier }) {
  const canvasRef = useRef(null);
  const imageRef = useRef(null);
  const offscreenCanvasRef = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = bandImageUrls[band];
    img.onload = () => {
      imageRef.current = img;
      
      const offscreenCanvas = document.createElement('canvas');
      offscreenCanvas.width = img.width;
      offscreenCanvas.height = img.height;
      const offscreenCtx = offscreenCanvas.getContext('2d');
      
      // Draw the image in greyscale (no color tinting)
      offscreenCtx.drawImage(img, 0, 0);
      offscreenCanvasRef.current = offscreenCanvas;
      
      draw();
    };
  }, [band]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    draw();
  }, [selectedRegion, band, crosshairPosition, magnifier]);

  const getFluxAtPosition = (ctx, x, y) => {
    if (!ctx || x < 0 || y < 0 || x >= ctx.canvas.width || y >= ctx.canvas.height) {
      return 0;
    }
    const pixelData = ctx.getImageData(x, y, 1, 1).data;
    // Calculate luminance (perceived brightness) as a proxy for flux
    // Standard sRGB luminance coefficients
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
      // Map RA/Dec region to image pixel coordinates
      sx = (selectedRegion.ra_min / 360) * image.width;
      sy = ((90 - selectedRegion.dec_max) / 180) * image.height;
      sWidth = ((selectedRegion.ra_max - selectedRegion.ra_min) / 360) * image.width;
      sHeight = ((selectedRegion.dec_max - selectedRegion.dec_min) / 180) * image.height;
      
      // Prevent drawing with zero or negative width/height
      if (sWidth <= 0 || sHeight <= 0) {
        // If invalid region, draw the whole image
        sx = 0; sy = 0; sWidth = image.width; sHeight = image.height;
      }
    }
    
    // Draw the pre-tinted offscreen canvas (or a portion of it) onto the main canvas
    ctx.drawImage(offscreenCanvas, sx, sy, sWidth, sHeight, 0, 0, canvas.width, canvas.height);
    
    if (crosshairPosition) {
        // crosshairPosition (x, y) are normalized (0-1) coordinates within the current view
        const crosshairX = crosshairPosition.x * canvas.width;
        const crosshairY = crosshairPosition.y * canvas.height;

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

        // Calculate the corresponding pixel coordinate on the full original image (offscreenCanvas)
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
        const lensRadius = 75; // Size of the magnifier lens

        ctx.save(); // Save canvas state before clipping
        ctx.beginPath();
        ctx.arc(lensX, lensY, lensRadius, 0, Math.PI * 2);
        ctx.clip(); // Clip everything outside this circle

        // Calculate the source region for the magnified view on the offscreenCanvas
        // We want to zoom in on the area around the crosshair
        const sourceZoomWidth = sWidth / magnifier.zoom;
        const sourceZoomHeight = sHeight / magnifier.zoom;
        
        // Calculate top-left source coordinates for the magnified view
        // The center of the magnified source region should be at crosshair's original source position
        const magSx = sx + (crosshairPosition.x * sWidth) - (sourceZoomWidth / 2);
        const magSy = sy + (crosshairPosition.y * sHeight) - (sourceZoomHeight / 2);

        // Draw the magnified portion of the offscreen canvas into the clipped lens area
        ctx.drawImage(offscreenCanvas, 
                      magSx, magSy, sourceZoomWidth, sourceZoomHeight, // Source rectangle
                      lensX - lensRadius, lensY - lensRadius, lensRadius * 2, lensRadius * 2); // Destination rectangle
        ctx.restore(); // Restore canvas state to remove the clipping path

        // Draw a border around the magnifier lens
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
