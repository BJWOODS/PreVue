import React from "react";
import { Button } from "@/components/ui/button";
import { Copy } from "lucide-react";

export default function TopControlBar({ onReset }) {
  return (
    <div className="h-12 bg-slate-700 border-b border-slate-600 px-4 flex items-center justify-between">
      {/* Left side - Action buttons */}
      <div className="flex items-center space-x-2">
        <Button className="h-7 px-4 text-xs bg-cyan-500 hover:bg-cyan-600 text-white font-medium">
          DONE
        </Button>
        <Button className="h-7 px-4 text-xs bg-cyan-500 hover:bg-cyan-600 text-white font-medium">
          SAVE
        </Button>
        <Button 
          className="h-7 px-4 text-xs bg-cyan-500 hover:bg-cyan-600 text-white font-medium"
          onClick={onReset}
        >
          RESET
        </Button>
      </div>

      {/* Center - Survey name */}
      <div className="text-white text-sm font-medium">
        Pan-STARRS2
      </div>

      {/* Right side - Coordinates and settings */}
      <div className="flex items-center space-x-3">
        {/* Coordinates display */}
        <div className="flex items-center space-x-2 bg-slate-600 rounded px-3 py-1">
          <span className="text-white text-xs font-mono">
            RA: 265.6268 DEC: 66.3415
          </span>
          <Button variant="ghost" size="icon" className="h-4 w-4 p-0 hover:bg-slate-500 text-gray-300">
            <Copy className="h-3 w-3" />
          </Button>
        </div>

        {/* Settings buttons */}
        <Button className="h-7 px-3 text-xs bg-slate-600 hover:bg-slate-500 text-white">
          DHS
        </Button>
        <Button className="h-7 px-3 text-xs bg-slate-600 hover:bg-slate-500 text-white">
          COLOR (G, R, B)
        </Button>
      </div>
    </div>
  );
}