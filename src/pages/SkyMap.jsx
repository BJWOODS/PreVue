import React, { useState, useRef, useEffect } from "react";
import SkyMap from "../components/SkyMap";
import LLMPromptPanel from "../components/LLMPromptPanel";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { Button } from "@/components/ui/button";
import { ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import DataWindow from "../components/DataWindow";
import StackedImageView from "../components/StackedImageView";
import BandImageView from "../components/BandImageView";
import RealSpectralAnalysis from "../components/RealSpectralAnalysis";
import DrawableCanvas from "../components/DrawableCanvas";
import Spectral3D from "../components/Spectral3D"; // Added import

const initialWindows = [
  { name: "Stacked Composite", type: "image" },
  { name: "g-band", type: "band", band: "g" },
  { name: "r-band", type: "band", band: "r" },
  { name: "i-band", type: "band", band: "i" },
  { name: "z-band", type: "band", band: "z" },
  { name: "y-band", type: "band", band: "y" },
  { name: "Spectral Energy Distribution", type: "real_sed" },
  { name: "Multi-Band Photometry", type: "real_photometry" },
  { name: "Available Window", type: "placeholder" }
];

const availableBands = [
  { name: "u-band", wavelength: "355nm", color: "#8B5CF6" },
  { name: "g-band", wavelength: "468nm", color: "#10B981" },
  { name: "r-band", wavelength: "616nm", color: "#F59E0B" },
  { name: "i-band", wavelength: "748nm", color: "#EF4444" },
  { name: "z-band", wavelength: "890nm", color: "#8B5CF6" }
];

export default function SkyMapPage() {
  const [selectedSurvey, setSelectedSurvey] = useState({ name: "Pan-STARRS2" });
  const [selectedRegion, setSelectedRegion] = useState(null);
  const [cursorPosition, setCursorPosition] = useState({ ra: 0, dec: 0 });
  const [crosshairPosition, setCrosshairPosition] = useState({ x: 0.5, y: 0.5 });
  const [magnifier, setMagnifier] = useState({ active: false, zoom: 2 });
  // Add refs to track drawable canvases
  const drawableCanvasRefs = useRef({});

  const [windows, setWindows] = useState(initialWindows.map((win) => ({
    ...win,
    selectedBands: [],
    overlayMode: false,
    data: [],
    description: ''
  })));

  // Event listeners for magnifier lens
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleKeyDown = (e) => {
      if (e.key === 'Shift' && !e.repeat) {
        setMagnifier(prev => ({ ...prev, active: true }));
      }
    };
    const handleKeyUp = (e) => {
      if (e.key === 'Shift') {
        setMagnifier(prev => ({ ...prev, active: false }));
      }
    };
    const handleWheel = (e) => {
      if (e.shiftKey) {
        e.preventDefault();
        setMagnifier(prev => ({
          ...prev,
          zoom: Math.max(1.5, Math.min(10, prev.zoom + e.deltaY * -0.01))
        }));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('wheel', handleWheel, { passive: false });

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('wheel', handleWheel);
    };
  }, []);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    generateSpectralData();
  }, []);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (selectedRegion) {
      generateSpectralData();
    } else {
      generateSpectralData();
    }
  }, [selectedRegion]);

  const resetToDefaults = () => {
    setWindows(initialWindows.map((win) => ({
      ...win,
      selectedBands: [],
      overlayMode: false,
      data: [],
      description: ''
    })));
    setSelectedRegion(null);
    generateSpectralData();
    
    // Clear all drawings from drawable canvases
    Object.values(drawableCanvasRefs.current).forEach(canvasRef => {
      if (canvasRef && canvasRef.clearDrawings) {
        canvasRef.clearDrawings();
      }
    });
  };

  const generateSpectralData = () => {
    const data = initialWindows.map((window) => ({
      ...window,
      selectedBands: [],
      overlayMode: false,
      data: [],
      description: ''
    }));
    setWindows(data);
  };

  const handleCursorMove = (position) => {
    setCursorPosition(position);
    if (selectedRegion) {
        const raRange = selectedRegion.ra_max - selectedRegion.ra_min;
        const decRange = selectedRegion.dec_max - selectedRegion.dec_min;
        if (raRange > 0 && decRange > 0) {
            const relativeX = (position.ra - selectedRegion.ra_min) / raRange;
            const relativeY = (selectedRegion.dec_max - position.dec) / decRange;
            setCrosshairPosition({ x: relativeX, y: relativeY });
        }
    }
  };

  const handleCrosshairMove = (position) => {
    setCrosshairPosition(position);

    if (selectedRegion) {
      const ra = selectedRegion.ra_min + position.x * (selectedRegion.ra_max - selectedRegion.ra_min);
      const dec = selectedRegion.dec_max - position.y * (selectedRegion.dec_max - selectedRegion.dec_min);
      setCursorPosition({ ra, dec });
    }
  };

  const handleNewPlotsGenerated = (generatedLLMItems) => {
    setWindows(prevWindows => {
      const newWindowsState = [...prevWindows];

      generatedLLMItems.forEach(genItem => {
        let replaced = false;
        for (let i = 0; i < newWindowsState.length; i++) {
          if (newWindowsState[i].type === 'placeholder') {
            newWindowsState[i] = {
              name: genItem.name || 'LLM Generated Plot',
              type: genItem.type,
              description: genItem.description || 'Generated from grizy band images', // Updated description
              x_axis: genItem.x_axis,
              y_axis: genItem.y_axis,
              bands_used: genItem.bands_used,
              selectedBands: [],
              overlayMode: genItem.overlayMode || false, // Pass overlayMode if provided
              data: [], // Data is empty as no API
              color: "#3b82f6",
              // Add properties for image-based operations
              blend_mode: genItem.blend_mode || 'normal', // Default blend mode
              opacity: genItem.opacity || 0.5
            };
            replaced = true;
            break;
          }
        }

        if (!replaced) {
          newWindowsState.push({
            name: genItem.name || 'LLM Generated Plot',
            type: genItem.type,
            description: genItem.description || 'Generated from grizy band images', // Updated description
            x_axis: genItem.x_axis,
            y_axis: genItem.y_axis,
            bands_used: genItem.bands_used,
            selectedBands: [],
            overlayMode: genItem.overlayMode || false, // Pass overlayMode if provided
            data: [], // Data is empty as no API
            color: "#3b82f6",
            blend_mode: genItem.blend_mode || 'normal', // Default blend mode
            opacity: genItem.opacity || 0.5
          });
        }
      });
      return newWindowsState;
    });
  };

  const handleWindowsRearranged = (arrangement) => {
    // Create a copy of current windows array
    const currentWindows = [...windows];
    const reorderedWindows = [];
    
    // Rearrange based on the 1-9 indices from LLM
    arrangement.forEach(index => {
      if (index >= 1 && index <= currentWindows.length) {
        reorderedWindows.push(currentWindows[index - 1]); // Convert 1-based to 0-based
      }
    });
    
    // Fill any missing slots with remaining windows
    for (let i = 0; i < 9; i++) {
      if (!reorderedWindows[i]) {
        // Find the next available window from currentWindows that hasn't been used
        const existingWindow = currentWindows.find(win => !reorderedWindows.includes(win));
        if (existingWindow) {
          reorderedWindows[i] = existingWindow;
        } else {
          // If no existing window, fill with a new placeholder
          reorderedWindows[i] = { name: "Available Window", type: "placeholder", selectedBands: [], overlayMode: false, data: [], description: '' };
        }
      }
    }
    
    setWindows(reorderedWindows.slice(0, 9)); // Ensure we only keep up to 9 windows
  };

  const updateWindowBands = (windowIndex, bands, overlayMode = false) => {
    setWindows(prev => prev.map((window, index) =>
      index === windowIndex
        ? { ...window, selectedBands: bands, overlayMode }
        : window
    ));
  };

  const onDragEnd = (result) => {
    if (!result.destination) return;
    const items = Array.from(windows);
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);
    setWindows(items);
  };

  return (
    <div className="h-screen flex flex-col">
      <div className="flex-shrink-0 p-4 bg-card border-b border-zinc-700 text-muted-foreground flex items-center justify-between">
        {/* Left Section: App Name/Logo */}
        <div className="flex items-center space-x-4">
          <span className="text-xl font-bold text-foreground">PreVue</span>
          <div className="flex items-center space-x-1 text-sm text-zinc-400 cursor-pointer">
            <span>IMAGING</span>
            <ChevronDown className="w-4 h-4" />
          </div>
        </div>

        {/* Center Section: Survey and Cursor Position */}
        <div className="flex items-center space-x-6 text-sm">
          <span>
            Survey: <span className="font-semibold text-foreground">{selectedSurvey.name}</span>
          </span>
          <span>
            RA: <span className="font-semibold text-foreground">{cursorPosition.ra.toFixed(4)}</span> | Dec: <span className="font-semibold text-foreground">{cursorPosition.dec.toFixed(4)}</span>
          </span>
        </div>

        {/* Right Section: Controls */}
        <div className="flex items-center space-x-4">
          <Button onClick={resetToDefaults} variant="outline" className="h-8 text-xs px-3">
            Reset All
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto bg-background">
        <div className="flex p-4 gap-4 h-full">
          {/* Expanded navigation map with LLM overlay */}
          <div className="w-[800px] h-full flex-shrink-0 relative bg-card rounded-lg p-2">
            <SkyMap
              selectedSurvey={selectedSurvey}
              onRegionSelect={setSelectedRegion}
              onCursorMove={handleCursorMove}
              selectedRegion={selectedRegion}
              cursorPosition={cursorPosition}
            />

            {/* LLM Prompt Panel Overlay */}
            <div className="absolute top-4 right-4 w-96 z-10">
              <LLMPromptPanel
                onDataGenerated={handleNewPlotsGenerated}
                onWindowsRearranged={handleWindowsRearranged}
                selectedRegion={selectedRegion}
              />
            </div>
          </div>

          {/* Analysis Windows - 3x3 Grid Layout with professional spacing */}
          <div className="flex-1 grid grid-cols-3 grid-rows-3 gap-4 h-full">
            <DragDropContext onDragEnd={onDragEnd}>
              <Droppable droppableId="windows" direction="horizontal">
                {(provided) => (
                  <div
                    className="contents"
                    {...provided.droppableProps}
                    ref={provided.innerRef}
                  >
                    {windows.slice(0, 9).map((window, index) => (
                      <Draggable key={`${window.name}-${index}`} draggableId={`${window.name}-${index}`} index={index}>
                        {(provided) => (
                          <div
                            className="min-h-0 flex flex-col"
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                          >
                            <DataWindow
                              title={window.name}
                              dragHandleProps={provided.dragHandleProps}
                              leftHeaderContent={
                                !['image', 'band', 'real_sed', 'real_photometry', 'placeholder', 'sed_3d'].includes(window.type) ? (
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
                                ) : null
                              }
                            >
                              {window.type === 'image' ? (
                                <StackedImageView
                                  selectedRegion={selectedRegion}
                                  crosshairPosition={crosshairPosition}
                                  magnifier={magnifier}
                                />
                              ) : window.type === 'band' ? (
                                <DrawableCanvas 
                                  ref={el => drawableCanvasRefs.current[window.band] = el}
                                  band={window.band}
                                >
                                  <BandImageView 
                                    band={window.band} 
                                    selectedRegion={selectedRegion}
                                    crosshairPosition={crosshairPosition}
                                    magnifier={magnifier}
                                  />
                                </DrawableCanvas>
                              ) : window.type === 'real_sed' ? (
                                <RealSpectralAnalysis
                                  selectedRegion={selectedRegion}
                                  cursorPosition={cursorPosition}
                                  onCrosshairMove={handleCrosshairMove}
                                  type="sed"
                                />
                              ) : window.type === 'real_photometry' ? (
                                <RealSpectralAnalysis
                                  selectedRegion={selectedRegion}
                                  cursorPosition={cursorPosition}
                                  onCrosshairMove={handleCrosshairMove}
                                  type="bar"
                                />
                              ) : window.type === 'sed_3d' ? (
                                <Spectral3D
                                  window={window}
                                  selectedRegion={selectedRegion}
                                  crosshairPosition={crosshairPosition}
                                />
                              ) : window.type === 'placeholder' ? (
                                <div className="h-full flex items-center justify-center text-muted-foreground text-sm text-center px-4">
                                  Use PreVue AI to generate plots, composites, and 3D visualizations
                                </div>
                              ) : (window.type === 'band_overlay' || window.type === 'rgb_composite' || window.type === 'false_color') ? (
                                <BandOverlayView
                                  window={window}
                                  selectedRegion={selectedRegion}
                                  crosshairPosition={crosshairPosition}
                                />
                              ) : (
                                <SpectralWindow
                                  window={window}
                                  crosshairPosition={crosshairPosition}
                                  onCrosshairMove={handleCrosshairMove}
                                  selectedRegion={selectedRegion}
                                />
                              )}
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
          </div>
        </div>
      </div>
      {/* Sources Bar */}
      <div className="flex-shrink-0 p-2 bg-card border-t text-muted-foreground text-sm flex items-center justify-center">
        Sources Bar: No sources found in selected region.
      </div>
    </div>
  );
}

// NEW: Band Overlay Component for LLM-generated image composites - UPDATED
function BandOverlayView({ window, selectedRegion, crosshairPosition }) {
  const canvasRef = React.useRef(null);
  const [loadedImages, setLoadedImages] = React.useState({});
  const [isLoading, setIsLoading] = React.useState(true);

  const bandImageUrls = {
      'g': "/images/fits_g.jpeg",
      'r': "/images/fits_r.jpeg", 
      'i': "/images/fits_i.jpeg",
      'z': "/images/fits_z.jpeg",
      'y': "/images/fits_y.jpeg"
  };

  React.useEffect(() => {
    const bandsToLoad = window.bands_used || [];
    if (bandsToLoad.length === 0) {
        setIsLoading(false);
        setLoadedImages({}); // Clear any previously loaded images
        return;
    }
    
    setIsLoading(true);
    const imagePromises = bandsToLoad.map(band => {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.src = bandImageUrls[band];
        img.onload = () => resolve({ band, img });
        img.onerror = (err) => {
          console.error(`Failed to load image for band ${band}:`, err);
          resolve({ band, img: null }); // Resolve with null image to not block Promise.all
        };
      });
    });

    Promise.all(imagePromises)
      .then(results => {
        const images = results.reduce((acc, { band, img }) => {
          if (img) { // Only add if image loaded successfully
            acc[band] = img;
          }
          return acc;
        }, {});
        setLoadedImages(images);
        setIsLoading(false);
      })
      .catch(error => {
        console.error("Failed to load composite images:", error);
        setIsLoading(false);
      });
  }, [window.bands_used]);

  React.useEffect(() => {
    if (!isLoading) {
      drawOverlay();
    }
  }, [window, selectedRegion, crosshairPosition, isLoading, loadedImages]);

  const drawOverlay = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx || !canvas || isLoading) return;

    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;

    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const bands = window.bands_used || [];
    if (bands.length === 0) return;

    const getDrawParams = (image) => {
      if (!image) return null; // Handle case where image might not have loaded

      if (selectedRegion) {
        const sx = Math.max(0, (selectedRegion.ra_min / 360) * image.width);
        const sy = Math.max(0, ((90 - selectedRegion.dec_max) / 180) * image.height);
        let sWidth = ((selectedRegion.ra_max - selectedRegion.ra_min) / 360) * image.width;
        let sHeight = ((selectedRegion.dec_max - selectedRegion.dec_min) / 180) * image.height;
        sWidth = Math.min(sWidth, image.width - sx);
        sHeight = Math.min(sHeight, image.height - sy);
        if (sWidth > 0 && sHeight > 0 && sx < image.width && sy < image.height) {
          return [sx, sy, sWidth, sHeight, 0, 0, canvas.width, canvas.height];
        }
      }
      return [0, 0, image.width, image.height, 0, 0, canvas.width, canvas.height];
    };

    const baseImage = loadedImages[bands[0]];
    const baseDrawParams = getDrawParams(baseImage);
    if (baseImage && baseDrawParams) {
      ctx.drawImage(baseImage, ...baseDrawParams);
    }

    const blendMode = window.blend_mode || 'multiply';
    const opacity = window.opacity || 0.5;

    for (let i = 1; i < bands.length; i++) {
      const overlayImage = loadedImages[bands[i]];
      const overlayDrawParams = getDrawParams(overlayImage);
      if (overlayImage && overlayDrawParams) {
        ctx.globalAlpha = opacity;
        ctx.globalCompositeOperation = blendMode === 'normal' ? 'source-over' : blendMode;
        ctx.drawImage(overlayImage, ...overlayDrawParams);
      }
    }

    ctx.globalAlpha = 1.0;
    ctx.globalCompositeOperation = 'source-over';

    if (crosshairPosition && selectedRegion) {
        const x = crosshairPosition.x * canvas.width;
        const y = crosshairPosition.y * canvas.height;

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);

        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();

        ctx.setLineDash([]);
    }
  };

  return (
    <div className="w-full h-full bg-black relative">
      <canvas ref={canvasRef} className="w-full h-full" />
      {isLoading && 
        <div className="absolute inset-0 flex items-center justify-center bg-black/50">
            <p className="text-white text-sm">Loading composite...</p>
        </div>
      }
    </div>
  );
}


function SpectralWindow({ window, crosshairPosition, onCrosshairMove, selectedRegion }) {
  const canvasRef = React.useRef(null);

  React.useEffect(() => {
    if (window.data) {
      drawSpectralType();
    }
  }, [window, crosshairPosition]);

  const drawSpectralType = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx || !canvas) return;

    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;

    ctx.fillStyle = '#343a40';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const padding = 20;
    const width = canvas.width - 2 * padding;
    const height = canvas.height - 2 * padding;

    if (['color_color', 'color_magnitude', 'histogram'].includes(window.type)) {
      // If data is empty for these types, draw only axes
      if (window.data.length > 0) {
        drawAxes(ctx, padding, width, height, window.x_axis, window.y_axis);
      } else {
        // Draw empty axes if no data
        drawAxes(ctx, padding, width, height, window.x_axis, window.y_axis);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.font = '14px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText("No data available for this plot type.", canvas.width / 2, canvas.height / 2);
      }
    }


    if (window.overlayMode && window.selectedBands.length > 1) {
      drawOverlaySpectrum(ctx, window, padding, width, height);
    } else {
      switch (window.type) {
        case "line":
          drawLineSpectrum(ctx, window, padding, width, height);
          break;
        case "heatmap":
          drawHeatmap(ctx, window, padding, width, height);
          break;
        case "bar":
          drawBarChart(ctx, window, padding, width, height);
          break;
        case "timeseries":
          drawTimeSeries(ctx, window, padding, width, height);
          break;
        case "color_color":
        case "color_magnitude":
          drawScatterPlot(ctx, window, padding, width, height);
          break;
        case "histogram":
          drawHistogram(ctx, window, padding, width, height);
          break;
        default:
          drawLineSpectrum(ctx, window, padding, width, height);
          break;
      }
    }

    if (crosshairPosition && selectedRegion) {
      const x = padding + crosshairPosition.x * width;
      const y = padding + crosshairPosition.y * height;

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);

      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();

      ctx.setLineDash([]);
      // Removed the circle drawing here
    }
  };

  const drawAxes = (ctx, padding, width, height, xLabel = '', yLabel = '') => {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 1;

    ctx.beginPath();
    ctx.moveTo(padding, padding + height);
    ctx.lineTo(padding + width, padding + height);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(padding, padding);
    ctx.lineTo(padding, padding + height);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.font = '10px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(xLabel, padding + width / 2, padding + height + 2);

    ctx.save();
    ctx.translate(padding - 15, padding + height / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(yLabel, 0, 0);
    ctx.restore();
  };

  const drawOverlaySpectrum = (ctx, spectralInfo, padding, width, height) => {
    if (!spectralInfo.data || spectralInfo.data.length === 0) return; // Guard against empty data
    let minY = Infinity, maxY = -Infinity;
    spectralInfo.selectedBands.forEach(band => {
        spectralInfo.data.forEach(point => {
            minY = Math.min(minY, point.y);
            maxY = Math.max(maxY, point.y);
        });
    });

    const scaleY = (val) => padding + height - ((val / 100) * height);


    spectralInfo.selectedBands.forEach((band, bandIndex) => {
      ctx.strokeStyle = band.color;
      ctx.lineWidth = 2;
      ctx.beginPath();

      spectralInfo.data.forEach((point, index) => {
        const x = padding + point.x * width;
        const y = scaleY(point.y + (bandIndex * 5));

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
    if (!spectralInfo.data || spectralInfo.data.length === 0) return; // Guard against empty data
    const currentDrawColor = spectralInfo.selectedBands[0]?.color || spectralInfo.color;
    ctx.strokeStyle = currentDrawColor;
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
    if (!spectralInfo.data || spectralInfo.data.length === 0) return; // Guard against empty data
    const cellWidth = width / spectralInfo.data.length;
    const numRows = 10;
    const cellHeight = height / numRows;

    const minY = Math.min(...spectralInfo.data.map(p => p.y));
    const maxY = Math.max(...spectralInfo.data.map(p => p.y));

    spectralInfo.data.forEach((point, index) => {
      const x = padding + index * cellWidth;
      const normalizedIntensity = (point.y - minY) / (maxY - minY || 1);

      const baseColor = spectralInfo.selectedBands[0]?.color || spectralInfo.color || "#007bff";

      const hexToRgb = (hex) => {
        const r = parseInt(hex.substring(1, 3), 16);
        const g = parseInt(hex.substring(3, 5), 16);
        const b = parseInt(hex.substring(5, 7), 16);
        return `${r},${g},${b}`;
      };

      for (let row = 0; row < numRows; row++) {
        const y = padding + row * cellHeight;
        const rowIntensity = normalizedIntensity * (1 - (row / numRows) * 0.5);
        ctx.fillStyle = `rgba(${hexToRgb(baseColor)}, ${rowIntensity})`;
        ctx.fillRect(x, y, cellWidth, cellHeight);
      }
    });
  };

  const drawBarChart = (ctx, spectralInfo, padding, width, height) => {
    if (!spectralInfo.data || spectralInfo.data.length === 0) return; // Guard against empty data
    const currentDrawColor = spectralInfo.selectedBands[0]?.color || spectralInfo.color;
    const barWidth = width / spectralInfo.data.length * 0.8;
    const spacing = width / spectralInfo.data.length * 0.2;

    const maxVal = Math.max(...spectralInfo.data.map(p => p.y));

    ctx.fillStyle = currentDrawColor;
    spectralInfo.data.forEach((point, index) => {
      const x = padding + index * (barWidth + spacing) + spacing / 2;
      const barHeight = (point.y / maxVal) * height;
      const y = padding + height - barHeight;
      ctx.fillRect(x, y, barWidth, barHeight);
    });
  };

  const drawTimeSeries = (ctx, spectralInfo, padding, width, height) => {
    if (!spectralInfo.data || spectralInfo.data.length === 0) return; // Guard against empty data
    const currentDrawColor = spectralInfo.selectedBands[0]?.color || spectralInfo.color;
    const maxVal = Math.max(...spectralInfo.data.map(p => p.y));
    const minVal = Math.min(...spectralInfo.data.map(p => p.y));
    const range = maxVal - minVal || 1;

    const gradient = ctx.createLinearGradient(0, padding, 0, padding + height);
    gradient.addColorStop(0, currentDrawColor + '80');
    gradient.addColorStop(1, currentDrawColor + '20');
    ctx.fillStyle = gradient;

    ctx.beginPath();
    ctx.moveTo(padding, padding + height);
    spectralInfo.data.forEach((point, index) => {
      const x = padding + point.x * width;
      const y = padding + height - ((point.y - minVal) / range) * height;
      ctx.lineTo(x, y);
    });
    ctx.lineTo(padding + width, padding + height);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = currentDrawColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    spectralInfo.data.forEach((point, index) => {
      const x = padding + point.x * width;
      const y = padding + height - ((point.y - minVal) / range) * height;

      if (index === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    });
    ctx.stroke();
  };

  const drawScatterPlot = (ctx, spectralInfo, padding, width, height) => {
    if (!spectralInfo.data || spectralInfo.data.length === 0) return; // Guard against empty data
    const currentDrawColor = spectralInfo.selectedBands[0]?.color || spectralInfo.color || "#FFFFFF";
    ctx.fillStyle = currentDrawColor;

    const minX = Math.min(...spectralInfo.data.map(p => parseFloat(p.x)));
    const maxX = Math.max(...spectralInfo.data.map(p => parseFloat(p.x)));
    const minY = Math.min(...spectralInfo.data.map(p => parseFloat(p.y)));
    const maxY = Math.max(...spectralInfo.data.map(p => parseFloat(p.y)));

    const rangeX = maxX - minX || 1;
    const rangeY = maxY - minY || 1;

    spectralInfo.data.forEach(point => {
      const scaledX = ((parseFloat(point.x) - minX) / rangeX);
      const scaledY = ((parseFloat(point.y) - minY) / rangeY);

      const x = padding + scaledX * width;
      const y = padding + height - scaledY * height;

      ctx.beginPath();
      ctx.arc(x, y, 3, 0, 2 * Math.PI);
      ctx.fill();
    });
  };

  const drawHistogram = (ctx, spectralInfo, padding, width, height) => {
    if (!spectralInfo.data || spectralInfo.data.length === 0) return; // Guard against empty data
    const currentDrawColor = spectralInfo.selectedBands[0]?.color || spectralInfo.color || "#FFFFFF";
    ctx.fillStyle = currentDrawColor;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 1;

    const maxCount = Math.max(...spectralInfo.data.map(d => d.y));
    const binData = spectralInfo.data;
    const barWidth = width / binData.length;

    binData.forEach((bin, index) => {
      const x = padding + index * barWidth;
      const barHeight = (bin.y / maxCount) * height;
      const y = padding + height - barHeight;

      ctx.fillRect(x, y, barWidth, barHeight);
      ctx.strokeRect(x, y, barWidth, barHeight);
    });
  };

  const handleCanvasMouseMove = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const relativeX = Math.max(0, Math.min(1, x / rect.width));
    const relativeY = Math.max(0, Math.min(1, y / rect.height));

    onCrosshairMove({ x: relativeX, y: relativeY });
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      {window.description && (
        <div className="text-xs text-gray-500 p-2 bg-gray-50 border-b flex-shrink-0">
          {window.description}
        </div>
      )}
      <div className="flex-1 min-h-0">
        <canvas
          ref={canvasRef}
          className="w-full h-full cursor-crosshair block"
          onMouseMove={handleCanvasMouseMove}
        />
      </div>
    </div>
  );
}
