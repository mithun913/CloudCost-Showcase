"use client";

import * as React from "react";
import { OrphanedResource } from "@/lib/dashboard-data";
import { formatCurrency } from "@/lib/dashboard-data";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Loader2, Zap } from "lucide-react";

interface ResourceDrawerProps {
  resource: OrphanedResource | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSimulateCleanup: (resource: OrphanedResource) => void;
}

export function ResourceDrawer({ resource, open, onOpenChange, onSimulateCleanup }: ResourceDrawerProps) {
  const [isCleaning, setIsCleaning] = React.useState(false);

  const handleCleanup = async () => {
    if (!resource) return;
    setIsCleaning(true);
    
    // Simulate API delay
    await new Promise((resolve) => setTimeout(resolve, 800));
    
    setIsCleaning(false);
    onSimulateCleanup(resource);
    onOpenChange(false);
  };

  if (!resource) return null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-md border-border/60 bg-background/95 backdrop-blur-xl">
        <SheetHeader className="mb-6">
          <SheetTitle className="text-xl">Resource Details</SheetTitle>
          <SheetDescription>
            Detailed view of the selected AWS resource.
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-6">
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div className="space-y-1">
                <span className="text-muted-foreground">Resource ID</span>
                <p className="font-medium truncate">{resource.resourceId}</p>
              </div>
              <div className="space-y-1">
                <span className="text-muted-foreground">Type</span>
                <p className="font-medium">{resource.type}</p>
              </div>
              <div className="space-y-1">
                <span className="text-muted-foreground">Region</span>
                <p className="font-medium">{resource.region}</p>
              </div>
              <div className="space-y-1">
                <span className="text-muted-foreground">Status</span>
                <p className="font-medium">{resource.status}</p>
              </div>
            </div>

            {resource.details && (
              <div className="space-y-1 text-sm border-t border-border/60 pt-4">
                <span className="text-muted-foreground">Details</span>
                <p className="font-medium">{resource.details}</p>
              </div>
            )}
            
            <div className="space-y-1 text-sm border-t border-border/60 pt-4">
              <span className="text-muted-foreground">Name</span>
              <p className="font-medium">{resource.name || "N/A"}</p>
            </div>
            
            <div className="space-y-1 text-sm border-t border-border/60 pt-4">
              <span className="text-muted-foreground">Recommendation</span>
              <p className="font-medium text-emerald-600 dark:text-emerald-400">
                {resource.recommendation || "Clean up resource"}
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-muted/50 p-4 border border-border/60">
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm font-medium">Estimated Waste</span>
              <span className="text-lg font-bold text-rose-600 dark:text-rose-400">
                {formatCurrency(resource.wastedCost || resource.monthlyCost || 0, 2)}<span className="text-xs font-normal text-muted-foreground">/mo</span>
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-xs text-muted-foreground">Potential Annual Savings</span>
              <span className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                {formatCurrency((resource.wastedCost || resource.monthlyCost || 0) * 12, 2)}
              </span>
            </div>
          </div>

          <div className="pt-4">
            <Button 
              className="w-full gap-2 bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-500/20" 
              onClick={handleCleanup}
              disabled={isCleaning}
            >
              {isCleaning ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Simulating...
                </>
              ) : (
                <>
                  <Zap className="size-4" />
                  Simulate Cleanup
                </>
              )}
            </Button>
            <p className="text-center text-[10px] text-muted-foreground mt-3">
              This is a simulation. No real AWS resources will be modified.
            </p>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
