import React, { useState, useEffect, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Film, Loader } from "lucide-react";

const blinkImageSources = [
  { name: 'Pan-STARRS Survey', url: "/images/navigator_map_new.png" },
  { name: 'g-band', url: "/images/fits_g.jpeg" },
  { name: 'r-band', url: "/images/fits_r.jpeg" },
  { name: 'i-band', url: "/images/fits_i.jpeg" },
  { name: 'z-band', url: "/images/fits_z.jpeg" },
  { name: 'y-band', url: "/images/fits_y.jpeg" }
];

export default function SkyMap({ 
  onRegionSelect, 
  onCursorMove,
  selectedRegion,
  cursorPosition 
}) {
  const canvasRef = useRef(null);
  const imageRef = useRef(null); // This will hold the default image (first of blinkImageSources)
  const [isDrawing, setIsDrawing] = useState(false);
  const [startPoint, setStartPoint] = useState(null);
  const [currentBox, setCurrentBox] = useState(null);
  
  // State for blink comparator
  const [preloadedImages, setPreloadedImages] = useState([]);
  const [imagesLoaded, setImagesLoaded] = useState(false);
  const [isBlinking, setIsBlinking] = useState(false);
  const [blinkIndex, setBlinkIndex] = useState(0);

  // Preload all images for smooth animation
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const images = [];
    let loadedCount = 0;
    
    blinkImageSources.forEach((source, index) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = source.url;
      images[index] = img;
      
      img.onload = () => {
        loadedCount++;
        if (loadedCount === blinkImageSources.length) {
          setPreloadedImages(images);
          imageRef.current = images[0]; // Set default image to the first loaded one
          setImagesLoaded(true);
        }
      };
      
      img.onerror = (error) => {
        console.error(`Failed to load image: ${source.url}`, error);
        // Create a fallback canvas for broken images
        const fallbackCanvas = document.createElement('canvas');
        fallbackCanvas.width = 800; // Arbitrary size, can be scaled by drawImage
        fallbackCanvas.height = 600; // Arbitrary size
        const ctx = fallbackCanvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#1f2937'; // Tailwind gray-800
          ctx.fillRect(0, 0, fallbackCanvas.width, fallbackCanvas.height);
          ctx.fillStyle = '#9ca3af'; // Tailwind gray-400
          ctx.font = '16px Arial';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`Failed to load: ${source.name}`, fallbackCanvas.width/2, fallbackCanvas.height/2);
        }
        
        images[index] = fallbackCanvas;
        loadedCount++;
        
        if (loadedCount === blinkImageSources.length) {
          setPreloadedImages(images);
          imageRef.current = images[0];
          setImagesLoaded(true);
        }
      };
    });
  }, []);

  // Animation loop for blinking
  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (isBlinking && imagesLoaded) {
      const interval = setInterval(() => {
        setBlinkIndex(prevIndex => (prevIndex + 1) % preloadedImages.length);
      }, 500); // Change frame every 500ms
      return () => clearInterval(interval);
    } else if (!isBlinking) {
      // When blinking stops, reset to the first image
      setBlinkIndex(0); 
    }
  }, [isBlinking, imagesLoaded, preloadedImages.length]);

  const coordsToPixel = useCallback((ra, dec) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    
    // Scale RA (0-360) to canvas width
    const x = (ra / 360) * canvas.width;
    // Scale DEC (-90 to 90) to canvas height. Invert Y for screen coordinates (0 at top)
    const y = ((90 - dec) / 180) * canvas.height;
    return { x, y };
  }, []);

  const pixelToCoords = useCallback((x, y) => {
    const canvas = canvasRef.current;
    if (!canvas) return { ra: 0, dec: 0 };
    
    // Scale X to RA (0-360)
    const ra = (x / canvas.width) * 360;
    // Scale Y to DEC (-90 to 90), inverting for screen coordinates
    const dec = 90 - (y / canvas.height) * 180;
    
    // Clamp values to valid ranges for RA and DEC
    return { 
      ra: Math.max(0, Math.min(360, ra)), 
      dec: Math.max(-90, Math.min(90, dec)) 
    };
  }, []);

  const drawSkyMap = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    
    const imageToDraw = isBlinking && preloadedImages.length > 0 
      ? preloadedImages[blinkIndex] 
      : imageRef.current; // Use imageRef.current as the default if not blinking

    if (!ctx || !canvas || !imageToDraw) return;

    // Set canvas dimensions to match display size for crisp rendering
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
    
    // Draw the background image
    ctx.drawImage(imageToDraw, 0, 0, canvas.width, canvas.height);

    // Draw selected region with professional color
    if (selectedRegion) {
      const topLeft = coordsToPixel(selectedRegion.ra_min, selectedRegion.dec_max);
      const bottomRight = coordsToPixel(selectedRegion.ra_max, selectedRegion.dec_min);
      
      ctx.strokeStyle = '#07d8f2'; // Thousand Sons Blue - bright and visible on dark backgrounds
      ctx.fillStyle = 'rgba(7, 216, 242, 0.15)'; // Semi-transparent version
      ctx.lineWidth = 2;
      
      const width = bottomRight.x - topLeft.x;
      const height = bottomRight.y - topLeft.y;
      
      ctx.fillRect(topLeft.x, topLeft.y, width, height);
      ctx.strokeRect(topLeft.x, topLeft.y, width, height);
    }
    
    // Draw cursor crosshair
    if (cursorPosition) {
      const { x, y } = coordsToPixel(cursorPosition.ra, cursorPosition.dec);
      ctx.strokeStyle = '#07d8f2'; // Match the selection box color
      ctx.lineWidth = 2;
      
      ctx.beginPath();
      ctx.moveTo(x - 10, y);
      ctx.lineTo(x + 10, y);
      ctx.stroke();
      
      ctx.beginPath();
      ctx.moveTo(x, y - 10);
      ctx.lineTo(x, y + 10);
      ctx.stroke();
    }

    // Draw current selection box while dragging
    if (currentBox) {
      ctx.strokeStyle = '#07d8f2'; // Thousand Sons Blue
      ctx.fillStyle = 'rgba(7, 216, 242, 0.1)'; // Lighter fill while dragging
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]); // Dashed line for temporary box
      
      const width = currentBox.end.x - currentBox.start.x;
      const height = currentBox.end.y - currentBox.start.y;
      
      ctx.fillRect(currentBox.start.x, currentBox.start.y, width, height);
      ctx.strokeRect(currentBox.start.x, currentBox.start.y, width, height);
      ctx.setLineDash([]); // Reset line dash for subsequent draws
    }
  }, [selectedRegion, currentBox, coordsToPixel, cursorPosition, isBlinking, blinkIndex, preloadedImages]);

  // Redraw canvas whenever dependencies change
  useEffect(() => {
    if (typeof window === 'undefined') return;
    drawSkyMap();
  }, [drawSkyMap]);

  const handleMouseDown = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    setIsDrawing(true);
    setStartPoint({ x, y });
    setCurrentBox({ start: { x, y }, end: { x, y } });
  };

  const handleMouseMove = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    // Update cursor coordinates
    const coords = pixelToCoords(x, y);
    onCursorMove(coords);

    if (isDrawing && startPoint) {
      setCurrentBox({
        start: startPoint,
        end: { x, y }
      });
    }
  };

  const handleMouseUp = (e) => {
    if (isDrawing && currentBox) {
      // Ensure start and end points are correctly ordered for min/max
      const startCoords = pixelToCoords(currentBox.start.x, currentBox.start.y);
      const endCoords = pixelToCoords(currentBox.end.x, currentBox.end.y);
      
      const region = {
        ra_min: Math.min(startCoords.ra, endCoords.ra),
        ra_max: Math.max(startCoords.ra, endCoords.ra),
        dec_min: Math.min(startCoords.dec, endCoords.dec),
        dec_max: Math.max(startCoords.dec, endCoords.dec)
      };
      
      onRegionSelect(region);
      setCurrentBox(null); // Clear the temporary selection box
    }
    
    setIsDrawing(false);
    setStartPoint(null);
  };

  // Determine the name of the currently displayed image source
  const currentImageSourceName = (imagesLoaded && preloadedImages.length > 0)
    ? blinkImageSources[isBlinking ? blinkIndex : 0]?.name
    : 'Loading...';

  return (
    <div className="relative w-full h-full bg-black">
      <canvas
        ref={canvasRef}
        className="w-full h-full cursor-crosshair"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={() => { // Reset drawing state if mouse leaves canvas during drag
          if (isDrawing) {
            setIsDrawing(false);
            setStartPoint(null);
            setCurrentBox(null);
          }
        }}
      />
      <div className="absolute bottom-2 left-2 z-20">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setIsBlinking(!isBlinking)}
          disabled={!imagesLoaded || preloadedImages.length < 2} // Disable if only one image or not loaded
          className="bg-gray-200/80 hover:bg-gray-200 text-gray-900 backdrop-blur-sm border-gray-300"
        >
          {imagesLoaded ? (
            <Film className="w-4 h-4 mr-2" />
          ) : (
            <Loader className="w-4 h-4 mr-2 animate-spin" />
          )}
          {isBlinking ? 'Stop Animation' : 'Animate Bands'}
        </Button>
      </div>
    </div>
  );
}
