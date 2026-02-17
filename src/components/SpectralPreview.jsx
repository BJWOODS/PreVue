
import React, { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Maximize2, BarChart3 } from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";

export default function SpectralPreview({ selectedRegion, cursorPosition, onCursorMove }) {
  const canvasRef = useRef(null);
  const [spectralData, setSpectralData] = useState([]);
  const [highlightIndex, setHighlightIndex] = useState(null);

  useEffect(() => {
    if (selectedRegion) {
      generateSpectralData();
    }
  }, [selectedRegion]);

  useEffect(() => {
    if (cursorPosition && spectralData.length > 0) {
      // Map cursor position (RA) to spectral wavelength
      const raRange = selectedRegion ? selectedRegion.ra_max - selectedRegion.ra_min : 360;
      const cursorRelativePos = selectedRegion ? (cursorPosition.ra - selectedRegion.ra_min) / raRange : cursorPosition.ra / 360;
      const index = Math.floor(cursorRelativePos * spectralData.length);
      setHighlightIndex(Math.max(0, Math.min(spectralData.length - 1, index)));
    }
  }, [cursorPosition, spectralData, selectedRegion]);

  const generateSpectralData = () => {
    // Generate synthetic spectral data
    const data = [];
    for (let i = 400; i < 700; i += 2) { // Wavelength range in nm
      const flux = Math.random() * 100 + Math.sin((i - 400) / 50) * 30 + 50;
      data.push({ wavelength: i, flux, error: Math.random() * 5 });
    }
    setSpectralData(data);
  };

  const drawSpectrum = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx || !canvas || spectralData.length === 0) return;

    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;

    // Clear with dark background
    ctx.fillStyle = '#343a40';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Setup drawing area
    const paddingX = 5;
    const paddingY = 10;
    const width = canvas.width - 2 * paddingX;
    const height = canvas.height - 2 * paddingY;

    // Find data ranges
    const minWave = Math.min(...spectralData.map(d => d.wavelength));
    const maxWave = Math.max(...spectralData.map(d => d.wavelength));
    const minFlux = Math.min(...spectralData.map(d => d.flux));
    const maxFlux = Math.max(...spectralData.map(d => d.flux));

    // Draw spectrum as a filled area with gradient
    const gradient = ctx.createLinearGradient(0, 0, canvas.width, 0);
    gradient.addColorStop(0, "yellow");
    gradient.addColorStop(0.5, "orange");
    gradient.addColorStop(1, "red");
    ctx.fillStyle = gradient;

    ctx.beginPath();
    ctx.moveTo(paddingX, paddingY + height);
    spectralData.forEach((point) => {
      const x = paddingX + ((point.wavelength - minWave) / (maxWave - minWave)) * width;
      const y = paddingY + height - ((point.flux - minFlux) / (maxFlux - minFlux)) * height;
      ctx.lineTo(x, y);
    });
    ctx.lineTo(paddingX + width, paddingY + height);
    ctx.closePath();
    ctx.fill();

    // Highlight cursor position
    if (highlightIndex !== null && spectralData[highlightIndex]) {
      const point = spectralData[highlightIndex];
      const x = paddingX + ((point.wavelength - minWave) / (maxWave - minWave)) * width;
      
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.lineWidth = 1;
      
      // Vertical line
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
  };

  useEffect(() => {
    drawSpectrum();
  }, [spectralData, highlightIndex]);

  const handleCanvasClick = (e) => {
    const canvas = canvasRef.current;
    if (!canvas || !selectedRegion) return; // Add check for selectedRegion

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    
    const paddingX = 5;
    // Calculate width relative to the canvas's current rendered width
    const width = canvas.width - 2 * paddingX; // Use canvas.width which is set by offsetWidth in drawSpectrum
    const relativeX = (x - paddingX) / width;
    
    // Ensure relativeX is within [0, 1] range
    const clampedRelativeX = Math.max(0, Math.min(1, relativeX));

    // Convert click back to RA
    const raRange = selectedRegion.ra_max - selectedRegion.ra_min;
    const ra = selectedRegion.ra_min + clampedRelativeX * raRange;
    
    onCursorMove({ ra, dec: cursorPosition?.dec || 0 });
  };

  return (
    <div className="w-full h-32" onClick={handleCanvasClick}>
        {selectedRegion ? (
            <canvas 
                ref={canvasRef} 
                className="cursor-pointer w-full h-full"
            />
        ) : (
            <div className="h-full flex items-center justify-center text-gray-500 text-xs p-2 text-center dark-viz-bg">
                Select a region on the sky map to view data.
            </div>
        )}
    </div>
  );
}
