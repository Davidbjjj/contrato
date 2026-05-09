/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from "react";
import { 
  GitPullRequest, 
  ArrowRight, 
  RefreshCcw, 
  Terminal, 
  Database, 
  Cpu, 
  Check, 
  Sparkles,
  Zap,
  Download,
  AlertTriangle,
  Settings2,
  Plus,
  Upload,
  Trash2
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import * as yaml from "js-yaml";
import { VisualOas } from "./components/VisualOas";
import { ImportDialog } from "./components/ImportDialog";
import { DetailsInspector } from "./components/DetailsInspector";
import { SuccessModal } from "./components/SuccessModal";
import { MOCK_PRD_PRODUCT, MOCK_TECH_API } from "./lib/oas-engine";
import { useOasMerger } from "./lib/useOasMerger";
import { cn } from "./lib/utils";

export default function App() {
  const { 
    prd, 
    tech, 
    target, 
    isMerged, 
    handleMerge, 
    updateTargetNode,
    revertNode,
    reset, 
    parseAndSetPrd, 
    parseAndSetTech,
    clearPrd,
    clearTech
  } = useOasMerger(MOCK_PRD_PRODUCT, MOCK_TECH_API);

  const [isAiLoading, setIsAiLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'review' | 'merged'>('review');
  const [importTarget, setImportTarget] = useState<'prd' | 'tech' | null>(null);
  const [selectedNode, setSelectedNode] = useState<{ label: string, data: any, originalData?: any, path?: string[] } | null>(null);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [reviewedPaths, setReviewedPaths] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<{ message: string, type: 'success' | 'info' } | null>(null);

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  const simulateAiSync = () => {
    setIsAiLoading(true);
    setTimeout(() => {
      handleMerge();
      setIsAiLoading(false);
      setActiveTab('merged');
    }, 1500);
  };

  const handleNodeClick = (label: string, data: any, originalData?: any, path?: string[]) => {
    setSelectedNode({ label, data, originalData, path });
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-300 font-sans selection:bg-blue-500/30">
      {/* Header */}
      <header className="h-16 border-b border-slate-800 bg-slate-900/50 backdrop-blur-md flex items-center justify-between px-6 sticky top-0 z-50">
        <div className="flex items-center gap-4">
          <div className="w-8 h-8 rounded bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-600/20">
            <Cpu className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-slate-100 font-bold text-sm tracking-tight uppercase">API PRODUCT COMPOSER</h1>
            <p className="text-[10px] text-slate-500 uppercase tracking-widest font-semibold italic">OAS Schema Merger & Versioning</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 px-3 py-1 bg-slate-800 rounded-full border border-slate-700">
            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse shadow-[0_0_8px_rgba(34,197,94,0.5)]" />
            <span className="text-[11px] font-mono text-slate-300 uppercase tracking-wider">Target: core-api-v2.0.0</span>
          </div>
          
          <button 
            onClick={reset}
            className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-slate-400 hover:text-slate-100 transition-colors uppercase tracking-widest"
          >
            <RefreshCcw className="w-3.5 h-3.5" />
            Reset
          </button>
          
          <button 
            onClick={simulateAiSync}
            disabled={isAiLoading}
            className="group relative overflow-hidden flex items-center gap-2 px-4 py-1.5 rounded bg-blue-600 text-white text-xs font-bold uppercase transition-all hover:bg-blue-500 active:scale-95 disabled:opacity-50 shadow-lg shadow-blue-900/40"
          >
            {isAiLoading ? (
               <RefreshCcw className="w-3.5 h-3.5 animate-spin" />
            ) : (
               <Sparkles className="w-3.5 h-3.5 group-hover:animate-bounce" />
            )}
            Merge & Sync
          </button>
        </div>
      </header>

      {/* Toolbar / Metadata */}
      <div className="flex items-center justify-between px-6 py-3 bg-slate-900/20 border-b border-slate-800 shadow-inner">
        <div className="flex items-center gap-8">
           <div className="space-y-0.5">
             <label className="text-[9px] text-slate-500 font-bold uppercase tracking-widest">Instance ID</label>
             <p className="text-[11px] font-mono text-blue-400 flex items-center gap-2">
               <Database className="w-3 h-3" /> prod_99x_finance
             </p>
           </div>
           <div className="w-px h-8 bg-slate-800" />
           <div className="space-y-0.5">
             <label className="text-[9px] text-slate-500 font-bold uppercase tracking-widest">Origin Cluster</label>
             <p className="text-[11px] font-mono text-slate-400 flex items-center gap-2">
               <Terminal className="w-3 h-3" /> git://ledger/contracts
             </p>
           </div>
        </div>

        <div className="bg-slate-900 p-1 rounded border border-slate-800 flex gap-0.5">
          <button 
            onClick={() => setActiveTab('review')}
            className={cn(
              "px-3 py-1 rounded text-[10px] font-bold uppercase transition-all tracking-wider",
              activeTab === 'review' ? "bg-slate-700 text-white shadow-lg" : "text-slate-500 hover:text-slate-300"
            )}
          >
            Review
          </button>
          <button 
            onClick={() => isMerged && setActiveTab('merged')}
            className={cn(
              "px-3 py-1 rounded text-[10px] font-bold uppercase transition-all tracking-wider",
              !isMerged && "opacity-30 cursor-not-allowed",
              activeTab === 'merged' ? "bg-slate-700 text-white shadow-lg" : "text-slate-500 hover:text-slate-300"
            )}
          >
            Build
          </button>
        </div>
      </div>

      {/* Main Grid */}
      <main className="p-6 h-[calc(100vh-124px)] flex overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 flex-1 h-full min-h-0">
          {/* Column 1: PRD Product */}
          <div className="flex flex-col gap-3 h-full min-h-0">
             <div className="flex items-center justify-between px-1 shrink-0">
               <div className="flex items-center gap-2">
                 <span className="text-[10px] font-bold uppercase text-slate-500 tracking-widest">Production Build</span>
                 <span className="text-[9px] bg-slate-800 px-1.5 py-0.5 rounded text-slate-400 font-mono">v1.4.2</span>
               </div>
               <div className="flex gap-3">
                 <button 
                   onClick={() => setImportTarget('prd')}
                   className="text-[9px] text-blue-400 hover:text-blue-300 flex items-center gap-1 uppercase font-bold tracking-tighter transition-colors"
                  >
                    <Upload className="w-3 h-3" /> Load
                  </button>
                  <button 
                   onClick={clearPrd}
                   className="text-[9px] text-rose-500 hover:text-rose-400 flex items-center gap-1 uppercase font-bold tracking-tighter transition-colors"
                  >
                    <Trash2 className="w-3 h-3" /> Clear
                  </button>
               </div>
             </div>
             <div className="flex-1 min-h-0 bg-slate-950/50 rounded-lg overflow-hidden border border-slate-800/50">
               <VisualOas 
                  data={prd} 
                  title="Current Stable" 
                  subtitle="Preserve Documentation"
                  onNodeClick={handleNodeClick}
                  selectedLabel={selectedNode?.label}
                  reviewedPaths={reviewedPaths}
               />
             </div>
          </div>

          {/* Column 2: API Contract */}
          <div className="flex flex-col gap-3 h-full min-h-0 relative">
             <div className="flex items-center justify-between px-1 shrink-0">
               <div className="flex items-center gap-2">
                 <span className="text-[10px] font-bold uppercase text-blue-400 tracking-widest">Source Contracts</span>
                 <div className="flex gap-1">
                   <span className="text-[9px] border border-blue-500/30 text-blue-400 px-1.5 py-0.5 rounded font-mono uppercase tracking-tighter">Ledger</span>
                 </div>
               </div>
               <div className="flex gap-3">
                 <button 
                   onClick={() => setImportTarget('tech')}
                   className="text-[9px] text-blue-400 hover:text-blue-300 flex items-center gap-1 uppercase font-bold tracking-tighter transition-colors"
                  >
                    <Upload className="w-3 h-3" /> Load
                  </button>
                  <button 
                   onClick={clearTech}
                   className="text-[9px] text-rose-500 hover:text-rose-400 flex items-center gap-1 uppercase font-bold tracking-tighter transition-colors"
                  >
                    <Trash2 className="w-3 h-3" /> Clear
                  </button>
               </div>
             </div>
             
             <div className="absolute top-1/2 -left-3 transform -translate-y-1/2 z-10 hidden md:block">
               <div className="w-6 h-6 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-500">
                 <GitPullRequest className="w-3 h-3" />
               </div>
             </div>

             <div className="flex-1 min-h-0 bg-slate-950/50 rounded-lg overflow-hidden border border-slate-800/50">
               <VisualOas 
                  data={tech} 
                  title="Technical Stream" 
                  subtitle="Pull Latest Specs"
                  onNodeClick={handleNodeClick}
                  selectedLabel={selectedNode?.label}
                  reviewedPaths={reviewedPaths}
               />
             </div>

             <div className="absolute top-1/2 -right-3 transform -translate-y-1/2 z-10 hidden md:block">
               <button 
                  onClick={handleMerge}
                  className="w-8 h-8 rounded-full bg-blue-600 border-4 border-slate-950 flex items-center justify-center shadow-lg hover:scale-110 active:scale-95 transition-transform group shadow-blue-600/30"
               >
                 <ArrowRight className="w-4 h-4 text-white group-hover:translate-x-0.5 transition-transform" />
               </button>
             </div>
          </div>

          {/* Column 3: Result / Target */}
          <div className="flex flex-col gap-3 h-full min-h-0">
             <div className="flex items-center justify-between px-1 shrink-0">
               <div className="flex items-center gap-2">
                 <span className="text-[10px] font-bold uppercase text-white tracking-widest">Target Release</span>
                 <span className="text-[9px] text-blue-400 font-mono uppercase">Next Build</span>
               </div>
             </div>
             <div className="relative flex-1 min-h-0 bg-slate-950/50 rounded-lg overflow-hidden border border-slate-800/50 text-white">
               <VisualOas 
                  data={target} 
                  title="Staged Composite" 
                  subtitle="Ready for Deployment"
                  diffAgainst={isMerged ? prd : undefined}
                  onNodeClick={handleNodeClick}
                  selectedLabel={selectedNode?.label}
                  reviewedPaths={reviewedPaths}
               />
               
               {!isMerged && (
                 <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-[4px] flex items-center justify-center p-8 text-center rounded border border-dashed border-slate-800 m-1">
                    <div className="space-y-4 max-w-[240px]">
                       <div className="w-12 h-12 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center mx-auto shadow-2xl">
                         <Zap className="w-6 h-6 text-slate-700" />
                       </div>
                       <div className="space-y-1">
                         <h4 className="text-[11px] font-bold uppercase tracking-widest text-slate-400">Awaiting Alignment</h4>
                         <p className="text-[9px] text-slate-500 font-mono italic">Sync source contracts to generate the composite product draft.</p>
                       </div>
                    </div>
                 </div>
               )}
             </div>
          </div>

        </div>
      </main>

      {/* Footer / Status Bar */}
      <footer className="fixed bottom-0 left-0 right-0 h-10 bg-slate-900 border-t border-slate-800 flex items-center justify-between px-6 text-[10px] font-mono text-slate-500">
        <div className="flex gap-6 items-center">
          <span className="flex items-center gap-3">
             Changes: 
             <span className="text-green-400 font-bold">+2 NEW</span> 
             <span className="text-red-400 font-bold">-1 REM</span> 
             <span className="text-yellow-400 font-bold">~1 MOD</span>
          </span>
          <div className="w-px h-4 bg-slate-800" />
          <span className="text-slate-400 uppercase tracking-tighter">Product: finance_core_vNext</span>
        </div>
        <div className="flex items-center gap-3">
          {isMerged ? (
            <span className="text-green-400 font-bold uppercase flex items-center gap-1.5"><Check className="w-3.5 h-3.5" /> Build Success</span>
          ) : (
            <span className="text-slate-500 uppercase flex items-center gap-1.5 italic"><AlertTriangle className="w-3.5 h-3.5" /> Ready for merge</span>
          )}
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-slate-700"></span>
            <span>Draft saved at 14:02:44</span>
          </div>
        </div>
      </footer>

      {/* Floating Action Menu (Only after merge) */}
      <AnimatePresence>
        {isMerged && (
          <motion.div 
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="fixed bottom-12 left-1/2 transform -translate-x-1/2 flex gap-2 bg-slate-900 p-2 rounded-xl border border-slate-800 shadow-2xl z-[100]"
          >
            <button className="flex items-center gap-2 px-6 py-2 bg-blue-600 text-white text-xs font-bold rounded-lg hover:bg-blue-500 transition-colors uppercase tracking-widest shadow-lg shadow-blue-900/40">
              <Download className="w-4 h-4" /> Deploy v2.0.0
            </button>
            <button 
              onClick={() => setShowSuccessModal(true)}
              className="flex items-center gap-2 px-6 py-2 bg-slate-800 text-slate-300 text-xs font-bold rounded-lg hover:bg-slate-700 transition-colors uppercase tracking-widest shadow-lg active:scale-95 transition-all"
            >
              <Check className="w-4 h-4 text-green-400" /> Approve Build
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dialogs */}
      <SuccessModal 
        isOpen={showSuccessModal} 
        onClose={() => setShowSuccessModal(false)} 
        contractYaml={target ? yaml.dump(target) : undefined}
      />

      {toast && (
        <motion.div
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 50 }}
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[100] px-4 py-2 bg-slate-900 border border-slate-800 rounded-full shadow-2xl flex items-center gap-2"
        >
          <div className={cn("w-2 h-2 rounded-full", toast.type === 'success' ? "bg-green-500" : "bg-blue-500")} />
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-200">{toast.message}</span>
        </motion.div>
      )}
      {importTarget && (
        <ImportDialog 
          title={`Import ${importTarget === 'prd' ? 'Production' : 'Technical'} OAS`}
          onClose={() => setImportTarget(null)}
          onImport={(content) => {
            if (importTarget === 'prd') parseAndSetPrd(content);
            else parseAndSetTech(content);
            setImportTarget(null);
          }}
        />
      )}

      {selectedNode && (
        <DetailsInspector 
          key={selectedNode.path?.join('/') || selectedNode.label}
          title={selectedNode.label}
          data={selectedNode.data}
          originalData={selectedNode.originalData}
          onClose={() => setSelectedNode(null)}
          onSave={(newData) => {
            if (selectedNode.path) {
              updateTargetNode(selectedNode.path, newData);
              const pathStr = selectedNode.path.join('.');
              setReviewedPaths(prev => {
                const next = new Set(prev);
                next.add(pathStr);
                return next;
              });
              setSelectedNode(null);
            }
          }}
          onApprove={() => {
            if (selectedNode.path) {
              const pathStr = selectedNode.path.join('.');
              setReviewedPaths(prev => {
                const next = new Set(prev);
                next.add(pathStr);
                return next;
              });
            }
            setToast({ message: "Transition Approved", type: "success" });
            setSelectedNode(null);
          }}
          onReject={() => {
            if (selectedNode.path) {
              revertNode(selectedNode.path, prd!);
              const pathStr = selectedNode.path.join('.');
              setReviewedPaths(prev => {
                const next = new Set(prev);
                next.delete(pathStr);
                return next;
              });
              setSelectedNode(null);
            }
          }}
        />
      )}
    </div>
  );
}
