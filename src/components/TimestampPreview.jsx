
import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom"; // Keep this import for createPageUrl, even if Link component is removed from render
import { createPageUrl } from "@/utils";

export default function TimestampPreview({ selectedRegion, cursorPosition, onCursorMove }) {
  const canvasRef = useRef(null);
  const [timestamps, setTimestamps] = useState([]);
  const [highlightPosition, setHighlightPosition] = useState(null);
  
  useEffect(() => {
    if (selectedRegion) {
        // Generate synthetic timestamp data
        const data = [];
        for (let i = 0; i < 50; i++) {
            data.push({
                time: Math.random(), // relative time
                type: Math.random() > 0.7 ? 'upper' : 'lower'
            });
        }
        setTimestamps(data);
    } else {
        setTimestamps([]); // Clear timestamps when no region is selected
        setHighlightPosition(null); // Clear highlight when no region is selected
    }
  }, [selectedRegion]);

  useEffect(() => {
      if(cursorPosition) {
          const relativePos = cursorPosition.ra / 360;
          setHighlightPosition(relativePos);
      } else {
          setHighlightPosition(null); // Clear highlight if cursorPosition is null
      }
  }, [cursorPosition]);
  
  const drawTimestamp = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx || !canvas) return;

    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
    
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const midY = canvas.height / 2;
    
    // Draw horizontal lines
    ctx.strokeStyle = '#cccccc';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, midY - 5);
    ctx.lineTo(canvas.width, midY - 5);
    ctx.stroke();
    
    ctx.beginPath();
    ctx.moveTo(0, midY + 5);
    ctx.lineTo(canvas.width, midY + 5);
    ctx.stroke();

    // Draw timestamp markers
    ctx.strokeStyle = '#333333';
    timestamps.forEach(ts => {
        const x = ts.time * canvas.width;
        const startY = ts.type === 'upper' ? midY - 10 : midY;
        const endY = ts.type === 'upper' ? midY : midY + 10;
        ctx.beginPath();
        ctx.moveTo(x, startY);
        ctx.lineTo(x, endY);
        ctx.stroke();
    });

    // Draw cursor
    if (highlightPosition !== null) {
        const cursorX = highlightPosition * canvas.width;
        ctx.strokeStyle = 'red';
        ctx.beginPath();
        ctx.moveTo(cursorX - 4, midY - 12);
        ctx.lineTo(cursorX + 4, midY - 12);
        ctx.moveTo(cursorX, midY - 12);
        ctx.lineTo(cursorX, midY + 12);
        ctx.moveTo(cursorX - 4, midY + 12);
        ctx.lineTo(cursorX + 4, midY + 12);
        ctx.stroke();
    }
  };

  useEffect(() => {
    drawTimestamp();
  }, [timestamps, highlightPosition]);
  
  const handleCanvasClick = (e) => {
    // Only handle click if a region is selected to avoid interacting with "Select a region" message
    if (selectedRegion && canvasRef.current) {
        const canvas = canvasRef.current;
        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const relativePos = x / canvas.width;
        onCursorMove({ra: relativePos * 360, dec: cursorPosition?.dec || 0});
    }
  };

  return (
    <div className="w-full h-16 bg-white cursor-pointer" onClick={handleCanvasClick}>
        {selectedRegion ? (
            <canvas ref={canvasRef} className="w-full h-full" />
        ) : (
            <div className="h-full flex items-center justify-center text-gray-500 text-xs p-2 text-center bg-white">
                Select a region.
            </div>
        )}
    </div>
  );
}
