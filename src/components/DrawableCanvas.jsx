
import React, { useRef, useEffect, useState, useImperativeHandle, forwardRef } from 'react';
import { Button } from "@/components/ui/button";
import { Palette, RotateCcw } from "lucide-react";

const DrawableCanvas = forwardRef(function DrawableCanvas({ children, band, onDrawingChange }, ref) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [drawingMode, setDrawingMode] = useState(false);
  const [drawings, setDrawings] = useState([]);
  const [currentPath, setCurrentPath] = useState([]);

  // Define clearDrawings function
  const clearDrawings = () => {
    setDrawings([]);
    setCurrentPath([]);
    setIsDrawing(false);
  };

  // Expose clearDrawings method to parent via ref
  useImperativeHandle(ref, () => ({
    clearDrawings: clearDrawings // Expose the defined clearDrawings function
  }));

  useEffect(() => {
    if (typeof window === 'undefined') return; // Added guard for SSR
    if (onDrawingChange) {
      onDrawingChange(drawings);
    }
  }, [drawings, onDrawingChange]);

  const startDrawing = (e) => {
    if (!drawingMode) return;
    
    const canvas = canvasRef.current;
    if (!canvas) return; // Ensure canvas exists
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    setIsDrawing(true);
    setCurrentPath([{ x, y }]);
  };

  const draw = (e) => {
    if (!isDrawing || !drawingMode) return;
    
    const canvas = canvasRef.current;
    if (!canvas) return; // Ensure canvas exists
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    setCurrentPath(prev => [...prev, { x, y }]);
  };

  const stopDrawing = () => {
    if (!isDrawing || currentPath.length === 0) return;
    
    setDrawings(prev => [...prev, { 
      path: currentPath, 
      color: '#ff0000', 
      timestamp: Date.now() 
    }]);
    setCurrentPath([]);
    setIsDrawing(false);
  };

  const drawAnnotations = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx || !canvas) return;

    // Clear previous drawings
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw all saved paths
    [...drawings, ...(currentPath.length > 0 ? [{ path: currentPath, color: '#ff0000' }] : [])].forEach(drawing => {
      if (drawing.path.length < 2) return;
      
      ctx.strokeStyle = drawing.color;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = 0.8;
      
      ctx.beginPath();
      ctx.moveTo(drawing.path[0].x, drawing.path[0].y);
      drawing.path.forEach(point => {
        ctx.lineTo(point.x, point.y);
      });
      ctx.stroke();
      ctx.globalAlpha = 1.0;
    });
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container || typeof window === 'undefined') return;

    const resizeCanvas = () => {
      canvas.width = container.offsetWidth;
      canvas.height = container.offsetHeight;
      drawAnnotations();
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    
    return () => window.removeEventListener('resize', resizeCanvas);
  }, [drawings, currentPath]);

  useEffect(() => {
    if (typeof window === 'undefined') return; // Added guard for SSR
    drawAnnotations();
  }, [drawings, currentPath]);

  return (
    <div ref={containerRef} className="relative w-full h-full">
      {/* Background content */}
      <div className="absolute inset-0 z-0">
        {children}
      </div>
      
      {/* Drawing canvas overlay */}
      <canvas
        ref={canvasRef}
        className={`absolute inset-0 z-10 ${drawingMode ? 'cursor-crosshair' : 'pointer-events-none'}`}
        onMouseDown={startDrawing}
        onMouseMove={draw}
        onMouseUp={stopDrawing}
        onMouseLeave={stopDrawing}
        style={{ pointerEvents: drawingMode ? 'auto' : 'none' }}
      />
      
      {/* Drawing controls */}
      <div className="absolute top-2 right-2 z-20 flex space-x-1">
        <Button
          variant={drawingMode ? "default" : "outline"}
          size="sm"
          onClick={() => setDrawingMode(!drawingMode)}
          className="h-6 w-6 p-0 bg-white/90 hover:bg-white"
        >
          <Palette className="h-3 w-3" />
        </Button>
        {drawings.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={clearDrawings}
            className="h-6 w-6 p-0 bg-white/90 hover:bg-white"
          >
            <RotateCcw className="h-3 w-3" />
          </Button>
        )}
      </div>
    </div>
  );
});

export default DrawableCanvas;
