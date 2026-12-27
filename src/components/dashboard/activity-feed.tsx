"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { formatDistanceToNow } from "date-fns";
import { CheckCircle2, AlertTriangle, Activity, CloudOff } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export type ActivityType = "cleanup" | "anomaly" | "scan" | "error";

export interface ActivityItem {
  id: string;
  type: ActivityType;
  title: string;
  description: string;
  timestamp: Date;
}

interface ActivityFeedProps {
  activities: ActivityItem[];
}

const getIconForType = (type: ActivityType) => {
  switch (type) {
    case "cleanup":
      return <CheckCircle2 className="size-4 text-emerald-500" />;
    case "anomaly":
      return <AlertTriangle className="size-4 text-amber-500" />;
    case "scan":
      return <Activity className="size-4 text-indigo-500" />;
    case "error":
      return <CloudOff className="size-4 text-rose-500" />;
  }
};

export function ActivityFeed({ activities }: ActivityFeedProps) {
  return (
    <Card className="border-border/60">
      <CardHeader>
        <CardTitle className="text-base">Recent Activity</CardTitle>
        <CardDescription>Latest optimizations and events</CardDescription>
      </CardHeader>
      <CardContent className="px-4 pb-4 sm:px-6 sm:pb-6">
        <div className="space-y-4">
          <AnimatePresence initial={false}>
            {activities.length === 0 ? (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-sm text-muted-foreground text-center py-4"
              >
                No recent activity.
              </motion.div>
            ) : (
              activities.map((activity) => (
                <motion.div
                  key={activity.id}
                  initial={{ opacity: 0, height: 0, y: -10 }}
                  animate={{ opacity: 1, height: "auto", y: 0 }}
                  exit={{ opacity: 0, height: 0 }}
                  className="flex items-start gap-3 overflow-hidden"
                >
                  <div className="mt-0.5 rounded-full bg-muted p-1">
                    {getIconForType(activity.type)}
                  </div>
                  <div className="flex-1 space-y-1">
                    <p className="text-sm font-medium leading-none">{activity.title}</p>
                    <p className="text-xs text-muted-foreground">{activity.description}</p>
                  </div>
                  <div className="text-[10px] text-muted-foreground whitespace-nowrap">
                    {formatDistanceToNow(activity.timestamp, { addSuffix: true })}
                  </div>
                </motion.div>
              ))
            )}
          </AnimatePresence>
        </div>
      </CardContent>
    </Card>
  );
}
