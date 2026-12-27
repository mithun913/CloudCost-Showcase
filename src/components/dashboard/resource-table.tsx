"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import {
  CheckCircle2,
  Loader2,
  RotateCcw,
  Trash2,
  Search,
  Filter,
  ArrowUpDown,
} from "lucide-react";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { easeOutExpo } from "@/lib/dashboard-animations";
import { formatCurrency, type OrphanedResource } from "@/lib/dashboard-data";
import { ResourceDrawer } from "./resource-drawer";

export interface ResourceTableProps {
  resources: OrphanedResource[];
  onCleanup: (resource: OrphanedResource) => void;
  onReset?: () => void;
}

const rowVariants = {
  hidden: { opacity: 0, x: -18 },
  show: (i: number) => ({
    opacity: 1,
    x: 0,
    transition: { duration: 0.4, ease: easeOutExpo, delay: i * 0.05 },
  }),
  exit: {
    opacity: 0,
    x: 56,
    scale: 0.96,
    transition: { duration: 0.4, ease: easeOutExpo },
  },
} as const;

const severityBadge: Record<string, string> = {
  High: "border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400",
  Medium: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
  Low: "border-slate-500/30 bg-slate-500/10 text-slate-600 dark:text-slate-300",
};

export function ResourceTable({
  resources,
  onCleanup,
  onReset,
}: ResourceTableProps) {
  const [removing, setRemoving] = React.useState<Set<string>>(new Set());
  const [selectedResource, setSelectedResource] = React.useState<OrphanedResource | null>(null);
  
  // Filters and Sort state
  const [searchQuery, setSearchQuery] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState("All");
  const [severityFilter, setSeverityFilter] = React.useState("All");
  const [sortBy, setSortBy] = React.useState("Highest cost");

  // Derived filtered & sorted resources
  const filteredResources = React.useMemo(() => {
    return resources
      .filter((r) => {
        if (typeFilter !== "All" && r.type !== typeFilter) return false;
        if (severityFilter !== "All" && r.severity !== severityFilter) return false;
        
        if (searchQuery) {
          const q = searchQuery.toLowerCase();
          return (
            r.resourceId.toLowerCase().includes(q) ||
            r.name.toLowerCase().includes(q) ||
            r.type.toLowerCase().includes(q) ||
            r.region.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        const costA = a.wastedCost || a.monthlyCost || 0;
        const costB = b.wastedCost || b.monthlyCost || 0;
        
        switch (sortBy) {
          case "Highest cost": return costB - costA;
          case "Lowest cost": return costA - costB;
          case "Resource type": return a.type.localeCompare(b.type);
          case "Severity": {
            const order: Record<string, number> = { High: 3, Medium: 2, Low: 1, high: 3, medium: 2, low: 1 };
            return (order[b.severity] || 0) - (order[a.severity] || 0);
          }
          default: return 0;
        }
      });
  }, [resources, searchQuery, typeFilter, severityFilter, sortBy]);

  const handleSimulateCleanup = (resource: OrphanedResource) => {
    if (removing.has(resource.id)) return;
    setRemoving((prev) => new Set(prev).add(resource.id));
    onCleanup(resource);
    const cost = resource.wastedCost || resource.monthlyCost || 0;
    toast.success("Cleanup simulated", {
      description: `${resource.resourceId} · saving ${formatCurrency(cost, 2)}/mo`,
      icon: <CheckCircle2 className="size-4 text-emerald-500" />,
    });
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row gap-3 px-4 pt-4">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by ID, name, region..."
            className="pl-9 bg-background/50"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div className="flex gap-2">
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-[120px] bg-background/50">
              <SelectValue placeholder="Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="All">All Types</SelectItem>
              <SelectItem value="EBS">EBS</SelectItem>
              <SelectItem value="EC2">EC2</SelectItem>
              <SelectItem value="Elastic IP">Elastic IP</SelectItem>
            </SelectContent>
          </Select>
          
          <Select value={severityFilter} onValueChange={setSeverityFilter}>
            <SelectTrigger className="w-[120px] bg-background/50">
              <SelectValue placeholder="Severity" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="All">All Severities</SelectItem>
              <SelectItem value="High">High</SelectItem>
              <SelectItem value="Medium">Medium</SelectItem>
              <SelectItem value="Low">Low</SelectItem>
            </SelectContent>
          </Select>
          
          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="w-[140px] bg-background/50 hidden sm:flex">
              <div className="flex items-center gap-2">
                <ArrowUpDown className="size-3 text-muted-foreground" />
                <SelectValue placeholder="Sort" />
              </div>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Highest cost">Highest cost</SelectItem>
              <SelectItem value="Lowest cost">Lowest cost</SelectItem>
              <SelectItem value="Severity">Severity</SelectItem>
              <SelectItem value="Resource type">Resource type</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="max-h-[520px] overflow-y-auto overflow-x-auto scrollbar-slim border-t border-border/40">
        <Table>
          <TableHeader className="sticky top-0 z-10 bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80">
            <TableRow className="border-border hover:bg-transparent">
              <TableHead className="pl-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Resource
              </TableHead>
              <TableHead className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Region
              </TableHead>
              <TableHead className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Details
              </TableHead>
              <TableHead className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Severity
              </TableHead>
              <TableHead className="text-right text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Est. Cost / mo
              </TableHead>
              <TableHead className="pr-4 text-right text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Action
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <AnimatePresence initial={false}>
              {resources.length === 0 ? (
                <motion.tr
                  key="empty"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="border-0"
                >
                  <TableCell colSpan={6} className="py-12 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <span className="flex size-12 items-center justify-center rounded-full bg-savings/10 text-savings">
                        <CheckCircle2 className="size-6" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-foreground">
                          Environment optimized
                        </p>
                        <p className="text-xs text-muted-foreground">
                          No obvious wasted resources detected.
                        </p>
                      </div>
                      {onReset && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="mt-1 gap-1.5"
                          onClick={onReset}
                        >
                          <RotateCcw className="size-3.5" />
                          Reset demo
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </motion.tr>
              ) : filteredResources.length === 0 ? (
                <motion.tr key="no-results" className="border-0">
                  <TableCell colSpan={6} className="py-8 text-center text-sm text-muted-foreground">
                    No resources match your filters.
                  </TableCell>
                </motion.tr>
              ) : (
                filteredResources.map((resource, index) => {
                  const isRemoving = removing.has(resource.id);
                  const cost = resource.wastedCost || resource.monthlyCost || 0;
                  const severity = resource.severity.charAt(0).toUpperCase() + resource.severity.slice(1);
                  
                  return (
                    <motion.tr
                      key={resource.id}
                      custom={index}
                      variants={rowVariants}
                      initial="hidden"
                      animate="show"
                      exit="exit"
                      layout
                      onClick={() => !isRemoving && setSelectedResource(resource)}
                      className="group border-border/70 cursor-pointer hover:bg-muted/30 transition-colors"
                    >
                      <TableCell className="pl-4">
                        <div className="flex flex-col gap-1">
                          <span className="font-mono text-xs text-foreground font-medium">
                            {resource.resourceId}
                          </span>
                          <span className="text-xs text-muted-foreground truncate max-w-[150px]">
                            {resource.name}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {resource.region}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          <Badge
                            variant="outline"
                            className="w-fit text-[10px] font-medium uppercase tracking-wide text-muted-foreground bg-background/50"
                          >
                            {resource.type}
                          </Badge>
                          {resource.details && (
                            <span className="text-xs text-muted-foreground">
                              {resource.details}
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-[10px] font-medium uppercase tracking-wide",
                            severityBadge[severity] || severityBadge["Medium"],
                          )}
                        >
                          {severity}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <span className="font-mono text-sm font-medium text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(cost, 2)}
                        </span>
                      </TableCell>
                      <TableCell className="pr-4 text-right">
                        <Button
                          size="sm"
                          disabled={isRemoving}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSimulateCleanup(resource);
                          }}
                          className="gap-1.5 bg-savings text-savings-foreground shadow-sm hover:bg-savings/90 transition-opacity"
                        >
                          {isRemoving ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="size-3.5" />
                          )}
                          <span className="hidden sm:inline">{isRemoving ? "Simulating..." : "Simulate Cleanup"}</span>
                        </Button>
                      </TableCell>
                    </motion.tr>
                  );
                })
              )}
            </AnimatePresence>
          </TableBody>
        </Table>
      </div>

      <ResourceDrawer
        resource={selectedResource}
        open={!!selectedResource}
        onOpenChange={(open) => !open && setSelectedResource(null)}
        onSimulateCleanup={handleSimulateCleanup}
      />
    </div>
  );
}
