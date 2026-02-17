import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronRight, RefreshCw, ExternalLink } from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";

export default function DataWindow({ title, children, defaultOpen = true, expandable = false, dragHandleProps, leftHeaderContent }) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className="astro-panel flex flex-col h-full min-h-0">
      <div 
        className="astro-header h-7 px-3 flex items-center justify-between flex-shrink-0 cursor-grab"
        {...dragHandleProps}
      >
        <div className="flex items-center">
          <Button 
            variant="ghost" 
            size="icon" 
            className="h-4 w-4 p-0 hover:bg-gray-600 text-gray-300" 
            onClick={(e) => { e.stopPropagation(); setIsOpen(!isOpen); }}
          >
            {isOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
          </Button>
          <span className="ml-2 astro-text text-xs font-semibold">{title}</span>
          {leftHeaderContent}
        </div>
        <div className="flex items-center space-x-1">
           {expandable ? (
              <Link to={createPageUrl("Analysis")}>
                <Button variant="ghost" size="icon" className="h-4 w-4 p-0 hover:bg-green-600/20 bg-green-600/10 border border-green-600/30 rounded">
                  <ExternalLink className="h-2 w-2 text-green-400" />
                </Button>
              </Link>
           ) : (
              <Button variant="ghost" size="icon" className="h-4 w-4 p-0 bg-gray-600/20 border border-gray-600/30 rounded" disabled>
                <ExternalLink className="h-2 w-2 text-gray-500" />
              </Button>
           )}
           <Button variant="ghost" size="icon" className="h-4 w-4 p-0 hover:bg-orange-600/20 bg-orange-600/10 border border-orange-600/30 rounded">
            <RefreshCw className="h-2 w-2 text-orange-400" />
          </Button>
        </div>
      </div>
      {isOpen && (
        <div className="flex-1 p-1 min-h-0 bg-gray-900">
          {children}
        </div>
      )}
    </div>
  );
}