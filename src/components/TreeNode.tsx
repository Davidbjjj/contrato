import React, { useState } from "react";
import { ChevronRight, ChevronDown, FileCode, Folder, Info, Hash, List, Play, CheckCircle2, AlertCircle } from "lucide-react";
import { cn } from "@/src/lib/utils";

interface TreeNodeProps {
  label: string;
  type: "folder" | "file" | "path" | "operation" | "schema" | "field";
  children?: React.ReactNode;
  level?: number;
  description?: string;
  status?: "added" | "removed" | "modified" | "unchanged";
  reviewed?: boolean;
  onClick?: (data?: any) => void;
  metadata?: string;
  selected?: boolean;
  data?: any;
}

export const TreeNode: React.FC<TreeNodeProps> = ({ 
  label, 
  type, 
  children, 
  level = 0, 
  description, 
  status = "unchanged",
  reviewed = false,
  onClick,
  metadata,
  selected,
  data
}) => {
  const [isOpen, setIsOpen] = useState(true);
  const hasChildren = React.Children.count(children) > 0;

  const getStatusColor = () => {
    if (selected) return "text-blue-200 border-l-2 border-blue-400 bg-blue-500/20 shadow-[inset_0_0_10px_rgba(59,130,246,0.1)]";
    switch (status) {
      case "added": return "text-green-400 border-l-2 border-green-500 bg-green-500/10";
      case "removed": return "text-red-400 border-l-2 border-red-500 bg-red-500/10 line-through opacity-70";
      case "modified": return "text-yellow-400 border-l-2 border-yellow-500 bg-yellow-500/10";
      default: return "text-slate-400 border-l-2 border-transparent";
    }
  };

  const getIcon = () => {
    switch (type) {
      case "folder": return <Folder className="w-4 h-4" />;
      case "path": return <Play className="w-3 h-3 text-slate-500 rotate-90" />;
      case "operation": return <div className="text-[10px] font-mono font-bold px-1 rounded bg-slate-900 border border-slate-700 min-w-[32px] text-center uppercase">{label}</div>;
      case "schema": return <FileCode className="w-4 h-4" />;
      case "field": return <Hash className="w-3 h-3" />;
      default: return null;
    }
  };

  return (
    <div className="select-none font-mono">
      <div 
        className={cn(
          "flex items-center gap-2 py-0.5 px-2 hover:bg-slate-800/40 cursor-pointer group transition-colors relative min-h-[26px]",
          getStatusColor(),
          level === 0 && "font-bold text-slate-300"
        )}
        style={{ paddingLeft: `${8}px` }}
        onClick={(e) => {
          e.stopPropagation();
          if (hasChildren && (e.target as HTMLElement).closest('.chevron-trigger')) {
            setIsOpen(!isOpen);
          } else {
            onClick?.(data);
          }
        }}
      >
        {/* Indentation Lines */}
        {Array.from({ length: level }).map((_, i) => (
          <div 
            key={i}
            className="absolute top-0 bottom-0 border-r border-slate-800/60"
            style={{ left: `${(i + 1) * 14}px` }}
          />
        ))}

        <div 
          className="flex items-center gap-2 flex-1 min-w-0" 
          style={{ marginLeft: `${level * 14}px` }}
        >
          <div className="w-4 flex items-center justify-center text-slate-500 chevron-trigger hover:text-white" onClick={(e) => {
            if (hasChildren) {
              e.stopPropagation();
              setIsOpen(!isOpen);
            }
          }}>
            {hasChildren ? (
              isOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />
            ) : <div className="w-3 h-3" />}
          </div>
          
          <div className={cn("flex items-center gap-2 flex-1 min-w-0")}>
            {getIcon()}
            {type !== "operation" && (
              <span className={cn(
                "truncate text-[11px] tracking-tight",
                level === 0 ? "text-slate-200" : "text-slate-400"
              )}>{label}</span>
            )}
            {metadata && <span className="text-[9px] font-mono text-slate-500 truncate uppercase">({metadata})</span>}
            {reviewed && <CheckCircle2 className="w-3 h-3 text-emerald-500 ml-1 shrink-0" />}
          </div>

          {description && (
            <div className="hidden group-hover:block ml-auto text-[9px] text-slate-500 italic truncate max-w-[150px]">
               {description}
            </div>
          )}
        </div>
      </div>

      {isOpen && hasChildren && (
        <div className="flex flex-col">
          {children}
        </div>
      )}
    </div>
  );
};
