import React, { useState } from "react";
import { Upload, X, FileText, CheckCircle2, Clipboard } from "lucide-react";
import { cn } from "@/src/lib/utils";

interface ImportDialogProps {
  onImport: (content: string) => void;
  onClose: () => void;
  title: string;
}

export const ImportDialog: React.FC<ImportDialogProps> = ({ onImport, onClose, title }) => {
  const [content, setContent] = useState("");

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      setContent(text);
    } catch (err) {
      console.error("Failed to read clipboard:", err);
    }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
      <div className="w-full max-w-2xl bg-slate-950 border border-slate-800 rounded shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-900/50">
          <h3 className="text-[11px] font-bold uppercase tracking-widest text-slate-100 flex items-center gap-2">
            <Upload className="w-4 h-4 text-blue-500" />
            {title}
          </h3>
          <button onClick={onClose} className="text-slate-500 hover:text-white transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="space-y-1">
            <div className="flex justify-between items-center">
              <label className="text-[10px] font-mono text-slate-500 uppercase tracking-widest font-bold">OAS Content (JSON or YAML)</label>
              <button 
                onClick={handlePaste}
                className="flex items-center gap-1 text-[9px] font-bold text-blue-400 hover:text-blue-300 transition-colors uppercase"
              >
                <Clipboard className="w-3 h-3" /> Paste from Clipboard
              </button>
            </div>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full h-64 bg-slate-900 border border-slate-800 rounded p-4 text-[11px] font-mono text-blue-400/80 focus:outline-none focus:border-blue-500/50 resize-none scrollbar-thin scrollbar-thumb-slate-800"
              placeholder="Paste your OpenAPI Specification here..."
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-[10px] text-slate-500 font-mono italic">
               <FileText className="w-3.5 h-3.5" />
               Validation: [v3.0, v3.1]
            </div>
            <button 
              onClick={() => onImport(content)}
              className="flex items-center gap-2 px-6 py-2 bg-blue-600 text-white text-[11px] font-bold rounded hover:bg-blue-500 transition-all uppercase tracking-widest shadow-lg shadow-blue-900/20"
            >
              <CheckCircle2 className="w-4 h-4" />
              Load Spec
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
