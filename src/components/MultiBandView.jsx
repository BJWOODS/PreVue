
import React, { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Download, Settings, ChevronDown } from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import DataWindow from "./DataWindow";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import LLMPromptPanel from "./LLMPromptPanel"; // Added import

const spectralTypes = [
  { name: "1D Spectrum", type: "line", color: "#3b82f6" },
  { name: "2D Spectrogram", type: "heatmap", color: "#10b981" },
  { name: "Multi-Band Photometry", type: "bar", color: "#f59e0b" },
  { name: "Time Series", type: "timeseries", color: "#ef4444" }
];

const availableBands = [
  { name: "u-band", wavelength: "355nm", color: "#8B5CF6" },
  { name: "g-band", wavelength: "468nm", color: "#10B981" },
  { name: "r-band", wavelength: "616nm", color: "#F59E0B" },
  { name: "i-band", wavelength: "748nm", color: "#EF4444" },
  { name: "z-band", wavelength: "890nm", color: "#8B5CF6" }
];

export default function MultiBandView({ selectedRegion, crosshairPosition, onCrosshairMove }) {
  const canvasRefs = useRef([]);
  // Initialize windows state with selectedBands and overlayMode
  const [windows, setWindows] = useState(spectralTypes.map((type, index) => ({
    ...type,
    selectedBands: [availableBands[index % availableBands.length]], // Assign one band initially
    overlayMode: false, // Default to no overlay
    description: '' // Add an empty description field for initial windows
  })));

  useEffect(() => {
    if (selectedRegion) {
      generateSpectralData();
    }
  }, [selectedRegion]); // Data generation should only depend on selectedRegion

  const generateSpectralData = () => {
    const data = windows.map(window => { // Changed 'type' to 'window' for consistency
      const points = [];
      for (let i = 0; i < 100; i++) {
        const x = i / 100;
        let y;
        switch (window.type) { // Use window.type
          case "line":
            y = Math.random() * 80 + 20 + Math.sin(i / 10) * 20;
            break;
          case "heatmap":
            y = Math.random() * 60 + 20;
            break;
          case "bar":
            y = Math.random() * 90 + 10;
            break;
          case "timeseries":
            y = Math.random() * 70 + 15 + Math.cos(i / 8) * 25;
            break;
          default:
            y = Math.random() * 100;
        }
        points.push({ x, y });
      }
      return { ...window, data: points }; // Return with existing window properties and new data
    });
    setWindows(data);
  };

  const handleLLMDataGenerated = (generatedWindows) => {
    // Transform LLM response into our window format
    const transformedWindows = generatedWindows.map((genWindow, index) => {
      // Map band names to our available bands
      const mappedBands = (genWindow.bands || []) // Ensure bands is an array
        .map(bandName => availableBands.find(b => b.name === bandName))
        .filter(Boolean); // Remove any undefined entries if band not found
      
      return {
        name: genWindow.name,
        type: genWindow.type,
        color: spectralTypes.find(st => st.type === genWindow.type)?.color || "#3b82f6", // Default color if type not found
        selectedBands: mappedBands.length > 0 ? mappedBands : [availableBands[0]], // Fallback to first band
        overlayMode: genWindow.overlayMode || false, // Default to false if not provided
        data: genWindow.dataPoints || [], // Use LLM-generated data points, or empty array
        description: genWindow.description || '' // Add description, default to empty string
      };
    });
    
    setWindows(transformedWindows);
  };

  // Function to update bands and overlay mode for a specific window
  const updateWindowBands = (windowIndex, bands, overlayMode = false) => {
    setWindows(prev => prev.map((window, index) =>
      index === windowIndex
        ? { ...window, selectedBands: bands, overlayMode }
        : window
    ));
  };

  const drawSpectralType = (canvas, spectralInfo, index) => {
    const ctx = canvas?.getContext('2d');
    if (!ctx || !canvas || !spectralInfo.data) return;

    // This is the key fix: We use the canvas's offsetWidth/Height to set its drawing surface size.
    // This ensures the canvas respects the CSS-defined boundaries of its container.
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;

    // Clear with dark background
    ctx.fillStyle = '#343a40';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const padding = 10;
    const width = canvas.width - 2 * padding;
    const height = canvas.height - 2 * padding;

    // Draw based on overlay mode or individual type
    if (spectralInfo.overlayMode && spectralInfo.selectedBands && spectralInfo.selectedBands.length > 1) {
      drawOverlaySpectrum(ctx, spectralInfo, padding, width, height);
    } else {
      // Use the color of the first selected band if available, otherwise fallback to default
      const currentDrawColor = spectralInfo.selectedBands[0]?.color || spectralInfo.color;

      switch (spectralInfo.type) {
        case "line":
          drawLineSpectrum(ctx, { ...spectralInfo, color: currentDrawColor }, padding, width, height);
          break;
        case "heatmap":
          drawHeatmap(ctx, { ...spectralInfo, color: currentDrawColor }, padding, width, height);
          break;
        case "bar":
          drawBarChart(ctx, { ...spectralInfo, color: currentDrawColor }, padding, width, height);
          break;
        case "timeseries":
          drawTimeSeries(ctx, { ...spectralInfo, color: currentDrawColor }, padding, width, height);
          break;
        default:
          drawLineSpectrum(ctx, { ...spectralInfo, color: currentDrawColor }, padding, width, height); // Fallback
          break;
      }
    }

    // Draw full crosshair cursor
    if (crosshairPosition && selectedRegion) {
      const x = padding + crosshairPosition.x * width;
      const y = padding + crosshairPosition.y * height;

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);

      // Draw full horizontal line across the entire canvas
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();

      // Draw full vertical line across the entire canvas
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();

      ctx.setLineDash([]); // Reset line dash for other drawing

      // Draw center dot/circle at intersection
      ctx.fillStyle = 'rgba(255, 100, 255, 0.8)';
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, 2 * Math.PI);
      ctx.fill();
    }
  };

  // New function for drawing multiple bands overlaid
  const drawOverlaySpectrum = (ctx, spectralInfo, padding, width, height) => {
    spectralInfo.selectedBands.forEach((band, bandIndex) => {
      ctx.strokeStyle = band.color; // Use band's color
      ctx.lineWidth = 2;
      ctx.beginPath();

      spectralInfo.data.forEach((point, index) => {
        const x = padding + point.x * width;
        // Adjust y to create visual separation for overlaid lines
        const y = padding + height - ((point.y + bandIndex * 5) / 100) * height; // Adjusted band offset slightly

        if (index === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      });
      ctx.stroke();
    });
  };

  const drawLineSpectrum = (ctx, spectralInfo, padding, width, height) => {
    ctx.strokeStyle = spectralInfo.color;
    ctx.lineWidth = 2;
    ctx.beginPath();

    spectralInfo.data.forEach((point, index) => {
      const x = padding + point.x * width;
      const y = padding + height - (point.y / 100) * height;

      if (index === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    });
    ctx.stroke();
  };

  const drawHeatmap = (ctx, spectralInfo, padding, width, height) => {
    const cellWidth = width / spectralInfo.data.length;
    const cellHeight = height / 10; // Assuming 10 rows for heatmap intensity representation

    spectralInfo.data.forEach((point, index) => {
      const x = padding + index * cellWidth;
      for (let row = 0; row < 10; row++) {
        const y = padding + row * cellHeight;
        const intensity = Math.max(0, Math.min(1, (point.y - row * 10) / 100)); // Normalize intensity between 0 and 1
        ctx.fillStyle = `rgba(255, ${255 - Math.floor(intensity * 200)}, 0, ${intensity})`; // Adjust color for better visibility
        ctx.fillRect(x, y, cellWidth, cellHeight);
      }
    });
  };

  const drawBarChart = (ctx, spectralInfo, padding, width, height) => {
    const barWidth = width / spectralInfo.data.length * 0.8;
    const spacing = width / spectralInfo.data.length * 0.2;

    ctx.fillStyle = spectralInfo.color;
    spectralInfo.data.forEach((point, index) => {
      const x = padding + index * (barWidth + spacing);
      const barHeight = (point.y / 100) * height;
      const y = padding + height - barHeight;
      ctx.fillRect(x, y, barWidth, barHeight);
    });
  };

  const drawTimeSeries = (ctx, spectralInfo, padding, width, height) => {
    // Draw filled area
    const gradient = ctx.createLinearGradient(0, padding, 0, padding + height);
    gradient.addColorStop(0, spectralInfo.color + '80');
    gradient.addColorStop(1, spectralInfo.color + '20');
    ctx.fillStyle = gradient;

    ctx.beginPath();
    ctx.moveTo(padding, padding + height);
    spectralInfo.data.forEach((point, index) => {
      const x = padding + point.x * width;
      const y = padding + height - (point.y / 100) * height;
      ctx.lineTo(x, y);
    });
    ctx.lineTo(padding + width, padding + height);
    ctx.closePath();
    ctx.fill();

    // Draw line on top
    ctx.strokeStyle = spectralInfo.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    spectralInfo.data.forEach((point, index) => {
      const x = padding + point.x * width;
      const y = padding + height - (point.y / 100) * height;

      if (index === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    });
    ctx.stroke();
  };

  useEffect(() => {
    windows.forEach((data, index) => {
      if (canvasRefs.current[index]) {
        drawSpectralType(canvasRefs.current[index], data, index);
      }
    });
  }, [windows, crosshairPosition]); // Re-draw when windows (including their selected bands) or crosshair change

  const handleCanvasMouseMove = (e, dataIndex) => {
    const canvas = canvasRefs.current[dataIndex];
    if (!canvas || !selectedRegion) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const relativeX = Math.max(0, Math.min(1, x / rect.width));
    const relativeY = Math.max(0, Math.min(1, y / rect.height));

    onCrosshairMove({ x: relativeX, y: relativeY });
  };

  const onDragEnd = (result) => {
    if (!result.destination) return;
    const items = Array.from(windows);
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);
    setWindows(items);
  };

  return (
    <div className="h-full flex flex-col">
      <div className="p-4 border-b border-gray-300 bg-gray-100 flex-shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <Link to={createPageUrl("SkyMap")}>
              <Button variant="outline" size="sm" className="bg-white">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Sky Map
              </Button>
            </Link>
            <div>
              <h1 className="text-xl font-semibold">Spectral Analysis</h1>
              <p className="text-sm text-gray-500">
                Multi-view spectral data representation
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <Button variant="outline" size="sm" className="bg-white">
              <Settings className="w-4 h-4 mr-2" />
              Configure
            </Button>
            <Button variant="outline" size="sm" className="bg-white">
              <Download className="w-4 h-4 mr-2" />
              Export
            </Button>
          </div>
        </div>

        {selectedRegion && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <div className="text-xs bg-white border border-gray-300 rounded px-2 py-1">
              RA: {selectedRegion.ra_min.toFixed(3)}° - {selectedRegion.ra_max.toFixed(3)}°
            </div>
            <div className="text-xs bg-white border border-gray-300 rounded px-2 py-1">
              Dec: {selectedRegion.dec_min.toFixed(3)}° - {selectedRegion.dec_max.toFixed(3)}°
            </div>
            <div className="text-xs bg-white border border-gray-300 rounded px-2 py-1">
              Objects: {Math.floor(Math.random() * 150) + 50}
            </div>
          </div>
        )}
        
        {/* Add LLM Prompt Panel */}
        <div className="mt-4">
          <LLMPromptPanel 
            onDataGenerated={handleLLMDataGenerated}
            selectedRegion={selectedRegion}
          />
        </div>
      </div>

      <div className="flex-1 p-4 min-h-0 overflow-hidden">
        <DragDropContext onDragEnd={onDragEnd}>
          <Droppable droppableId="windows">
            {(provided) => (
              <div
                className="grid grid-cols-2 gap-4 h-full"
                {...provided.droppableProps}
                ref={provided.innerRef}
              >
                {windows.map((window, index) => (
                  <Draggable key={`${window.name}-${index}`} draggableId={`${window.name}-${index}`} index={index}>
                    {(provided) => (
                      <div
                        className="flex flex-col min-h-0"
                        ref={provided.innerRef}
                        {...provided.draggableProps}
                      >
                        <DataWindow
                          title={window.name}
                          dragHandleProps={provided.dragHandleProps}
                          leftHeaderContent={
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="sm" className="h-5 w-5 p-0 ml-1">
                                  <ChevronDown className="h-3 w-3" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent className="w-56">
                                <div className="px-2 py-1 text-xs font-semibold text-gray-500">Single Band</div>
                                {availableBands.map((band) => (
                                  <DropdownMenuItem
                                    key={band.name}
                                    onClick={() => updateWindowBands(index, [band], false)}
                                    className="text-xs"
                                  >
                                    <div
                                      className="w-3 h-3 rounded-full mr-2"
                                      style={{ backgroundColor: band.color }}
                                    />
                                    {band.name} ({band.wavelength})
                                  </DropdownMenuItem>
                                ))}
                                <DropdownMenuSeparator />
                                <div className="px-2 py-1 text-xs font-semibold text-gray-500">Multi-Band Overlay</div>
                                <DropdownMenuItem
                                  onClick={() => updateWindowBands(index, availableBands, true)}
                                  className="text-xs"
                                >
                                  All Bands Overlaid
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => updateWindowBands(index, availableBands.slice(0, 3), true)}
                                  className="text-xs"
                                >
                                  RGB Composite
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          }
                        >
                          <div className="flex flex-col h-full min-h-0"> 
                            {window.description && (
                              <div className="text-xs text-gray-500 p-2 bg-gray-50 border-b flex-shrink-0">
                                {window.description}
                              </div>
                            )}
                            <div className="flex-1 min-h-0 relative">
                              <canvas
                                ref={el => canvasRefs.current[index] = el}
                                className="w-full h-full cursor-crosshair block absolute top-0 left-0"
                                onMouseMove={(e) => handleCanvasMouseMove(e, index)}
                              />
                            </div>
                          </div>
                        </DataWindow>
                      </div>
                    )}
                  </Draggable>
                ))}
                {provided.placeholder}
              </div>
            )}
          </Droppable>
        </DragDropContext>

        <div className="mt-4 text-center text-xs text-gray-500 flex-shrink-0">
          Move cursor over any window to synchronize crosshairs. Drag window headers to reorder. Use dropdown to change bands.
        </div>
      </div>
    </div>
  );
}
