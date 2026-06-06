import React, { useState, useEffect } from "react";
import { X, Code, Info, Database, RefreshCcw, Eye, FileDiff, Columns, AlignJustify, Save, Edit3, CheckCircle2, RotateCcw } from "lucide-react";
import { Schema } from "@/src/types/oas";
import yaml from "js-yaml";
import ReactDiffViewer, { DiffMethod } from "react-diff-viewer-continued";
import { diffLines, Change } from "diff";
import Editor from "react-simple-code-editor";
import { highlight, languages } from "prismjs";
import "prismjs/components/prism-yaml";
import "prismjs/themes/prism-tomorrow.css";
import { cn } from "@/src/lib/utils";

interface DetailsInspectorProps {
  title: string;
  data: any;
  originalData?: any;
  onClose: () => void;
  onSave?: (newData: any) => void;
  onApprove?: () => void;
  onReject?: () => void;
}

export const DetailsInspector: React.FC<DetailsInspectorProps> = ({ 
  title, 
  data, 
  originalData, 
  onClose, 
  onSave,
  onApprove,
  onReject
}) => {
  const [viewMode, setViewMode] = useState<"preview" | "diff" | "edit">("preview");
  const [diffLayout, setDiffLayout] = useState<"split" | "unified">("split");
  const [editContent, setEditContent] = useState("");
  const [mergedParts, setMergedParts] = useState<(Change & { id: string; rejected?: boolean })[]>([]);
  const [lastProcessedData, setLastProcessedData] = useState<string>("");
  const [mergeError, setMergeError] = useState<string | null>(null);
  
  useEffect(() => {
    const currentDataStr = JSON.stringify({ data, originalData });
    if (data && currentDataStr !== lastProcessedData) {
      setLastProcessedData(currentDataStr);
      setEditContent(yaml.dump(data));
      
      if (originalData) {
        const diff = diffLines(yaml.dump(originalData), yaml.dump(data));
        const lineBased: (Change & { id: string; rejected?: boolean })[] = [];
        
        diff.forEach((part, i) => {
          const lines = part.value.split('\n');
          // Handle trailing newline
          if (lines[lines.length - 1] === '' && part.value.endsWith('\n')) {
            lines.pop();
          }
          
          lines.forEach((line, j) => {
            lineBased.push({
              ...part,
              value: line + '\n',
              id: `p${i}-l${j}`,
              rejected: false
            });
          });
        });
        
        setMergedParts(lineBased);
      } else {
        setMergedParts([]);
      }
    }
  }, [data, originalData, lastProcessedData]);

  if (!data) return null;

  const isSchema = data.type || data.properties || data.$ref;
  const hasDiff = originalData && JSON.stringify(data) !== JSON.stringify(originalData);

  const togglePart = (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setMergeError(null);
    console.log("Toggling part:", id);
    setMergedParts(prev => {
      const newParts = prev.map(p => p.id === id ? { ...p, rejected: !p.rejected } : p);
      return newParts;
    });
  };

  const handleApproveAll = () => {
    setMergeError(null);
    setMergedParts(prev => prev.map(p => ({ ...p, rejected: false })));
  };

  const handleRejectAll = () => {
    setMergeError(null);
    setMergedParts(prev => prev.map(p => ({ ...p, rejected: true })));
  };

  const handleApplyMerge = () => {
    const finalYaml = mergedParts
      .filter(p => (p.added && !p.rejected) || (p.removed && p.rejected) || (!p.added && !p.removed))
      .map(p => p.value)
      .join("");
    
    try {
      const parsed = yaml.load(finalYaml);
      onSave?.(parsed);
      onClose();
    } catch (e: any) {
      console.error("YAML Parse Error:", e);
      let errorMsg = "Merge resulted in invalid YAML.";
      
      const duplicateKeyMatch = e.message?.match(/duplicated mapping key \(([^)]+)\)/);
      if (duplicateKeyMatch) {
         errorMsg = "DUPLICATE KEY CONFLICT: " + duplicateKeyMatch[0];
         errorMsg += "\n\nYou have kept both the 'Current Stable' and 'Technical Stream' versions of the same property. This breaks YAML hierarchy. Please deselect one of the conflicting lines (marked with + and - symbols) to resolve this.";
      } else if (e.message) {
        errorMsg += "\n\n" + e.message;
      }
      
      setMergeError(errorMsg);
    }
  };

  const handleSave = () => {
    try {
      const parsed = yaml.load(editContent);
      onSave?.(parsed);
      setViewMode('preview');
    } catch (e) {
      alert("Invalid YAML structure. Please check your syntax.");
    }
  };

  const renderInteractiveMerge = () => {
    if (!originalData) return null;

    return (
      <div className="bg-slate-950 rounded-xl border border-slate-800 flex flex-col flex-1 min-h-0 overflow-hidden shadow-2xl">
        <div className="bg-slate-900 px-4 py-2 border-b border-slate-800 flex justify-between items-center shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
            <span className="text-slate-400 font-black uppercase tracking-widest text-[9px]">IntelliMerge™ Review</span>
          </div>
          <div className="flex gap-4">
             <div className="flex items-center gap-1.5">
               <div className="w-2 h-2 rounded-sm bg-rose-500/20 border border-rose-500/50" />
               <span className="text-[8px] text-slate-500 uppercase font-black">Removals</span>
             </div>
             <div className="flex items-center gap-1.5">
               <div className="w-2 h-2 rounded-sm bg-emerald-500/20 border border-emerald-500/50" />
               <span className="text-[8px] text-slate-500 uppercase font-black">Additions</span>
             </div>
          </div>
        </div>

        {mergeError && (
          <div className="bg-rose-500/10 border-b border-rose-500/20 p-3 flex gap-3 items-start animate-in fade-in slide-in-from-top-1">
             <div className="w-5 h-5 rounded-full bg-rose-500 flex items-center justify-center shrink-0 mt-0.5">
               <Info className="w-3 h-3 text-white" />
             </div>
             <div className="flex-1">
                <p className="text-[10px] text-rose-200 font-bold leading-tight whitespace-pre-wrap">
                  {mergeError}
                </p>
             </div>
             <button onClick={() => setMergeError(null)} className="text-rose-500 hover:text-rose-300">
               <X className="w-3.5 h-3.5" />
             </button>
          </div>
        )}

        <div className="flex-1 overflow-auto font-mono text-[11px] leading-relaxed scrollbar-thin scrollbar-thumb-slate-800 bg-[#0d1117]">
          <table className="w-full border-collapse">
            <thead>
               <tr className="bg-slate-900/50 text-slate-500 text-[8px] uppercase font-black border-b border-slate-800 text-left">
                 <th className="w-10 py-2 text-center border-r border-slate-800">Old</th>
                 <th className="w-10 py-2 text-center border-r border-slate-800">New</th>
                 <th className="w-8 py-2 text-center border-r border-slate-800">±</th>
                 <th className="w-12 text-center border-r border-slate-800">Action</th>
                 <th className="pl-4 font-sans text-slate-600">Source Context</th>
               </tr>
            </thead>
            <tbody>
              {(() => {
                let oldLine = 1;
                let newLine = 1;
                return mergedParts.map((part) => {
                  const lines = part.value.split('\n');
                  if (lines[lines.length - 1] === '' && part.value.length > 0) lines.pop();
                  
                  return lines.map((line, li) => {
                    const currentOld = part.added ? null : oldLine++;
                    const currentNew = part.removed ? null : newLine++;
                    
                    return (
                      <tr 
                        key={`${part.id}-${li}`} 
                        className={cn(
                          "group/line border-b border-slate-800/10 transition-colors",
                          part.added && !part.rejected && "bg-emerald-950/40 text-emerald-300 border-l-4 border-emerald-500",
                          part.added && part.rejected && "bg-slate-900 text-slate-700 line-through opacity-30",
                          part.removed && !part.rejected && "bg-rose-950/60 text-rose-200 border-l-4 border-rose-500 font-medium",
                          part.removed && part.rejected && "bg-rose-500/40 text-white font-extrabold",
                          !part.added && !part.removed && "text-slate-400 hover:bg-slate-800/30",
                        )}
                      >
                        <td className="w-10 text-center select-none text-[9px] text-slate-600 border-r border-slate-800/20 font-mono">
                          {currentOld}
                        </td>
                        <td className={cn(
                          "w-10 text-center select-none text-[9px] border-r border-slate-800/20 font-mono",
                          part.added && !part.rejected ? "text-emerald-500/70" : "text-slate-600"
                        )}>
                          {currentNew}
                        </td>
                        <td className={cn(
                          "w-8 text-center select-none font-black text-[10px] border-r border-slate-800/20",
                          part.added && !part.rejected && "text-emerald-500",
                          part.removed && !part.rejected && "text-rose-500",
                          part.rejected && "text-slate-700"
                        )}>
                          {part.added ? '+' : part.removed ? '-' : ' '}
                        </td>
                        <td className="w-12 text-center border-r border-slate-800/20 p-1">
                          {part.added ? (
                            <button 
                              type="button"
                              onClick={(e) => togglePart(part.id, e)}
                              className={cn(
                                "w-7 h-7 flex items-center justify-center rounded transition-all shadow-md mx-auto",
                                part.rejected 
                                  ? "bg-slate-800 text-slate-600 hover:bg-emerald-500/20" 
                                  : "bg-emerald-500 text-white hover:scale-110"
                              )}
                              title={part.rejected ? "Include this addition" : "Discard this addition"}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            </button>
                          ) : part.removed ? (
                            <button 
                              type="button"
                              onClick={(e) => togglePart(part.id, e)}
                              className={cn(
                                "w-7 h-7 flex items-center justify-center rounded transition-all shadow-md mx-auto",
                                part.rejected 
                                  ? "bg-rose-600 text-white hover:scale-110" 
                                  : "bg-slate-800 text-slate-600 hover:bg-rose-500/20"
                              )}
                              title={part.rejected ? "Keep original line" : "Confirm removal"}
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <div className="w-1 h-1 rounded-full bg-slate-800/50 mx-auto" />
                          )}
                        </td>
                        <td className="pl-4 py-1.5 whitespace-pre font-mono text-[10.5px]">
                          {line || " "}
                        </td>
                      </tr>
                    );
                  });
                });
              })()}
            </tbody>
          </table>
        </div>
        
        <div className="p-4 bg-slate-950 border-t border-slate-800 flex justify-between items-center shrink-0">
            <div className="flex flex-col">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-tight">Manual Selection Mode</span>
              <span className="text-[9px] text-blue-500 font-mono font-bold animate-pulse">Save to commit your changes</span>
            </div>
            <div className="flex gap-4">
               <div className="flex gap-1 border-r border-slate-800 pr-4">
                 <button 
                   onClick={handleRejectAll}
                   className="px-3 py-1.5 text-slate-500 hover:text-white text-[9px] font-bold uppercase transition-colors"
                 >
                   Revert All
                 </button>
                 <button 
                   onClick={handleApproveAll}
                   className="px-3 py-1.5 text-slate-500 hover:text-white text-[9px] font-bold uppercase transition-colors"
                 >
                   Accept All
                 </button>
               </div>
               <button 
                 onClick={handleApplyMerge}
                 className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-[10px] font-black uppercase tracking-widest transition-all shadow-xl shadow-blue-900/40 flex items-center gap-2 group active:scale-95"
               >
                 <CheckCircle2 className="w-4 h-4 group-hover:scale-110 transition-transform" /> 
                 Apply Merge Result
               </button>
            </div>
        </div>
      </div>
    );
  };

  const renderProfessionalDiff = () => {
    if (!originalData) return null;
    
    const oldYaml = yaml.dump(originalData);
    const newYaml = yaml.dump(data);

    return (
      <div className="bg-slate-950 rounded-lg border border-slate-800 overflow-hidden flex flex-col h-full min-h-[400px]">
        <div className="bg-slate-900 px-4 py-2 border-b border-slate-800 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <FileDiff className="w-3 h-3 text-blue-400" />
            <span className="text-slate-400 uppercase font-black tracking-widest text-[9px]">Schema Comparison</span>
          </div>
          <div className="flex bg-slate-800 p-0.5 rounded border border-slate-700">
             <button 
               onClick={() => setDiffLayout('split')}
               className={cn(
                 "p-1 rounded transition-all",
                 diffLayout === 'split' ? "bg-slate-600 text-white" : "text-slate-500 hover:text-slate-300"
               )}
               title="Split View"
             >
               <Columns className="w-3 h-3" />
             </button>
             <button 
               onClick={() => setDiffLayout('unified')}
               className={cn(
                 "p-1 rounded transition-all",
                 diffLayout === 'unified' ? "bg-slate-600 text-white" : "text-slate-500 hover:text-slate-300"
               )}
               title="Unified View"
             >
               <AlignJustify className="w-3 h-3" />
             </button>
          </div>
        </div>
        
        <div className="flex-1 overflow-auto bg-[#0d1117] scrollbar-thin scrollbar-thumb-slate-800">
          <ReactDiffViewer
            oldValue={oldYaml}
            newValue={newYaml}
            splitView={diffLayout === "split"}
            useDarkTheme={true}
            compareMethod={DiffMethod.LINES}
            styles={{
              variables: {
                dark: {
                  diffViewerBackground: '#0d1117',
                  diffViewerColor: '#c9d1d9',
                  addedBackground: 'rgba(46, 160, 67, 0.25)',
                  addedColor: '#3fb950',
                  removedBackground: 'rgba(244, 63, 94, 0.45)', // Thick highly-noticeable vibrant rose background
                  removedColor: '#ffa4a0', // Bright coral pastel text for extreme reading ease
                  wordAddedBackground: 'rgba(46, 160, 67, 0.45)',
                  wordRemovedBackground: 'rgba(244, 63, 94, 0.65)', // Accentuate single parameter modifications
                  addedGutterBackground: 'rgba(46, 160, 67, 0.15)',
                  removedGutterBackground: 'rgba(244, 63, 94, 0.25)', // Clearly highlights the entire line indices column in bright red
                  gutterColor: '#8a929b',
                  codeFoldGutterBackground: '#161b22',
                  codeFoldBackground: '#0d1117',
                }
              },
              contentText: {
                fontSize: '11px',
                fontFamily: 'var(--font-mono)',
                lineHeight: '1.6',
              },
              gutter: {
                fontSize: '10px',
                minWidth: '40px',
              }
            }}
          />
        </div>
      </div>
    );
  };

  return (
    <div className={cn(
      "fixed top-12 right-6 bg-slate-900 border border-slate-800 rounded-2xl shadow-[0_30px_70px_rgba(0,0,0,0.7)] z-[150] overflow-hidden flex flex-col h-[calc(100vh-100px)] font-sans transition-all duration-300",
      viewMode === 'diff' ? "w-[1100px]" : "w-[540px]"
    )}>
      {/* Header */}
      <div className="p-5 border-b border-slate-800 bg-slate-950 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-blue-600/20 flex items-center justify-center border border-blue-500/30">
            <Database className="w-4 h-4 text-blue-400" />
          </div>
          <div>
            <h3 className="text-[11px] font-black uppercase tracking-widest text-slate-100 truncate max-w-[240px]">
              {title}
            </h3>
            <p className="text-[9px] text-slate-500 font-mono italic">Staged Content Overview</p>
          </div>
        </div>
        
        <div className="flex items-center gap-1 bg-slate-900 p-1 rounded border border-slate-800 ml-auto">
           <button 
             onClick={() => setViewMode('preview')}
             className={cn(
               "px-2 py-1 rounded text-[9px] font-bold uppercase transition-all flex items-center gap-1.5",
               viewMode === 'preview' ? "bg-slate-700 text-white" : "text-slate-500 hover:text-slate-300"
             )}
           >
             <Eye className="w-3 h-3" /> Preview
           </button>
           <button 
             onClick={() => setViewMode('edit')}
             className={cn(
               "px-2 py-1 rounded text-[9px] font-bold uppercase transition-all flex items-center gap-1.5",
               viewMode === 'edit' ? "bg-blue-600 text-white shadow-lg shadow-blue-900/50" : "text-slate-500 hover:text-slate-300"
             )}
           >
             <Edit3 className="w-3 h-3" /> Source
           </button>
           {hasDiff && (
             <button 
               onClick={() => setViewMode('diff')}
               className={cn(
                 "px-2 py-1 rounded text-[9px] font-bold uppercase transition-all flex items-center gap-1.5",
                 viewMode === 'diff' ? "bg-blue-600 text-white shadow-lg shadow-blue-900/50" : "text-slate-500 hover:text-slate-300"
               )}
             >
               <FileDiff className="w-3 h-3" /> Compare
             </button>
           )}
        </div>

        <button onClick={onClose} className="ml-2 p-1.5 hover:bg-slate-800 rounded text-slate-500 hover:text-white transition-colors">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-hidden">
        <div className="h-full overflow-y-auto scrollbar-thin scrollbar-thumb-slate-800 p-5 space-y-6">
          {viewMode === 'diff' ? (
            <div className="h-full flex flex-col gap-4">
              {renderInteractiveMerge()}
            </div>
          ) : viewMode === 'edit' ? (
          <div className="space-y-4 h-full flex flex-col">
            <div className="flex justify-between items-center bg-blue-600/10 border border-blue-500/20 p-3 rounded-lg">
               <div className="flex items-center gap-2">
                 <RefreshCcw className="w-3.5 h-3.5 text-blue-400 animate-spin-slow" />
                 <span className="text-[10px] text-blue-400 font-black uppercase tracking-[0.1em]">Manual Override Mode</span>
               </div>
               <button 
                 onClick={handleSave}
                 className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white px-3 py-1 rounded text-[10px] font-bold uppercase transition-colors shadow-lg shadow-blue-900/40"
               >
                 <Save className="w-3 h-3" /> Commit Changes
               </button>
            </div>
            <div className="flex-1 min-h-[400px] bg-slate-950 border border-slate-800 rounded-lg overflow-hidden font-mono text-xs">
              <Editor
                value={editContent}
                onValueChange={setEditContent}
                highlight={code => highlight(code, languages.yaml!, "yaml")}
                padding={20}
                style={{
                  fontFamily: '"JetBrains Mono", "Fira Code", monospace',
                  fontSize: 12,
                  minHeight: "100%",
                  color: "#cbd5e1"
                }}
                className="scrollbar-thin scrollbar-thumb-slate-700"
              />
            </div>
          </div>
        ) : (
          <>
            {/* Decision Bar if Diff exists */}
            {hasDiff && (
              <div className="grid grid-cols-2 gap-4">
                <button 
                  onClick={onApprove}
                  className="flex flex-col items-center gap-2 p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl hover:bg-emerald-500/20 transition-all group"
                >
                  <CheckCircle2 className="w-6 h-6 text-emerald-500 group-hover:scale-110 transition-transform" />
                  <div className="text-center">
                    <span className="block text-[10px] font-black text-emerald-500 uppercase tracking-widest">Approve Transition</span>
                    <span className="block text-[8px] text-slate-500 uppercase mt-0.5">Adopt Technical Spec</span>
                  </div>
                </button>
                <button 
                  onClick={onReject}
                  className="flex flex-col items-center gap-2 p-4 bg-rose-500/10 border border-rose-500/20 rounded-xl hover:bg-rose-500/20 transition-all group"
                >
                  <RotateCcw className="w-6 h-6 text-rose-500 group-hover:scale-110 transition-transform" />
                  <div className="text-center">
                    <span className="block text-[10px] font-black text-rose-500 uppercase tracking-widest">Reject Change</span>
                    <span className="block text-[8px] text-slate-500 uppercase mt-0.5">Keep Stored Documentation</span>
                  </div>
                </button>
              </div>
            )}

            {/* Human Documentation */}
            <div className="space-y-3">
              <label className="text-[10px] font-black text-blue-400 uppercase tracking-[0.2em] flex items-center gap-2">
                <Info className="w-3.5 h-3.5" /> Documentation
              </label>
              <div className="bg-slate-950/50 border border-slate-800 rounded-lg p-4 space-y-2 shadow-inner">
                <h4 className="text-xs font-bold text-slate-200">
                  {data.summary || data.title || "Technical Entity"}
                </h4>
                <p className="text-[10px] text-slate-400 leading-relaxed italic border-l-2 border-slate-800 pl-3 py-1">
                  {data.description || "Synthesized resource without public description."}
                </p>
              </div>
            </div>

            {/* Technical Definition */}
            <div className="space-y-3">
              <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] flex items-center gap-2">
                <Code className="w-3.5 h-3.5" /> Live Metadata
              </label>
              <div className="bg-slate-950 rounded-lg border border-slate-800 p-4 shadow-2xl relative group/code">
                <pre className="text-[10px] font-mono text-emerald-400/90 leading-relaxed">
                  {yaml.dump(data)}
                </pre>
                <div className="absolute top-2 right-2 opacity-0 group-hover/code:opacity-100 transition-opacity">
                  <span className="text-[8px] bg-slate-800 px-2 py-1 rounded text-slate-500 font-mono">STAGED</span>
                </div>
              </div>
            </div>

            {/* Type breakdown */}
            {isSchema && (
              <div className="space-y-3">
                 <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em]">Typing Hierarchy</label>
                 <div className="grid grid-cols-2 gap-3 text-[10px] font-mono">
                    <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 flex flex-col">
                      <span className="text-slate-600 text-[8px] uppercase mb-1">Primitive Type</span>
                      <span className="text-blue-400 font-bold">{data.type || "object"}</span>
                    </div>
                    {data.format && (
                      <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 flex flex-col">
                        <span className="text-slate-600 text-[8px] uppercase mb-1">Encoding Format</span>
                        <span className="text-emerald-500 font-bold">{data.format}</span>
                      </div>
                    )}
                 </div>
              </div>
            )}
          </>
        )}
        </div>
      </div>

      <div className="p-4 bg-slate-950 border-t border-slate-800 flex justify-between items-center">
         <div className="flex gap-2">
           {hasDiff && (
             <div className="bg-yellow-500/10 border border-yellow-500/20 px-2 py-1 rounded flex items-center gap-2">
               <div className="w-1.5 h-1.5 rounded-full bg-yellow-500 animate-pulse" />
               <span className="text-[9px] text-yellow-500 font-black uppercase tracking-widest">Modified in Stage</span>
             </div>
           )}
         </div>
         <button 
           onClick={onClose}
           className="px-6 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-black uppercase rounded shadow-lg transition-all active:scale-95"
         >
           Dismiss
         </button>
      </div>
    </div>
  );
};



