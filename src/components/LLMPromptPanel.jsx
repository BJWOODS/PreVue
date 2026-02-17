import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { invokeLLM } from "@/api/openaiClient";
import { Sparkles, Send, Loader2, ChevronUp, ChevronDown } from "lucide-react";

export default function LLMPromptPanel({ onDataGenerated, onWindowsRearranged, selectedRegion }) {
  const [prompt, setPrompt] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [lastResponse, setLastResponse] = useState(null);

  const handleGenerate = async () => {
    if (!prompt.trim()) return;

    setIsGenerating(true);
    try {
      // Parse desired count from prompt ("2 windows"), default 2, cap at 4
      const countMatch = prompt.match(/(\d+)\s*(window|windows)/i);
      const desiredCount = countMatch ? Math.min(4, Math.max(1, parseInt(countMatch[1], 10))) : 2;

      const baseInstruction = `You output ONLY JSON with fields: summary (string) and windows (array length ${desiredCount}). Return EXACTLY ${desiredCount} windows. Each window: { name(<=20 chars), type(one of line,heatmap,bar,timeseries), description(<=80 chars), bands(array of strings like \"g-band\", \"r-band\"), overlayMode(boolean), dataPoints(array length 20 of {x: 0-1, y: 0-100}) }. Keep arrays compact. Region RA ${selectedRegion?.ra_min || 0}-${selectedRegion?.ra_max || 360} Dec ${selectedRegion?.dec_min || -90}-${selectedRegion?.dec_max || 90}. User request: ${prompt}. JSON ONLY.`;

      let response = await invokeLLM({ prompt: baseInstruction });
      if (!response.windows || response.windows.length !== desiredCount) {
        const retryInstruction = baseInstruction + " You MUST output exactly the specified number of windows now.";
        response = await invokeLLM({ prompt: retryInstruction });
      }

      if (Array.isArray(response?.windows) && response.windows.length) {
        onDataGenerated?.(response.windows);
        setLastResponse({ summary: response.summary || `Generated ${response.windows.length} windows.` });
        setPrompt("");
        setIsExpanded(false);
      } else {
        setLastResponse({ summary: "Model returned no / wrong windows after retry." });
      }
    } catch (error) {
      console.error("Error generating response:", error);
      setLastResponse({ summary: error.message || "Error occurred, please try again" });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleGenerate();
    }
  };

  const examplePrompts = [
    "Generate exactly 2 windows: g-band line and r-band bar",
    "Create a heatmap and a time series",
    "Make 3 windows with comparative analyses",
  ];

  return (
    <Card className="shadow-lg bg-card border border-zinc-700" style={{ borderRadius: '20px' }}>
      <CardHeader
        className={`pb-2 cursor-pointer hover:bg-secondary transition-colors`}
        onClick={() => setIsExpanded(!isExpanded)}
        style={{ borderRadius: isExpanded ? '20px 20px 0 0' : '20px' }}
      >
        <CardTitle className="flex items-center justify-between text-sm">
          <div className="flex items-center space-x-2">
            <Sparkles className="w-4 h-4 text-primary" />
            <span className="font-semibold text-primary">PreVue AI</span>
          </div>
          {isExpanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
        </CardTitle>
      </CardHeader>

      {isExpanded && (
        <CardContent className="pt-0 space-y-3" style={{ borderRadius: '0 0 20px 20px' }}>
          <div className="flex space-x-2">
            <Input
              placeholder="Describe analysis to generate..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyPress={handleKeyPress}
              disabled={isGenerating}
              className="flex-1 text-sm"
            />
            <Button
              onClick={handleGenerate}
              disabled={!prompt.trim() || isGenerating}
              size="sm"
            >
              {isGenerating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </Button>
          </div>

          <div className="space-y-1">
            <p className="text-xs text-muted-foreground font-medium">Example prompts:</p>
            <div className="flex flex-wrap gap-1">
              {examplePrompts.map((example, index) => (
                <Button
                  key={index}
                  variant="ghost"
                  size="sm"
                  className="h-auto p-1 text-xs text-left text-muted-foreground hover:bg-primary/10 hover:text-primary"
                  onClick={() => setPrompt(example)}
                  disabled={isGenerating}
                >
                  "{example}"
                </Button>
              ))}
            </div>
          </div>

          {lastResponse && (
            <div className="mt-3 p-2 bg-secondary rounded text-xs max-h-20 overflow-y-auto">
              <p className="text-secondary-foreground font-medium mb-1">Last action:</p>
              <p className="text-muted-foreground">{lastResponse.summary}</p>
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}
