
import React from "react";

export default function Layout({ children }) {
  return (
    <div className="min-h-screen bg-background text-foreground font-sans">
      <style>
        {`
          @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
          
          body {
            font-family: 'Inter', sans-serif !important;
          }
          
          :root {
            --background: 240 5.9% 10%;
            --foreground: 240 6.5% 90.2%;
            --card: 240 5.2% 15.1%;
            --card-foreground: 240 6.5% 90.2%;
            --popover: 240 5.2% 15.1%;
            --popover-foreground: 240 6.5% 90.2%;
            --primary: 322.3 83.9% 50.2%;
            --primary-foreground: 240 6.5% 90.2%;
            --secondary: 240 5% 20.2%;
            --secondary-foreground: 240 6.5% 90.2%;
            --muted: 240 5% 20.2%;
            --muted-foreground: 240 4.8% 50%;
            --accent: 322.3 83.9% 50.2%;
            --accent-foreground: 240 6.5% 90.2%;
            --destructive: 0 72.2% 50.6%;
            --destructive-foreground: 240 6.5% 90.2%;
            --border: 240 5% 20.2%;
            --input: 240 5% 20.2%;
            --ring: 322.3 83.9% 50.2%;
          }
          
          .astro-panel {
            background: hsl(var(--card));
            border: 1px solid hsl(var(--border));
            border-radius: 2px;
            box-shadow: 0 1px 2px rgba(0, 0, 0, 0.5);
          }
          
          .astro-header {
            background: hsl(var(--secondary));
            border-bottom: 1px solid hsl(var(--border));
            font-weight: 500;
            font-size: 10px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            color: hsl(var(--secondary-foreground));
          }
          
          .astro-text {
            font-family: 'Inter', sans-serif;
            font-weight: 400;
            color: hsl(var(--foreground));
          }
          
          .astro-text-small {
            font-family: 'Inter', sans-serif;
            font-size: 10px;
            color: hsl(var(--muted-foreground));
          }
          
          .astro-button {
            background: hsl(var(--secondary));
            color: hsl(var(--secondary-foreground));
            border: 1px solid hsl(var(--border));
            border-radius: 3px;
            font-size: 10px;
            font-weight: 500;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            font-family: 'Inter', sans-serif;
          }
          
          .astro-button:hover {
            background: hsl(var(--secondary) / 0.8);
          }
          
          .astro-button-secondary {
            background: hsl(var(--card));
            color: hsl(var(--muted-foreground));
            border: 1px solid hsl(var(--border));
          }
          
          .astro-button-secondary:hover {
            background: hsl(var(--secondary));
            color: hsl(var(--secondary-foreground));
          }
        `}
      </style>
      <main>{children}</main>
    </div>
  );
}
